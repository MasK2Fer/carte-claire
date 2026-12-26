// Serveur des cartes client de Carte Claire (Cloudflare Workers + base D1).
// Il ne garde que ce que voit le client : plats, prix de vente, allergènes, style. Jamais de recette, de coût ni de marge.
import { ENTETES, Refus, rep, invalide, objet, texte, nom, b64, empreinte, egal, jeton, lireCorps } from "./outils.js";
import { actif, compteDe, comptesActifs, preparerComptes, suspendue, traiterCompte } from "./comptes.js";

const CODES = ["gluten", "crustaces", "oeufs", "poissons", "arachides", "soja", "lait", "fruits_coque", "celeri", "moutarde", "sesame", "sulfites", "lupin", "mollusques"];
const LANGS = ["fr", "en", "de", "it", "es"], MAX_CARTES = 500;
const liste = (l, max, quoi) => (Array.isArray(l) && l.length <= max ? l : invalide(quoi));
const prix = (n) => (typeof n === "number" && isFinite(n) && n >= 0 && n < 1e6 ? n : invalide("prix"));
// Un allergène inconnu ou mal écrit refuse toute la carte : il ne doit jamais disparaître en silence
const allergenes = (l) => liste(l, 14, "allergenes").map((c) => (CODES.includes(c) ? c : invalide("allergene")));
const langues = (o, max) => { const r = {}; objet(o, "langues"); for (const l of LANGS) if (o[l] != null) r[l] = texte(o[l], max, "langues"); return r; };
const image = (s, max) => (s == null || s === "" ? "" : typeof s === "string" && s.length < max && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : invalide("image"));

export function nettoyer(d) {
  objet(d, "carte");
  const plats = liste(d.plats, 400, "plats").map((p) => {
    objet(p, "plat");
    const v = objet(p.variante || {}, "variante");
    return { epuise: p.epuise === true, nom: nom(p.nom, 160, "nom"), noms: langues(p.noms || {}, 160), cat: p.cat === "boisson" ? "boisson" : "plat", prix: prix(p.prix),
      contient: allergenes(p.contient), traces: allergenes(p.traces), variante: { ...langues({ fr: v.fr, en: v.en, de: v.de, it: v.it, es: v.es }, 160), retire: allergenes(v.retire || []) } };
  });
  if (!plats.length) invalide("vide");
  const menus = liste(d.menus || [], 60, "menus").map((m) => ({ nom: nom(m.nom, 160, "menu"), noms: langues(m.noms || {}, 160), prix: prix(m.prix),
    etapes: liste(m.etapes, 12, "etapes").map((e) => ({ type: texte(e.type, 20, "etape"), plats: liste(e.plats, 400, "etape").map((i) => (Number.isInteger(i) && i >= 0 && i < plats.length ? i : invalide("etape"))) })) }));
  let theme = null;
  if (d.theme) {
    const t = objet(d.theme, "theme"), c = (s) => (/^#[0-9a-f]{6}$/i.test(s || "") ? s : "");
    theme = { fond: c(t.fond) || invalide("theme"), accent: c(t.accent) || invalide("theme"), encre: c(t.encre), logo: image(t.logo, 1e6), photo: image(t.photo, 4e5), phrase: texte(t.phrase || "", 60, "phrase") };
    for (const k of ["police", "forme", "coins", "tete", "taille", "logoTon"]) theme[k] = texte(t[k] || "", 20, "theme");
  }
  return { resto: nom(d.resto, 80, "resto"), lang: LANGS.includes(d.lang) ? d.lang : "fr", maj: texte(d.maj || "", 10, "maj"), jourEpuise: texte(d.jourEpuise || "", 10, "jour"), theme, plats, menus };
}

const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (o) => "abcdefghjkmnpqrstuvwxyz23456789ab"[o & 31]).join("");

let pret = null;
const preparer = (db) => (pret ||= db.prepare("CREATE TABLE IF NOT EXISTS cartes (id TEXT PRIMARY KEY, cle TEXT NOT NULL, rev INTEGER NOT NULL, appareil TEXT NOT NULL, maj TEXT NOT NULL, carte TEXT NOT NULL)").run().catch((e) => { pret = null; throw e; }));

async function creerPourCompte(req, env, cpt, maintenant) {
  const c = await lireCorps(req), carte = JSON.stringify(nettoyer(c.carte)), appareil = nom(c.appareil, 60, "appareil"), id = nouvelId();
  // Une seule carte par restaurant : deux appareils ne peuvent pas en créer deux
  const pris = await env.DB.prepare("UPDATE comptes SET carte = ? WHERE id = ? AND (carte IS NULL OR carte NOT IN (SELECT id FROM cartes)) RETURNING id").bind(id, cpt.id).first();
  if (!pris) throw new Refus(409, "deja_en_ligne");
  await env.DB.prepare("INSERT INTO cartes VALUES (?, ?, 1, ?, ?, ?)").bind(id, "compte", appareil, maintenant, carte).run();
  return rep({ id, rev: 1 }, 201);
}

async function traiter(req, env) {
  const url = new URL(req.url), m = /^\/c(?:\/([a-z0-9]{12}))?$/.exec(url.pathname);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: ENTETES });
  // Le site et le serveur à la même adresse (wrangler.europe.jsonc) : l'accueil est une page, l'état du serveur est à /etat
  if (url.pathname === "/" && env.ASSETS) return env.ASSETS.fetch(new Request(new URL("/index.html", url), req));
  if (url.pathname === "/" || url.pathname === "/etat") return rep({ service: "Carte Claire", pret: !!env.DB && (env.CODE_ACTIVATION || "").length >= 12 });
  if (comptesActifs(env) && /^\/(compte|admin)(\/|$)/.test(url.pathname)) { await preparer(env.DB); await preparerComptes(env.DB); return traiterCompte(req, env, url); }
  if (!m) throw new Refus(404, "inconnu");
  await preparer(env.DB); if (comptesActifs(env)) await preparerComptes(env.DB);
  const id = m[1], maintenant = new Date().toISOString();

  if (!id) {
    if (req.method !== "POST") throw new Refus(405, "methode");
    const cpt = await compteDe(req, env);
    if (comptesActifs(env) && !cpt) throw new Refus(401, "deconnecte");
    if (cpt) return creerPourCompte(req, env, actif(cpt), maintenant);
    const code = env.CODE_ACTIVATION || "";
    if (code.length < 12) throw new Refus(503, "code_non_regle");
    if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get("cf-connecting-ip") || "inconnu" })).success) throw new Refus(429, "trop_d_essais");
    if (!egal(await empreinte(jeton(req)), await empreinte(code))) throw new Refus(401, "code_faux");
    const c = await lireCorps(req), carte = JSON.stringify(nettoyer(c.carte)), appareil = nom(c.appareil, 60, "appareil");
    if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM cartes").first("n")) >= MAX_CARTES) throw new Refus(507, "complet");
    const neuf = nouvelId(), cle = b64(crypto.getRandomValues(new Uint8Array(32)));
    await env.DB.prepare("INSERT INTO cartes VALUES (?, ?, 1, ?, ?, ?)").bind(neuf, await empreinte(cle), appareil, maintenant, carte).run();
    return rep({ id: neuf, cle, rev: 1 }, 201);
  }

  if (req.method === "GET") {
    if (await suspendue(env, id)) throw new Refus(404, "carte_absente");
    const vue = url.searchParams.get("rev"), tete = await env.DB.prepare("SELECT rev FROM cartes WHERE id = ?").bind(id).first();
    if (!tete) throw new Refus(404, "carte_absente");
    if (vue && Number(vue) === tete.rev) return rep({ rev: tete.rev });
    const l = await env.DB.prepare("SELECT rev, maj, carte FROM cartes WHERE id = ?").bind(id).first();
    if (!l) throw new Refus(404, "carte_absente");
    return rep({ rev: l.rev, maj: l.maj, carte: JSON.parse(l.carte) });
  }

  const l = await env.DB.prepare("SELECT cle, rev, appareil FROM cartes WHERE id = ?").bind(id).first();
  if (!l) throw new Refus(404, "carte_absente");
  const cpt = await compteDe(req, env);
  if (cpt ? cpt.carte !== id : !egal(await empreinte(jeton(req)), l.cle)) throw new Refus(401, "cle_fausse");
  if (cpt && req.method === "DELETE") await env.DB.prepare("UPDATE comptes SET carte = NULL WHERE id = ?").bind(cpt.id).run();
  if (cpt && req.method === "PUT") actif(cpt);
  if (req.method === "DELETE") { await env.DB.prepare("DELETE FROM cartes WHERE id = ?").bind(id).run(); return rep({ retiree: true }); }
  if (req.method !== "PUT") throw new Refus(405, "methode");
  const c = await lireCorps(req), carte = JSON.stringify(nettoyer(c.carte)), appareil = nom(c.appareil, 60, "appareil");
  // Deux appareils : le second ne remplace jamais la carte du premier sans le vouloir
  if (c.forcer !== true && c.rev !== l.rev && appareil !== l.appareil) throw new Refus(409, "autre_appareil");
  const r = await env.DB.prepare("UPDATE cartes SET rev = rev + 1, appareil = ?, maj = ?, carte = ? WHERE id = ? AND rev = ? RETURNING rev").bind(appareil, maintenant, carte, id, l.rev).first();
  if (!r) throw new Refus(409, "autre_appareil");
  return rep({ rev: r.rev });
}

export default {
  async fetch(req, env) {
    // Site et serveur à la même adresse : aucun autre site n'a le droit d'appeler le serveur depuis un navigateur
    if (!env.ASSETS) return repondre(req, env);
    const origine = req.headers.get("origin"), ici = new URL(req.url).origin;
    const r = origine && origine !== ici ? rep({ erreur: "origine" }, 403) : await freine(req, env) ? rep({ erreur: "trop_d_essais" }, 429) : await repondre(req, env), h = new Headers(r.headers);
    for (const k of [...h.keys()]) if (k.startsWith("access-control-")) h.delete(k);
    if (/json/.test(h.get("content-type") || "")) { h.set("content-security-policy", "default-src 'none'; frame-ancestors 'none'"); h.set("strict-transport-security", "max-age=31536000"); }
    return new Response(r.body, { status: r.status, headers: h });
  }
};
// Lire une carte n'est jamais freiné : toute une salle peut partager le même Wi-Fi
const freine = async (req, env) => !!env.LIMITE_GENERALE && !(req.method === "GET" && !/^\/(compte|admin)/.test(new URL(req.url).pathname)) && !(await env.LIMITE_GENERALE.limit({ key: req.headers.get("cf-connecting-ip") || "inconnu" })).success;
async function repondre(req, env) {
    try { return await traiter(req, env); } catch (e) {
      if (e instanceof Refus) return rep({ erreur: e.message }, e.statut);
      console.error(e && e.stack); return rep({ erreur: "panne" }, 500);
    }
}

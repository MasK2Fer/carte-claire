// Serveur des cartes client de Carte Claire (Cloudflare Workers + base D1).
// Il ne garde que ce que voit le client : plats, prix de vente, allergènes, style. Jamais de recette, de coût ni de marge.
const CODES = ["gluten", "crustaces", "oeufs", "poissons", "arachides", "soja", "lait", "fruits_coque", "celeri", "moutarde", "sesame", "sulfites", "lupin", "mollusques"];
const LANGS = ["fr", "en", "de", "it", "es"], MAX = 1600000, MAX_CARTES = 500;
const ENTETES = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS", "access-control-allow-headers": "authorization, content-type", "access-control-max-age": "86400", "cache-control": "no-store", "x-content-type-options": "nosniff" };

class Refus extends Error { constructor(statut, code) { super(code); this.statut = statut; } }
const rep = (corps, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { ...ENTETES, "content-type": "application/json; charset=utf-8" } });
const invalide = (quoi) => { throw new Refus(422, "carte_invalide:" + quoi); };

const objet = (o, quoi) => (o && typeof o === "object" && !Array.isArray(o) ? o : invalide(quoi));
const liste = (l, max, quoi) => (Array.isArray(l) && l.length <= max ? l : invalide(quoi));
const texte = (s, max, quoi) => (typeof s === "string" && s.length <= max ? s : invalide(quoi));
const nom = (s, max, quoi) => (texte(s, max, quoi).trim() ? s : invalide(quoi));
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

const b64 = (o) => btoa(String.fromCharCode(...o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const empreinte = async (s) => b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
const egal = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
const jeton = (req) => (/^Bearer (.{1,200})$/.exec(req.headers.get("authorization") || "") || [])[1] || "";
const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (o) => "abcdefghjkmnpqrstuvwxyz23456789ab"[o & 31]).join("");

async function lireCorps(req) {
  if (Number(req.headers.get("content-length") || 0) > MAX) throw new Refus(413, "trop_lourd");
  const octets = await req.arrayBuffer();
  if (octets.byteLength > MAX) throw new Refus(413, "trop_lourd");
  try { return objet(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(octets)), "corps"); } catch (e) { throw e instanceof Refus ? e : new Refus(400, "illisible"); }
}
let pret = null;
const preparer = (db) => (pret ||= db.prepare("CREATE TABLE IF NOT EXISTS cartes (id TEXT PRIMARY KEY, cle TEXT NOT NULL, rev INTEGER NOT NULL, appareil TEXT NOT NULL, maj TEXT NOT NULL, carte TEXT NOT NULL)").run().catch((e) => { pret = null; throw e; }));

async function traiter(req, env) {
  const url = new URL(req.url), m = /^\/c(?:\/([a-z0-9]{12}))?$/.exec(url.pathname);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: ENTETES });
  // Le site et le serveur à la même adresse (wrangler.europe.jsonc) : l'accueil est une page, l'état du serveur est à /etat
  if (url.pathname === "/" && env.ASSETS) return env.ASSETS.fetch(new Request(new URL("/index.html", url), req));
  if (url.pathname === "/" || url.pathname === "/etat") return rep({ service: "Carte Claire", pret: !!env.DB && (env.CODE_ACTIVATION || "").length >= 12 });
  if (!m) throw new Refus(404, "inconnu");
  await preparer(env.DB);
  const id = m[1], maintenant = new Date().toISOString();

  if (!id) {
    if (req.method !== "POST") throw new Refus(405, "methode");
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
    const vue = url.searchParams.get("rev"), tete = await env.DB.prepare("SELECT rev FROM cartes WHERE id = ?").bind(id).first();
    if (!tete) throw new Refus(404, "carte_absente");
    if (vue && Number(vue) === tete.rev) return rep({ rev: tete.rev });
    const l = await env.DB.prepare("SELECT rev, maj, carte FROM cartes WHERE id = ?").bind(id).first();
    if (!l) throw new Refus(404, "carte_absente");
    return rep({ rev: l.rev, maj: l.maj, carte: JSON.parse(l.carte) });
  }

  const l = await env.DB.prepare("SELECT cle, rev, appareil FROM cartes WHERE id = ?").bind(id).first();
  if (!l) throw new Refus(404, "carte_absente");
  if (!egal(await empreinte(jeton(req)), l.cle)) throw new Refus(401, "cle_fausse");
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
    try { return await traiter(req, env); } catch (e) {
      if (e instanceof Refus) return rep({ erreur: e.message }, e.statut);
      console.error(e && e.stack); return rep({ erreur: "panne" }, 500);
    }
  }
};

// Comptes des restaurants : un code d'invitation, des appareils connectés, une sauvegarde par jour.
// Ni mot de passe, ni e-mail : les codes et les clés ne sont gardés que sous forme d'empreinte.
// Les fiches sont chiffrées avant d'entrer dans la base : une copie volée de la base est illisible sans CLE_DONNEES.
import { Refus, rep, b64, empreinte, egal, jeton, lireCorps, nom, objet } from "./outils.js";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", JOURS = 864e5, GARDEES = 10, MAX_COMPTES = 200, MAX_APPAREILS = 10, OUBLI = 180 * JOURS;
const hasard = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (o) => ALPHABET[o & 31]).join("");
const propre = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const TABLES = [
  "CREATE TABLE IF NOT EXISTS comptes (id TEXT PRIMARY KEY, resto TEXT NOT NULL, etat TEXT NOT NULL, rev INTEGER NOT NULL, carte TEXT, cree TEXT NOT NULL, maj TEXT)",
  "CREATE TABLE IF NOT EXISTS sessions (cle TEXT PRIMARY KEY, compte TEXT NOT NULL, nom TEXT NOT NULL, cree TEXT NOT NULL, vu TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS codes (cle TEXT PRIMARY KEY, compte TEXT NOT NULL, expire INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS sauvegardes (compte TEXT NOT NULL, moment TEXT NOT NULL, rev INTEGER NOT NULL, donnees TEXT NOT NULL, PRIMARY KEY (compte, moment))",
  "CREATE INDEX IF NOT EXISTS sessions_compte ON sessions (compte)",
  "CREATE INDEX IF NOT EXISTS comptes_carte ON comptes (carte)"
];
let pret = null;
// Les deux secrets sont obligatoires : sans eux, les comptes restent fermés plutôt que mal protégés
export const comptesActifs = (env) => (env.CODE_ADMIN || "").length >= 20 && (env.CLE_DONNEES || "").length >= 32;

const dec64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
let cle = null, cleDe = "";
const cleAes = (env) => { if (!cle || cleDe !== env.CLE_DONNEES) { cleDe = env.CLE_DONNEES; cle = crypto.subtle.digest("SHA-256", new TextEncoder().encode("carte-claire:" + cleDe)).then((o) => crypto.subtle.importKey("raw", o, "AES-GCM", false, ["encrypt", "decrypt"])); } return cle; };
// Le numéro du compte est lié au texte chiffré : la sauvegarde d'un restaurant ne s'ouvre pas dans un autre compte
async function chiffrer(env, compte, d) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), o = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(compte) }, await cleAes(env), new TextEncoder().encode(JSON.stringify(d))));
  let s = ""; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768));
  return "1." + b64(iv) + "." + btoa(s);
}
async function dechiffrer(env, compte, t) {
  const [, iv, o] = t.split(".");
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: dec64(iv), additionalData: new TextEncoder().encode(compte) }, await cleAes(env), dec64(o))));
}
export const preparerComptes = (db) => (pret ||= (async () => { for (const t of TABLES) await db.prepare(t).run(); })().catch((e) => { pret = null; throw e; }));

async function freiner(req, env) { if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get("cf-connecting-ip") || "inconnu" })).success) throw new Refus(429, "trop_d_essais"); }
async function creerCode(db, compte, duree) {
  const c = hasard(12);
  await db.batch([db.prepare("DELETE FROM codes WHERE compte = ? OR expire < ?").bind(compte, Date.now()), db.prepare("INSERT INTO codes VALUES (?, ?, ?)").bind(await empreinte(c), compte, Date.now() + duree)]);
  return c.replace(/(.{4})(?=.)/g, "$1-");
}
// Le compte de l'appareil qui appelle, ou null
export async function compteDe(req, env) {
  if (!comptesActifs(env)) return null;
  const j = jeton(req); if (j.length !== 44 || j[0] !== "s") return null;
  const cle = await empreinte(j), c = await env.DB.prepare("SELECT c.*, s.vu FROM sessions s JOIN comptes c ON c.id = s.compte WHERE s.cle = ?").bind(cle).first();
  if (!c) return null;
  if (Date.now() - Date.parse(c.vu) > OUBLI) { await env.DB.prepare("DELETE FROM sessions WHERE cle = ?").bind(cle).run(); return null; } // appareil oublié depuis 6 mois
  if (Date.now() - Date.parse(c.vu) > JOURS) await env.DB.prepare("UPDATE sessions SET vu = ? WHERE cle = ?").bind(new Date().toISOString(), cle).run();
  return { ...c, cle };
}
export const actif = (c) => { if (c.etat !== "actif") throw new Refus(403, "suspendu"); return c; };
export const suspendue = async (env, carte) => comptesActifs(env) && !!(await env.DB.prepare("SELECT 1 AS n FROM comptes WHERE carte = ? AND etat <> 'actif'").bind(carte).first());

function effacer(db, c) {
  const l = ["sessions", "codes", "sauvegardes"].map((t) => db.prepare("DELETE FROM " + t + " WHERE compte = ?").bind(c.id));
  if (c.carte) l.push(db.prepare("DELETE FROM cartes WHERE id = ?").bind(c.carte));
  return db.batch(l.concat(db.prepare("DELETE FROM comptes WHERE id = ?").bind(c.id)));
}

export async function traiterCompte(req, env, url) {
  const db = env.DB, ici = url.pathname, m = req.method, voie = m + " " + ici, maintenant = new Date().toISOString();
  if (ici.startsWith("/admin/")) return gerer(req, env, voie, maintenant);

  if (voie === "POST /compte/ouvrir") {
    await freiner(req, env);
    const c = await lireCorps(req), code = propre(c.code), appareil = nom(c.appareil, 60, "appareil");
    // Le code ne sert qu'une fois : il est effacé dans le même geste
    const l = code.length === 12 && await db.prepare("DELETE FROM codes WHERE cle = ? AND expire > ? RETURNING compte").bind(await empreinte(code), Date.now()).first();
    if (!l) throw new Refus(401, "code_faux");
    const cpt = await db.prepare("SELECT * FROM comptes WHERE id = ?").bind(l.compte).first(); if (!cpt) throw new Refus(401, "code_faux");
    const s = "s" + b64(crypto.getRandomValues(new Uint8Array(32)));
    await db.batch([db.prepare("INSERT INTO sessions VALUES (?, ?, ?, ?, ?)").bind(await empreinte(s), cpt.id, appareil, maintenant, maintenant),
      db.prepare("DELETE FROM sessions WHERE compte = ?1 AND cle NOT IN (SELECT cle FROM sessions WHERE compte = ?1 ORDER BY vu DESC, cree DESC LIMIT " + MAX_APPAREILS + ")").bind(cpt.id)]);
    return rep({ jeton: s, ...(await resume(db, cpt)) }, 201);
  }

  const c = await compteDe(req, env); if (!c) throw new Refus(401, "deconnecte");
  if (voie === "GET /compte") return rep({ ...(await resume(db, c)), appareils: (await db.prepare("SELECT cle, nom, vu FROM sessions WHERE compte = ? ORDER BY vu DESC").bind(c.id).all()).results.map((s) => ({ nom: s.nom, vu: s.vu, ici: s.cle === c.cle })), sauvegardes: (await db.prepare("SELECT moment, rev FROM sauvegardes WHERE compte = ? ORDER BY rev DESC").bind(c.id).all()).results });
  if (voie === "GET /compte/sauvegarde") {
    const quand = url.searchParams.get("moment"), l = await (quand ? db.prepare("SELECT * FROM sauvegardes WHERE compte = ? AND moment = ?").bind(c.id, quand) : db.prepare("SELECT * FROM sauvegardes WHERE compte = ? ORDER BY rev DESC LIMIT 1").bind(c.id)).first();
    if (!l) throw new Refus(404, "sauvegarde_absente");
    return rep({ rev: c.rev, moment: l.moment, donnees: await dechiffrer(env, c.id, l.donnees) });
  }
  if (voie === "PUT /compte/sauvegarde") {
    actif(c);
    const x = await lireCorps(req), d = objet(x.donnees, "donnees");
    if (!Array.isArray(d.recettes) || !Array.isArray(d.ingredients)) throw new Refus(422, "sauvegarde_invalide");
    if (x.forcer !== true && x.rev !== c.rev) throw new Refus(409, "autre_appareil");
    const jour = maintenant.slice(0, 10), l = [], secret = await chiffrer(env, c.id, d);
    // Avant un remplacement voulu, la version du compte est mise de côté
    if (x.forcer === true && c.rev) l.push(db.prepare("INSERT OR IGNORE INTO sauvegardes SELECT compte, ?, rev, donnees FROM sauvegardes WHERE compte = ? AND rev = ?").bind(maintenant.slice(0, 19), c.id, c.rev));
    l.push(db.prepare("INSERT OR REPLACE INTO sauvegardes SELECT id, ?, rev + 1, ? FROM comptes WHERE id = ? AND rev = ?").bind(jour, secret, c.id, c.rev),
      db.prepare("DELETE FROM sauvegardes WHERE compte = ?1 AND moment NOT IN (SELECT moment FROM sauvegardes WHERE compte = ?1 ORDER BY rev DESC LIMIT " + GARDEES + ")").bind(c.id),
      db.prepare("UPDATE comptes SET rev = rev + 1, maj = ?, resto = ? WHERE id = ? AND rev = ? RETURNING rev").bind(maintenant, String(d.resto || c.resto).slice(0, 80), c.id, c.rev));
    const r = (await db.batch(l)).pop().results[0]; if (!r) throw new Refus(409, "autre_appareil");
    return rep({ rev: r.rev });
  }
  if (voie === "POST /compte/code") return rep({ code: await creerCode(db, actif(c).id, 6e5) }, 201);
  if (voie === "DELETE /compte/appareils") { await db.batch([db.prepare("DELETE FROM sessions WHERE compte = ? AND cle <> ?").bind(c.id, c.cle), db.prepare("DELETE FROM codes WHERE compte = ?").bind(c.id)]); return rep({ fait: true }); }
  if (voie === "DELETE /compte/appareil") { await db.prepare("DELETE FROM sessions WHERE cle = ?").bind(c.cle).run(); return rep({ fait: true }); }
  if (voie === "DELETE /compte") { await effacer(db, c); return rep({ fait: true }); }
  throw new Refus(404, "inconnu");
}
async function resume(db, c) {
  const k = c.carte && await db.prepare("SELECT id, rev FROM cartes WHERE id = ?").bind(c.carte).first();
  return { id: c.id, resto: c.resto, etat: c.etat, rev: c.rev, maj: c.maj, carte: k || null };
}

// Page de gestion (gestion.html) : le gérant voit qui a un compte, jamais les recettes ni les marges
async function gerer(req, env, voie, maintenant) {
  const db = env.DB;
  if (!egal(await empreinte(jeton(req)), await empreinte(env.CODE_ADMIN))) { await freiner(req, env); throw new Refus(401, "code_faux"); }
  if (voie === "GET /admin/comptes") return rep({ comptes: (await db.prepare("SELECT c.id, c.resto, c.etat, c.cree, c.maj, c.carte IS NOT NULL AS carte, (SELECT COUNT(*) FROM sessions s WHERE s.compte = c.id) AS appareils FROM comptes c ORDER BY c.cree DESC").all()).results });
  if (voie === "POST /admin/comptes") {
    const resto = nom((await lireCorps(req)).resto, 80, "resto");
    if ((await db.prepare("SELECT COUNT(*) AS n FROM comptes").first("n")) >= MAX_COMPTES) throw new Refus(507, "complet");
    const id = hasard(12).toLowerCase(); await db.prepare("INSERT INTO comptes VALUES (?, ?, 'actif', 0, NULL, ?, NULL)").bind(id, resto, maintenant).run();
    return rep({ id, code: await creerCode(db, id, 14 * JOURS) }, 201);
  }
  const x = /^(POST|DELETE) \/admin\/comptes\/([a-z0-9]{12})(?:\/(code|etat))?$/.exec(voie), c = x && await db.prepare("SELECT * FROM comptes WHERE id = ?").bind(x[2]).first();
  if (!c) throw new Refus(404, "inconnu");
  if (x[1] === "DELETE" && !x[3]) { await effacer(db, c); return rep({ fait: true }); }
  if (x[1] === "POST" && x[3] === "code") return rep({ code: await creerCode(db, c.id, 14 * JOURS) }, 201);
  if (x[1] === "POST" && x[3] === "etat") { const e = (await lireCorps(req)).etat; if (e !== "actif" && e !== "suspendu") throw new Refus(422, "etat"); await db.prepare("UPDATE comptes SET etat = ? WHERE id = ?").bind(e, c.id).run(); return rep({ etat: e }); }
  throw new Refus(404, "inconnu");
}

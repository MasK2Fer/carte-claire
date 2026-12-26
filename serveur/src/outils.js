// Outils partagés par les cartes et les comptes
const MAX = 1600000;
export const ENTETES = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS", "access-control-allow-headers": "authorization, content-type", "access-control-max-age": "86400", "cache-control": "no-store", "x-content-type-options": "nosniff" };

export class Refus extends Error { constructor(statut, code) { super(code); this.statut = statut; } }
export const rep = (corps, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { ...ENTETES, "content-type": "application/json; charset=utf-8" } });
export const invalide = (quoi) => { throw new Refus(422, "carte_invalide:" + quoi); };

export const objet = (o, quoi) => (o && typeof o === "object" && !Array.isArray(o) ? o : invalide(quoi));
export const texte = (s, max, quoi) => (typeof s === "string" && s.length <= max ? s : invalide(quoi));
export const nom = (s, max, quoi) => (texte(s, max, quoi).trim() ? s : invalide(quoi));
export const b64 = (o) => btoa(String.fromCharCode(...o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const empreinte = async (s) => b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
export const egal = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
export const jeton = (req) => (/^Bearer (.{1,200})$/.exec(req.headers.get("authorization") || "") || [])[1] || "";
export async function lireCorps(req) {
  if (Number(req.headers.get("content-length") || 0) > MAX) throw new Refus(413, "trop_lourd");
  const octets = await req.arrayBuffer();
  if (octets.byteLength > MAX) throw new Refus(413, "trop_lourd");
  try { return objet(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(octets)), "corps"); } catch (e) { throw e instanceof Refus ? e : new Refus(400, "illisible"); }
}

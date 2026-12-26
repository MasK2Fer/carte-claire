// Prépare dist-site/ pour Cloudflare : node serveur/construire.cjs [https://adresse-du-site]
// Ne copie que les fichiers publics, relie le site à son propre serveur et écrit les règles de sécurité.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, ".."), D = path.join(R, "dist-site"), adresse = (process.argv[2] || "").replace(/\/$/, "");
const PAGES = ["index.html", "pro.html", "carte.html", "mentions.html"];
const PUBLIC = PAGES.concat("base.css", "commun.js", "enligne.js", "fonts.css", "pro.css", "style.css", "tokens.css", "sw.js", "manifest.webmanifest", "qrcode.min.js", "qrcode-LICENSE.txt", "fonts", "icones");
function changer(f, avant, apres) { const p = path.join(D, f), s = fs.readFileSync(p, "utf8"); if (!s.includes(avant)) throw new Error(f + " : introuvable, « " + avant.slice(0, 60) + " »"); fs.writeFileSync(p, s.split(avant).join(apres)); }
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D);
PUBLIC.forEach((f) => fs.cpSync(path.join(R, f), path.join(D, f), { recursive: true }));

changer("enligne.js", 'var SERVEUR = "https://carte-claire.maxime-desmoulin22.workers.dev";', "var SERVEUR = location.origin;");
["index.html", "pro.html"].forEach((f) => changer(f, "https://mask2fer.github.io/carte-claire/", adresse + "/"));
let m = fs.readFileSync(path.join(D, "mentions.html"), "utf8");
const bloc = /<h3>Hébergement du site<\/h3>[\s\S]*?<h3>Hébergement des cartes mises en ligne<\/h3>/, ip = /<p>Comme tout hébergeur, GitHub et Cloudflare[\s\S]*?<\/p>/;
if (!bloc.test(m) || !ip.test(m)) throw new Error("mentions.html a changé : revoir construire.cjs");
m = m.replace(bloc, "<h3>Hébergement du site et des cartes mises en ligne</h3>").replace(ip, '<p>La base de données des cartes est fixée dans l’Union européenne. Comme tout hébergeur, Cloudflare reçoit l’adresse IP de l’appareil qui se connecte, pour afficher la page et assurer la sécurité. Cette société est américaine et son réseau est mondial : la connexion peut passer hors de l’Union européenne. Voir les <a href="https://www.cloudflare.com/fr-fr/privacypolicy/">règles de Cloudflare</a>.</p>');
fs.writeFileSync(path.join(D, "mentions.html"), m);

// Seuls nos propres scripts peuvent tourner, et les pages ne parlent qu'à notre serveur
const empreintes = new Set();
PAGES.forEach((f) => { for (const x of fs.readFileSync(path.join(D, f), "utf8").matchAll(/<script>([\s\S]*?)<\/script>/g)) empreintes.add("'sha256-" + crypto.createHash("sha256").update(x[1]).digest("base64") + "'"); });
const csp = "default-src 'none'; script-src 'self' " + [...empreintes].join(" ") + "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
fs.writeFileSync(path.join(D, "_headers"), ["/*", "  Content-Security-Policy: " + csp, "  X-Content-Type-Options: nosniff", "  Referrer-Policy: no-referrer", "  X-Frame-Options: DENY", "  Permissions-Policy: camera=(), microphone=(), geolocation=()", "  Strict-Transport-Security: max-age=31536000", ""].join("\n"));
console.log("dist-site prêt : " + empreintes.size + " scripts autorisés" + (adresse ? ", " + adresse : ", sans adresse (aperçu de partage incomplet)"));

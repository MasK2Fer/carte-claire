// Prépare dist-site/ pour Cloudflare : node serveur/construire.cjs [https://adresse-du-site]
// Ne copie que les fichiers publics, relie le site à son propre serveur et écrit les règles de sécurité.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, ".."), D = path.join(R, "dist-site"), adresse = (process.argv[2] || "").replace(/\/$/, "");
const PAGES = ["index.html", "pro.html", "carte.html", "mentions.html", "gestion.html"];
const PUBLIC = PAGES.concat("base.css", "commun.js", "enligne.js", "chiffres.js", "glisser.js", "animations-LICENSES.txt", "gestion.js", "fonts.css", "pro.css", "style.css", "tokens.css", "sw.js", "manifest.webmanifest", "qrcode.min.js", "qrcode-LICENSE.txt", "fonts", "icones");
function changer(f, avant, apres) { const p = path.join(D, f), s = fs.readFileSync(p, "utf8"); if (!s.includes(avant)) throw new Error(f + " : introuvable, « " + avant.slice(0, 60) + " »"); fs.writeFileSync(p, s.split(avant).join(apres)); }
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D);
PUBLIC.forEach((f) => fs.cpSync(path.join(R, f), path.join(D, f), { recursive: true }));

changer("enligne.js", 'var SERVEUR = "https://carte-claire.maxime-desmoulin22.workers.dev";', "var SERVEUR = location.origin;");
changer("enligne.js", "var COMPTES = false;", "var COMPTES = true;");
changer("index.html", '<p class="code-line">Code de démonstration de l’espace restaurateur : <span class="num">1234</span></p>', '<p class="code-line">Vous avez un code ? <a href="pro.html">Ouvrir mon compte</a></p>');
changer("index.html", '<span class="label">Code de démonstration</span>\n        <span class="figure">1234</span>', "");
changer("index.html", 'href="pro.html">Ouvrir l’espace restaurateur', 'href="pro.html?demo">Essayer la démonstration');
changer("index.html", "Maquette de démonstration avec des données d’exemple. Chaque visiteur garde ses saisies dans son propre navigateur. Seul un restaurateur qui met sa carte en ligne envoie ce que voient ses clients : plats, prix, allergènes et style.", "La démonstration utilise des données d’exemple et garde vos saisies dans votre navigateur. Avec un compte, les fiches du restaurant sont sauvegardées sur notre serveur.");
changer("pro.html", " : démonstration avec des données d’exemple. Tes saisies restent dans ce navigateur. Si tu mets ta carte en ligne, seul ce que voient tes clients est envoyé : plats, prix, allergènes et style.", " : en démonstration, tes saisies restent dans ce navigateur. Avec un compte, elles sont aussi sauvegardées sur notre serveur. Tes clients ne voient que plats, prix, allergènes et style.");
["index.html", "pro.html"].forEach((f) => changer(f, "https://mask2fer.github.io/carte-claire/", adresse + "/"));
let m = fs.readFileSync(path.join(D, "mentions.html"), "utf8");
const bloc = /<h3>Hébergement du site<\/h3>[\s\S]*?<h3>Hébergement des cartes mises en ligne<\/h3>/, ip = /<p>Comme tout hébergeur, GitHub et Cloudflare[\s\S]*?<\/p>/;
if (!bloc.test(m) || !ip.test(m)) throw new Error("mentions.html a changé : revoir construire.cjs");
m = m.replace(bloc, "<h3>Hébergement du site et des cartes mises en ligne</h3>").replace(ip, '<p>La base de données des cartes est fixée dans l’Union européenne. Comme tout hébergeur, Cloudflare reçoit l’adresse IP de l’appareil qui se connecte, pour afficher la page et assurer la sécurité. Cette société est américaine et son réseau est mondial : la connexion peut passer hors de l’Union européenne. Voir les <a href="https://www.cloudflare.com/fr-fr/privacypolicy/">règles de Cloudflare</a>.</p>');
const local = /<li><strong>Sur votre appareil seulement :<\/strong>[\s\S]*?<\/li>/;
if (!local.test(m)) throw new Error("mentions.html a changé : revoir construire.cjs");
m = m.replace(local, "<li><strong>Dans votre compte :</strong> recettes, ingrédients, coûts, marges et ventes, avec le type de vos appareils connectés et leur dernière visite. Les dix dernières sauvegardes sont gardées, chiffrées dans la base. Ces données servent à les retrouver sur vos appareils ; elles ne sont ni vendues, ni montrées à d’autres restaurants.</li>\n    <li><strong>En démonstration :</strong> tout reste dans votre navigateur.</li>")
  .replace("avec le bouton « Retirer la carte ».", "avec le bouton « Retirer la carte ». Le compte est gardé jusqu’à sa suppression, avec le bouton « Supprimer mon compte ».");
fs.writeFileSync(path.join(D, "mentions.html"), m);

// Seuls nos propres scripts peuvent tourner, et les pages ne parlent qu'à notre serveur
const empreintes = new Set();
PAGES.forEach((f) => { for (const x of fs.readFileSync(path.join(D, f), "utf8").matchAll(/<script>([\s\S]*?)<\/script>/g)) empreintes.add("'sha256-" + crypto.createHash("sha256").update(x[1]).digest("base64") + "'"); });
const csp = "default-src 'none'; script-src 'self' " + [...empreintes].join(" ") + "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
fs.writeFileSync(path.join(D, "_headers"), ["/*", "  Content-Security-Policy: " + csp, "  X-Content-Type-Options: nosniff", "  Referrer-Policy: no-referrer", "  X-Frame-Options: DENY", "  Permissions-Policy: camera=(), microphone=(), geolocation=()", "  Strict-Transport-Security: max-age=31536000", ""].join("\n"));
console.log("dist-site prêt : " + empreintes.size + " scripts autorisés" + (adresse ? ", " + adresse : ", sans adresse (aperçu de partage incomplet)"));

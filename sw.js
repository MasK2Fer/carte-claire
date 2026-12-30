/* Utilisation sans réseau et mises à jour immédiates. À chaque mise en ligne, lancer ./publier.sh : il change V ici et les ?v= partout. */
var V = "23", CACHE = "carte-claire-v" + V, q = "?v=" + V;
var FICHIERS = ["./", "index.html", "pro.html", "carte.html", "mentions.html", "manifest.webmanifest",
  "style.css" + q, "pro.css" + q, "fonts.css" + q, "tokens.css" + q, "base.css" + q, "commun.js" + q, "enligne.js" + q, "qrcode.min.js" + q, "chiffres.js" + q, "glisser.js" + q,
  "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png",
  "fonts/hanken-grotesk-latin-400-normal.woff2", "fonts/hanken-grotesk-latin-500-normal.woff2", "fonts/hanken-grotesk-latin-600-normal.woff2",
  "fonts/newsreader-latin-opsz-normal.woff2", "fonts/newsreader-latin-opsz-italic.woff2",
  "fonts/ibm-plex-mono-latin-400-normal.woff2", "fonts/ibm-plex-mono-latin-500-normal.woff2",
  "fonts/cormorant-garamond-latin-600-normal.woff2", "fonts/oswald-latin-500-normal.woff2",
  "fonts/bricolage-grotesque-latin-600-normal.woff2", "fonts/caveat-latin-700-normal.woff2", "fonts/playfair-display-latin-600-normal.woff2"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FICHIERS.map(function (f) { return new Request(f, { cache: "reload" }); }));
  }).then(function () { return self.skipWaiting(); }));
});
// Le cache du domaine est partagé avec d'autres sites github.io : on n'efface que les nôtres
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (l) {
    return Promise.all(l.filter(function (k) { return k.indexOf("carte-claire-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function garde(req, opt) { return caches.open(CACHE).then(function (c) { return c.match(req, opt); }); }
self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET" || r.url.indexOf(self.registration.scope) !== 0) return;
  if (r.mode === "navigate") { // la page en ligne d'abord, revérifiée à chaque ouverture ; la copie si le réseau manque ou traîne plus de 3 s
    var reseau = fetch(r.url, { cache: "no-cache", credentials: "same-origin" }).then(function (x) { return x.redirected ? fetch(r) : x; }), copie = function () { return garde(r, { ignoreSearch: true }); };
    var attente = new Promise(function (ok) { setTimeout(ok, 3000); }).then(copie).then(function (c) { return c || reseau; });
    e.respondWith(Promise.race([reseau.catch(function () { return copie().then(function (c) { return c || Response.error(); }); }), attente]));
    return;
  }
  e.respondWith(garde(r).then(function (c) { return c || fetch(r); }));
});

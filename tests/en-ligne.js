// Contrôle de la carte en ligne : node tests/en-ligne.js [adresse d'un serveur déjà lancé]
// Sans adresse, le vrai code du serveur tourne ici avec une base SQLite en mémoire.
"use strict";
var http = require("http"), fs = require("fs"), path = require("path"), url = require("url"), RACINE = path.join(__dirname, "..");
var pw; try { pw = require("playwright"); } catch (e) { pw = require("/opt/npm-tools/node_modules/playwright"); }
var rates = 0, CODE = "code-de-controle-1";
function ok(t, bon, d) { console.log((bon ? "  ok    " : "  RATÉ  ") + t + (bon || d == null ? "" : " : " + d)); if (!bon) rates++; }
function ecouter(f) { return new Promise(function (r) { var s = http.createServer(f); s.listen(0, "127.0.0.1", function () { r(s); }); }); }
function base() { // la petite partie de D1 utilisée par le serveur
  var db = new (require("node:sqlite").DatabaseSync)(":memory:");
  return { prepare: function (q) { var a = [], o = { bind: function () { a = [].slice.call(arguments); return o; }, run: async function () { return db.prepare(q).run(...a); }, first: async function (c) { var l = db.prepare(q).get(...a) || null; return c && l ? l[c] : l; } }; return o; } };
}
(async function () {
  var types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml" }, api = process.argv[2], sApi;
  if (!api) {
    var mod = (await import(url.pathToFileURL(path.join(RACINE, "serveur/src/index.js")))).default, env = { DB: base(), CODE_ACTIVATION: CODE };
    sApi = await ecouter(function (q, r) { var m = []; q.on("data", function (x) { m.push(x); }).on("end", async function () { var x = await mod.fetch(new Request("http://x" + q.url, { method: q.method, headers: q.headers, body: /GET|OPTIONS|DELETE/.test(q.method) ? undefined : Buffer.concat(m) }), env); r.writeHead(x.status, Object.fromEntries(x.headers)); r.end(Buffer.from(await x.arrayBuffer())); }); });
    api = "http://127.0.0.1:" + sApi.address().port;
  }
  var site = await ecouter(function (q, r) {
    var f = path.join(RACINE, decodeURIComponent(q.url.split("?")[0])); if (f.slice(-1) === path.sep) f += "index.html";
    fs.readFile(f, function (e, b) { if (e) { r.writeHead(404); return r.end(); } if (/enligne\.js$/.test(f)) b = String(b).replace(/var SERVEUR = "[^"]*"/, 'var SERVEUR = "' + api + '"'); r.writeHead(200, { "content-type": types[path.extname(f)] || "text/plain" }); r.end(b); });
  });
  var B = "http://127.0.0.1:" + site.address().port + "/", nav = await pw.chromium.launch(), erreurs = [];
  async function tel(langue) { var c = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: langue || "fr-FR", serviceWorkers: "block" }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", function (e) { if (!/reading 'update'/.test(e.message)) erreurs.push(e.message); }); return p; } // « update » : le mode hors ligne est coupé pendant ce contrôle
  async function req(m, ch, jeton, corps) { var r = await fetch(api + ch, { method: m, headers: Object.assign({ "content-type": "application/json" }, jeton ? { authorization: "Bearer " + jeton } : {}), body: corps && (typeof corps === "string" ? corps : JSON.stringify(corps)) }); return { s: r.status, d: await r.json().catch(function () { return {}; }) }; }
  var etat = function (p) { return p.evaluate(function () { return JSON.parse(localStorage.getItem("carte-claire-en-ligne-v1")); }); };
  var lue = async function (id) { return (await req("GET", "/c/" + id)).d; };
  async function jusqua(f) { for (var i = 0; i < 60; i++) { if (await f()) return true; await new Promise(function (r) { setTimeout(r, 150); }); } return false; }
  try {
    console.log("Mise en ligne");
    var p = await tel(); await p.goto(B + "pro.html?demo#carte");
    ok("refusée tant que le restaurant n'a pas de nom", /nom de ton restaurant/.test(await p.innerText("#en-ligne")) && !await p.locator("#el-code").count());
    ok("sans carte en ligne, le QR code est annoncé comme démonstration", /QR code de démonstration/.test(await p.innerText("#view")));
    await p.fill("#resto", "Chez Contrôle"); await p.click("#tab-marges"); await p.click("#tab-carte");
    ok("refusée tant qu'il reste des plats d'exemple", /plats d'exemple/.test(await p.innerText("#en-ligne")));
    await p.evaluate(function () { var k = "carte-claire-maquette-v1", s = JSON.parse(localStorage.getItem(k)); s.recettes.forEach(function (r, i) { if (r.cat !== "boisson") r.nom = "Plat réel " + (i + 1); r.noms = {}; }); localStorage.setItem(k, JSON.stringify(s)); });
    var modif = function (f) { return p.evaluate("(function(){var k='carte-claire-maquette-v1',s=JSON.parse(localStorage.getItem(k));(" + f + ")(s);localStorage.setItem(k,JSON.stringify(s));})()"); };
    await modif("function(s){s.garde=s.recettes[0].lignes;s.recettes[0].lignes=[];}"); await p.reload();
    ok("refusée si un plat n'a pas d'ingrédients", /allergènes sont inconnus/.test(await p.innerText("#en-ligne")));
    await modif("function(s){s.recettes[0].lignes=s.garde;delete s.garde;s.recettes[1].statut='a_verifier';}"); await p.reload();
    ok("refusée si une fiche est à vérifier", /À vérifier/.test(await p.innerText("#en-ligne")));
    await modif("function(s){s.recettes[1].statut='ok';}"); await p.reload();
    await p.fill("#el-code", "mauvais-code-000"); await p.click("[data-act=el-creer]"); await p.locator("#el-err:not([hidden])").waitFor();
    ok("refusée si les allergènes ne sont pas relus", /coche la case/.test(await p.innerText("#el-err")));
    await p.check("#el-relu"); await p.click("[data-act=el-creer]"); await p.waitForFunction(function () { return !/coche la case/.test(document.getElementById("el-err").textContent) && !document.getElementById("el-err").hidden; }); await p.locator("#el-err:not([hidden])").waitFor();
    ok("mauvais code refusé", /pas le bon/.test(await p.innerText("#el-err")) && !await etat(p));
    await p.fill("#el-code", CODE); await p.click("[data-act=el-creer]"); await p.locator("#el-etat").waitFor();
    var l = await etat(p); ok("carte en ligne, clé gardée sur l'appareil", l && l.id.length === 12 && l.cle.length === 43);

    console.log("Sur le téléphone d'un client");
    var c = await tel("en-GB"); await c.goto(B + "carte.html?c=" + l.id); await c.locator(".dish").first().waitFor();
    var vu = await c.innerText("#carte");
    ok("il voit les vrais plats, dans sa langue", /Plat réel 1/.test(vu) && /Chez Contrôle/.test(vu) && /I am allergic/.test(vu) && !/velouté/i.test(vu));
    var brut = JSON.stringify(await lue(l.id));
    ok("ni recette, ni coût, ni clé dans ce qui est public", !/lignes|ingredients|cible|cout|perte|tracesNote/i.test(brut) && brut.indexOf(l.cle) < 0);
    await c.locator("#pick-gluten").check({ force: true });

    console.log("Mises à jour");
    await p.click("#tab-recettes"); await p.locator(".list .card").first().click(); await p.fill("#f-prix", "19.5"); await p.locator('.sheet [data-act="save"]').click();
    ok("nouveau prix envoyé tout seul", await jusqua(async function () { return (await lue(l.id)).carte.plats[0].prix === 19.5; }));
    await c.evaluate(function () { window.dispatchEvent(new Event("online")); });
    ok("le client le reçoit, sans perdre son allergie cochée", await jusqua(async function () { return /19,50/.test(await c.innerText("#carte")) && await c.isChecked("#pick-gluten"); }));
    await p.context().setOffline(true);
    await p.locator(".list .card").first().click(); await p.fill("#f-prix", "21"); await p.locator('.sheet [data-act="save"]').click(); await p.locator("#el-barre:not([hidden])").waitFor();
    ok("sans réseau : le restaurateur est prévenu", /pas à jour/.test(await p.innerText("#el-barre")));
    await p.context().setOffline(false);
    ok("au retour du réseau, tout repart seul", await jusqua(async function () { return (await lue(l.id)).carte.plats[0].prix === 21; }) && await jusqua(async function () { return await p.locator("#el-barre").isHidden(); }));
    await p.click("#tab-ventes"); await p.locator("#view input").first().fill("1"); await p.locator("#view input").first().blur(); await p.getByText("Lancer le service").click();
    await p.locator("#view button").filter({ hasText: /Plat réel 1/ }).first().click();
    ok("plat épuisé visible en ligne", await jusqua(async function () { return (await lue(l.id)).carte.plats.some(function (x) { return x.epuise; }); }));

    console.log("Deux appareils et sécurité");
    var p2 = await tel(); await p2.goto(B + "pro.html?demo#carte");
    var st = await p.evaluate(function () { return localStorage.getItem("carte-claire-maquette-v1"); });
    var fichier = JSON.stringify({ app: "carte-claire", version: 2, donnees: JSON.parse(st), enLigne: { id: l.id, cle: l.cle } });
    await p2.click("#tab-recettes"); await p2.locator('#sauvegarde ~ input[type=file], #view input[type=file]').last().setInputFiles({ name: "s.json", mimeType: "application/json", buffer: Buffer.from(fichier) });
    await p2.click("[data-act=rest-yes]"); await p2.click("#tab-carte"); await p2.locator("[data-act=el-forcer]").waitFor();
    ok("un second appareil ne remplace pas la carte sans demander", /autre appareil/.test(await p2.innerText("#en-ligne")));
    await p2.click("[data-act=el-forcer]"); ok("il peut la reprendre avec la sauvegarde", await jusqua(async function () { return /À jour/.test(await p2.innerText("#en-ligne")); }));
    var bonne = (await lue(l.id)).carte, env2 = function (x, extra) { return Object.assign({ carte: x, appareil: "test", forcer: true }, extra || {}); };
    ok("sans clé ou avec une fausse clé : refusé", (await req("PUT", "/c/" + l.id, "", env2(bonne))).s === 401 && (await req("PUT", "/c/" + l.id, "x".repeat(43), env2(bonne))).s === 401 && (await req("DELETE", "/c/" + l.id, CODE)).s === 401);
    var abime = function (f) { var x = JSON.parse(JSON.stringify(bonne)); f(x); return req("PUT", "/c/" + l.id, l.cle, env2(x)); };
    ok("allergène inconnu : toute la carte est refusée", (await abime(function (x) { x.plats[0].contient = ["glutten"]; })).s === 422);
    ok("allergènes absents, prix faux, carte vide, faux logo : refusés", (await abime(function (x) { delete x.plats[0].contient; })).s === 422 && (await abime(function (x) { x.plats[0].prix = "9"; })).s === 422 && (await abime(function (x) { x.plats = []; })).s === 422 && (await abime(function (x) { x.theme = { fond: "#ffffff", accent: "#000000", logo: 'x" onerror="alert(1)' }; })).s === 422);
    ok("trop lourd ou illisible : refusé", (await req("PUT", "/c/" + l.id, l.cle, "x".repeat(1700000))).s === 413 && (await req("PUT", "/c/" + l.id, l.cle, "{")).s === 400);
    var piege = "<img src=x onerror=window.pirate=1>"; await abime(function (x) { x.resto = piege; x.plats[0].nom = piege; });
    var c2 = await tel(); await c2.goto(B + "carte.html?c=" + l.id); await c2.locator(".dish").first().waitFor(); await c2.waitForTimeout(200);
    ok("un nom piégé s'affiche en texte", !await c2.evaluate(function () { return window.pirate; }));
    var codes = await c2.evaluate(function () { return CC.ALLERGENES.map(function (a) { return a.c; }); }), src = fs.readFileSync(path.join(RACINE, "serveur/src/index.js"), "utf8");
    ok("mêmes 14 allergènes dans l'appli et sur le serveur", JSON.stringify(codes) === "[" + /const CODES = \[(.*?)\]/.exec(src)[1].replace(/, /g, ",") + "]");

    console.log("Pannes, côté client");
    var absente = async function (x) { await x.locator(".carte-absente").waitFor(); var t = await x.innerText("#carte"); return /personnel/.test(t) && !/€/.test(t); };
    var c3 = await tel(); await c3.goto(B + "carte.html"); await c3.locator(".dish").first().waitFor(); await c3.goto(B + "carte.html?c=aaaaaaaaaaaa"); ok("carte inconnue : message, aucun plat", await absente(c3));
    await c3.goto(B + "carte.html?c=nimporte"); ok("lien abîmé : message, aucun plat", await absente(c3));
    await c3.route(api + "/**", function (r) { r.abort(); }); await c3.goto(B + "carte.html?c=" + l.id); ok("serveur en panne : message, aucun plat", await absente(c3));
    await c3.unroute(api + "/**"); await c3.click("#reessayer"); await c3.locator(".dish").first().waitFor(); ok("« Réessayer » marche", true);
    await p2.click("[data-act=el-retirer]"); await p2.click("[data-act=el-retirer-oui]"); await p2.locator("#el-code").waitFor();
    ok("carte retirée : plus rien en ligne", (await req("GET", "/c/" + l.id)).s === 404); await c3.reload(); ok("et le client voit le message", await absente(c3));
    ok("aucune erreur dans les pages", !erreurs.length, erreurs.slice(0, 3).join(" | "));
  } catch (e) { ok("contrôle terminé", false, e.message.split("\n").slice(0, 3).join(" ")); }
  await nav.close(); site.close(); if (sApi) sApi.close();
  console.log(rates ? "\n" + rates + " contrôle(s) raté(s)." : "\nTout est bon."); process.exit(rates ? 1 : 0);
})();

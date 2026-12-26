// Contrôle de la version Cloudflare : node tests/cloudflare.js http://127.0.0.1:8799 [code de gestion]
// Crée deux faux restaurants, joue le parcours complet, tente des attaques, puis efface tout.
"use strict";
var pw; try { pw = require("playwright"); } catch (e) { pw = require("/opt/npm-tools/node_modules/playwright"); }
var B = process.argv[2].replace(/\/$/, "") + "/", ADMIN = process.argv[3] || "gestion-de-controle-0001", rates = 0;
function ok(t, bon, d) { console.log((bon ? "  ok    " : "  RATÉ  ") + t + (bon || d == null ? "" : " : " + d)); if (!bon) rates++; }
async function req(m, ch, jeton, corps) { var r = await fetch(B + ch, { method: m, headers: Object.assign({ "content-type": "application/json" }, jeton ? { authorization: "Bearer " + jeton } : {}), body: corps && (typeof corps === "string" ? corps : JSON.stringify(corps)) }); return { s: r.status, d: await r.json().catch(function () { return {}; }) }; }
async function jusqua(f) { for (var i = 0; i < 70; i++) { if (await f()) return true; await new Promise(function (r) { setTimeout(r, 150); }); } return false; }
var KEY = "carte-claire-maquette-v1", CPT = "carte-claire-compte-v1";
(async function () {
  var nav = await pw.chromium.launch(), soucis = [], crees = [];
  async function tel() { var c = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR" }), p = await c.newPage(); p.setDefaultTimeout(10000); p.on("pageerror", function (e) { soucis.push(e.message); }); p.on("dialog", function (d) { soucis.push("fenêtre " + d.message()); d.dismiss(); }); p.on("console", function (m) { if (/Content Security Policy|violates/i.test(m.text())) soucis.push(m.text().slice(0, 200)); }); return p; }
  var lire = function (p, k) { return p.evaluate(function (k) { return JSON.parse(localStorage.getItem(k)); }, k); };
  var sauve = function (p) { return jusqua(async function () { return /Sauvegardé le/.test(await p.locator("#cpt-etat").innerText().catch(function () { return ""; })); }); };
  async function changerPrix(p, prix) { await p.click("#tab-recettes"); await p.locator(".list .card").first().click(); await p.fill("#f-prix", String(prix)); await p.locator('.sheet [data-act="save"]').click(); await p.locator(".sheet").waitFor({ state: "detached" }); }
  try {
    console.log("Pages");
    for (var u of ["", "pro.html", "pro.html?demo#recettes", "pro.html?demo#carte", "pro.html?demo#ventes", "pro.html?demo#marges", "carte.html", "mentions.html", "gestion.html"]) {
      var n = await tel(), r = await n.goto(B + u); await n.waitForTimeout(300);
      ok("/" + u, /script-src/.test(r.headers()["content-security-policy"] || "") && await n.evaluate(function () { return document.body.innerText.length > 40 && document.documentElement.scrollWidth <= innerWidth; })); await n.context().close();
    }
    console.log("Gestion");
    var piege = "Chez <img src=x onerror=alert(1)>", g = await tel(); await g.goto(B + "gestion.html"); await g.fill("#cle", ADMIN); await g.click("#entree button"); await g.locator("#inviter").waitFor();
    await g.fill("#resto", "Chez Contrôle"); await g.click("#inviter button"); await g.locator("#invitation .lien").waitFor(); var lien = await g.innerText("#invitation .lien");
    ok("invitation créée", /pro\.html#code=[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(lien), lien);
    var b0 = await req("POST", "admin/comptes", ADMIN, { resto: piege }); await g.reload(); await g.fill("#cle", ADMIN); await g.click("#entree button"); await g.locator("#liste .card").first().waitFor();
    ok("un nom piégé s'affiche en texte", (await g.innerText("#liste")).indexOf(piege) >= 0); if (process.argv[4]) await g.screenshot({ path: process.argv[4] + "/gestion.png" });
    crees = (await req("GET", "admin/comptes", ADMIN)).d.comptes.filter(function (c) { return c.resto === "Chez Contrôle" || c.resto === piege; }).map(function (c) { return c.id; });

    console.log("Restaurateur");
    var p = await tel(); await p.goto(lien); ok("le code quitte la barre d'adresse", p.url().indexOf("code=") < 0); if (process.argv[4]) await p.screenshot({ path: process.argv[4] + "/entree.png" });
    await p.click("#gate-form button"); await p.locator("#mon-compte").waitFor(); ok("compte ouvert et première sauvegarde faite", await sauve(p) && await p.inputValue("#resto") === "Chez Contrôle");
    var jA = (await lire(p, CPT)).jeton; ok("le même code ne marche pas deux fois", (await req("POST", "compte/ouvrir", "", { code: lien.split("code=")[1], appareil: "x" })).s === 401);
    await p.evaluate(function (k) { var s = JSON.parse(localStorage.getItem(k)); s.recettes.forEach(function (r, i) { if (r.cat !== "boisson") r.nom = "Plat réel " + (i + 1); r.noms = {}; }); localStorage.setItem(k, JSON.stringify(s)); }, KEY); await p.reload(); await p.locator("#mon-compte").waitFor();
    ok("un changement part tout seul", await jusqua(async function () { return /Plat réel 1/.test(JSON.stringify((await req("GET", "compte/sauvegarde", jA)).d)); }));
    await p.click("#tab-carte"); ok("mise en ligne sans autre code", !await p.locator("#el-code").count()); await p.check("#el-relu"); await p.click("[data-act=el-creer]"); await p.locator("#el-etat").waitFor(); var carte = (await req("GET", "compte", jA)).d.carte.id;
    ok("QR code affiché", await p.evaluate(function () { var i = document.querySelector("#qr img"); return i && i.naturalWidth > 100; }));
    var c = await tel(); await c.goto(B + "carte.html?c=" + carte); await c.locator(".dish").first().waitFor(); ok("le client voit les vrais plats", /Plat réel 1/.test(await c.innerText("#carte")));

    console.log("Deux appareils");
    await p.click("#tab-recettes"); await p.click("[data-act=cpt-ajouter]"); var code2 = await p.innerText(".cpt-code"); if (process.argv[4]) await p.locator("#mon-compte").screenshot({ path: process.argv[4] + "/appareil.png" }); await p.click("[data-act=cpt-non]");
    var q = await tel(); await q.goto(B + "pro.html"); await q.fill("#gate-code", code2.toLowerCase()); await q.click("#gate-form button"); await q.locator("#mon-compte").waitFor();
    ok("le second appareil reçoit les fiches et la carte", await jusqua(async function () { return /Plat réel 1/.test(JSON.stringify(await lire(q, KEY))); }) && (await lire(q, "carte-claire-en-ligne-v1")).id === carte);
    await changerPrix(q, 21.5); await jusqua(async function () { return /21\.5/.test(JSON.stringify((await req("GET", "compte/sauvegarde", jA)).d)); });
    ok("le prix changé arrive au client", await jusqua(async function () { return /21\.5/.test(JSON.stringify((await req("GET", "c/" + carte)).d)); }));
    await p.reload(); ok("et sur le premier appareil", await jusqua(async function () { return /21,50/.test(await p.innerText(".list")); }));
    await p.context().setOffline(true); await changerPrix(p, 33); await p.waitForTimeout(3200); await changerPrix(q, 44); await sauve(q); await q.waitForTimeout(3500); await p.context().setOffline(false);
    ok("changements des deux côtés : l'appli demande", await jusqua(async function () { return await p.locator("[data-act=cpt-garder]").isVisible(); })); if (process.argv[4]) await p.screenshot({ path: process.argv[4] + "/conflit.png" });
    await p.click("[data-act=cpt-garder]"); ok("la version choisie est gardée", await jusqua(async function () { return (await req("GET", "compte/sauvegarde", jA)).d.donnees.recettes.some(function (r) { return r.prix === 33; }); }));
    var l = (await req("GET", "compte", jA)).d.sauvegardes, vieille = l.filter(function (x) { return x.moment.length > 10; })[0];
    ok("l'autre version est mise de côté", vieille && (await req("GET", "compte/sauvegarde?moment=" + vieille.moment, jA)).d.donnees.recettes.some(function (r) { return r.prix === 44; }));
    await p.reload(); await p.locator("#mon-compte details").first().waitFor(); await p.locator("#mon-compte summary", { hasText: "Revenir" }).click(); if (process.argv[4]) await p.locator("#mon-compte").screenshot({ path: process.argv[4] + "/compte.png" }); await p.locator("[data-act=cpt-revenir]").first().click(); await p.click("[data-act=cpt-revenir-oui]");
    ok("on peut y revenir", await jusqua(async function () { return (await req("GET", "compte/sauvegarde", jA)).d.donnees.recettes.some(function (r) { return r.prix === 44; }); }));

    console.log("Attaques");
    var jB = (await req("POST", "compte/ouvrir", "", { code: b0.d.code, appareil: piege })).d.jeton, faux = "s" + "A".repeat(43), bonne = (await req("GET", "c/" + carte)).d.carte;
    ok("sans clé, ou avec une fausse : rien", (await req("GET", "compte/sauvegarde")).s === 401 && (await req("GET", "compte", faux)).s === 401);
    ok("un restaurant ne lit pas les fiches d'un autre", !/Plat réel/.test(JSON.stringify([(await req("GET", "compte", jB)).d, (await req("GET", "compte/sauvegarde", jB)).d, (await req("GET", "compte/sauvegarde?moment=" + vieille.moment, jB)).d])));
    ok("il ne modifie ni n'efface la carte d'un autre", (await req("PUT", "c/" + carte, jB, { carte: bonne, appareil: "x", rev: 1, forcer: true })).s === 401 && (await req("DELETE", "c/" + carte, jB)).s === 401);
    ok("ni sans compte", (await req("PUT", "c/" + carte, "compte", { carte: bonne, appareil: "x", rev: 1, forcer: true })).s === 401 && (await req("POST", "c", "nimporte", { carte: bonne, appareil: "x" })).s === 401);
    ok("un compte n'ouvre pas la gestion", (await req("GET", "admin/comptes", jB)).s === 401 && (await req("DELETE", "admin/comptes/" + crees[0], jB)).s === 401);
    var ailleurs = await fetch(B + "compte", { headers: { origin: "https://site-pirate.example", authorization: "Bearer " + jA } }); ok("un autre site ne peut pas appeler le serveur", ailleurs.status === 403 && !ailleurs.headers.get("access-control-allow-origin"));
    ok("texte piégé vers la base : sans effet", (await req("GET", "compte/sauvegarde?moment=" + encodeURIComponent("x' OR '1'='1"), jB)).s === 404);
    ok("trop lourd, illisible, faux format : refusés", (await req("PUT", "compte/sauvegarde", jB, JSON.stringify({ rev: 0, donnees: { x: "a".repeat(1700000) } }))).s === 413 && (await req("PUT", "compte/sauvegarde", jB, "{")).s === 400 && (await req("PUT", "compte/sauvegarde", jB, { rev: 0, donnees: { recettes: 1 } })).s === 422);
    var d = { recettes: [], ingredients: [] }, deux = await Promise.all([1, 2, 3, 4].map(function () { return req("PUT", "compte/sauvegarde", jB, { rev: 0, donnees: d }); }));
    ok("quatre envois en même temps : un seul passe", deux.filter(function (x) { return x.s === 200; }).length === 1 && deux.filter(function (x) { return x.s === 409; }).length === 3, deux.map(function (x) { return x.s; }).join(" "));
    ok("la carte publique ne montre ni recette, ni coût, ni clé", !/lignes|cout|jeton|cle|perte/.test(JSON.stringify((await req("GET", "c/" + carte)).d)));

    console.log("Pause, déconnexion, suppression");
    await req("POST", "admin/comptes/" + crees.filter(function (x) { return x !== b0.d.id; })[0] + "/etat", ADMIN, { etat: "suspendu" });
    ok("compte en pause : la carte n'est plus servie, l'envoi est refusé", (await req("GET", "c/" + carte)).s === 404 && (await req("PUT", "compte/sauvegarde", jA, { rev: 1, donnees: d, forcer: true })).s === 403);
    await p.reload(); ok("le restaurateur est prévenu et garde ses fiches", await jusqua(async function () { return /en pause/.test(await p.innerText("#cpt-barre")); }) && /Plat réel/.test(await p.innerText(".list")));
    await req("POST", "admin/comptes/" + crees.filter(function (x) { return x !== b0.d.id; })[0] + "/etat", ADMIN, { etat: "actif" }); ok("réactivé : la carte revient", (await req("GET", "c/" + carte)).s === 200);
    await req("DELETE", "compte/appareils", jA); await q.reload(); ok("appareil déconnecté à distance : plus d'accès", await jusqua(async function () { return /n'est plus connecté/.test(await q.innerText("#cpt-barre")); }));
    await p.reload(); await p.locator("#mon-compte details").first().waitFor(); await p.locator("#mon-compte summary", { hasText: "Quitter" }).click(); await p.click("[data-act=cpt-supprimer]"); await p.click("[data-act=cpt-supprimer-oui]");
    ok("compte supprimé : fiches et carte effacées", await jusqua(async function () { return (await req("GET", "compte", jA)).s === 401; }) && (await req("GET", "c/" + carte)).s === 404);
    var e = await tel(); await e.goto(B + "pro.html?demo#recettes"); await e.evaluate(function () { return navigator.serviceWorker.ready; }); await e.waitForTimeout(1500); await e.context().setOffline(true); await e.reload(); ok("l'espace restaurateur s'ouvre sans réseau", /Recettes/.test(await e.innerText("body")));
    var st = []; for (var i = 0; i < 14; i++) st.push((await req("POST", "compte/ouvrir", "", { code: "AAAABBBBCC" + (22 + i), appareil: "x" })).s);
    ok("codes essayés à la chaîne : bloqué", st.indexOf(429) >= 0 && st.indexOf(201) < 0, st.join(" ")); ok("code de gestion essayé à la chaîne : bloqué", (await req("GET", "admin/comptes", "faux-code-de-gestion-1")).s === 429);
    ok("le code du serveur n'est pas publié", (await fetch(B + "serveur/src/index.js")).status === 404 && (await fetch(B + "wrangler.europe.jsonc")).status === 404);
    ok("aucune erreur ni script bloqué", !soucis.length, soucis.slice(0, 3).join(" | "));
  } catch (x) { ok("contrôle terminé", false, x.message.split("\n").slice(0, 4).join(" ")); }
  for (var id of crees) await req("DELETE", "admin/comptes/" + id, ADMIN);
  await nav.close(); console.log(rates ? "\n" + rates + " contrôle(s) raté(s)." : "\nTout est bon."); process.exit(rates ? 1 : 0);
})();

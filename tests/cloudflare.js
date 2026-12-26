// Contrôle de la version Cloudflare : node tests/cloudflare.js http://127.0.0.1:8799 [code d'activation]
"use strict";
var pw; try { pw = require("playwright"); } catch (e) { pw = require("/opt/npm-tools/node_modules/playwright"); }
var B = process.argv[2].replace(/\/$/, "") + "/", CODE = process.argv[3] || "code-de-controle-1", rates = 0;
function ok(t, bon, d) { console.log((bon ? "  ok    " : "  RATÉ  ") + t + (bon || d == null ? "" : " : " + d)); if (!bon) rates++; }
(async function () {
  var nav = await pw.chromium.launch(), ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR" }), soucis = [];
  function suivre(p) { p.setDefaultTimeout(10000); p.on("pageerror", function (e) { soucis.push(e.message); }); p.on("console", function (m) { if (/Content Security Policy|violates/i.test(m.text())) soucis.push(m.text().slice(0, 200)); }); return p; }
  try {
    for (var u of ["", "pro.html?demo#recettes", "pro.html?demo#carte", "pro.html?demo#ventes", "pro.html?demo#marges", "carte.html", "mentions.html"]) {
      var n = suivre(await ctx.newPage()), r = await n.goto(B + u); await n.waitForTimeout(300);
      ok("page /" + u + " protégée et lisible", /script-src/.test(r.headers()["content-security-policy"] || "") && await n.evaluate(function () { return document.body.innerText.length > 200; })); await n.close();
    }
    var p = suivre(await ctx.newPage()); await p.goto(B + "pro.html?demo#carte");
    await p.evaluate(function () { var k = "carte-claire-maquette-v1", s = JSON.parse(localStorage.getItem(k)); s.resto = "Chez Contrôle"; s.recettes.forEach(function (r, i) { if (r.cat !== "boisson") r.nom = "Plat réel " + (i + 1); r.noms = {}; }); localStorage.setItem(k, JSON.stringify(s)); });
    await p.reload(); await p.fill("#el-code", CODE); await p.check("#el-relu"); await p.click("[data-act=el-creer]"); await p.locator("#el-etat").waitFor();
    var l = await p.evaluate(function () { return JSON.parse(localStorage.getItem("carte-claire-en-ligne-v1")); }); ok("carte créée sur le même serveur", l && l.id.length === 12);
    ok("QR code affiché malgré les protections", await p.evaluate(function () { var i = document.querySelector("#qr img"); return i && i.naturalWidth > 100; }));
    var cx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR" }), c = suivre(await cx.newPage()); await c.goto(B + "carte.html?c=" + l.id); await c.locator(".dish").first().waitFor();
    ok("un autre téléphone voit les vrais plats", /Plat réel 1/.test(await c.innerText("#carte")));
    await p.goto(B + "pro.html?demo#recettes"); await p.evaluate(function () { return navigator.serviceWorker.ready; }); await p.waitForTimeout(1500); await ctx.setOffline(true); await p.reload(); ok("l'espace restaurateur s'ouvre sans réseau", /Recettes/.test(await p.innerText("body"))); await ctx.setOffline(false);
    var ret = await fetch(B + "c/" + l.id, { method: "DELETE", headers: { authorization: "Bearer " + l.cle } }); ok("carte de contrôle retirée", ret.status === 200);
    var st = []; for (var i = 0; i < 14; i++) st.push((await fetch(B + "c", { method: "POST", headers: { authorization: "Bearer faux-code-" + i }, body: "{}" })).status);
    ok("trop d'essais de code : bloqué", st.indexOf(429) > 0, st.join(" "));
    ok("le code du serveur n'est pas publié", (await fetch(B + "serveur/src/index.js")).status === 404 && (await fetch(B + "wrangler.europe.jsonc")).status === 404);
    ok("aucune erreur ni blocage", !soucis.length, soucis.slice(0, 3).join(" | "));
  } catch (e) { ok("contrôle terminé", false, e.message.split("\n").slice(0, 3).join(" ")); }
  await nav.close(); console.log(rates ? "\n" + rates + " contrôle(s) raté(s)." : "\nTout est bon."); process.exit(rates ? 1 : 0);
})();

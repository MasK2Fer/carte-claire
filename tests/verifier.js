// Contrôle avant mise en ligne : node tests/verifier.js
// Lancé par publier.sh. Une seule erreur, et rien n'est envoyé.
"use strict";
var http = require("http"), fs = require("fs"), path = require("path"), RACINE = path.join(__dirname, "..");
function charger() {
  var pistes = ["playwright", "/opt/npm-tools/node_modules/playwright"];
  for (var i = 0; i < pistes.length; i++) { try { return require(pistes[i]); } catch (e) {} }
  console.error("Contrôle impossible : installe Playwright (npm i -g playwright). Rien n'est envoyé."); process.exit(2);
}
var chromium = charger().chromium, rates = 0;
function ok(titre, bon, detail) { console.log((bon ? "  ok    " : "  RATÉ  ") + titre + (bon || !detail ? "" : " : " + detail)); if (!bon) rates++; }

// Exécuté dans la page. Relit la carte affichée et la compare aux données, sans réutiliser le tri de l'appli.
function controlerTri() {
  var fautes = [], cas = 0, codes = CC.ALLERGENES.map(function (a) { return a.c; });
  function hasard(n) { graine = (graine * 1103515245 + 12345) % 2147483648; return Math.floor(graine / 2147483648 * n); }
  var graine = 7;
  function carteFictive(k) {
    var plats = [];
    for (var i = 0; i < 9; i++) {
      var c = [], t = [];
      codes.forEach(function (x) { var r = hasard(8); if (r === 0) c.push(x); else if (r === 1) t.push(x); });
      var v = c.length && hasard(3) === 0 ? { fr: "sans", en: "", de: "", it: "", es: "", retire: [c[0]] } : { fr: "", retire: [] };
      plats.push({ nom: "Plat " + k + "-" + i, noms: {}, prix: 10, contient: c, traces: t, variante: v, cat: i > 6 ? "boisson" : "plat" });
    }
    return { resto: "Test", lang: "fr", plats: plats, menus: [{ nom: "Menu test", noms: {}, prix: 20, etapes: [{ type: "plat", plats: [0, 1, 2] }] }] };
  }
  var cartes = [CC.EXEMPLE]; for (var k = 0; k < 12; k++) cartes.push(carteFictive(k));
  var choix = codes.map(function (c) { return [c]; }); for (var p = 0; p < 14; p++) choix.push([codes[p], codes[(p + 5) % 14]]);
  cartes.forEach(function (data) {
    CC.LANGS.forEach(function (lang) {
      choix.forEach(function (sel) {
        cas++;
        var d = document.createElement("div"); d.innerHTML = CC.carteHTML(data, lang, sel);
        var u = CC.UI[lang], zone = "", vus = {};
        Array.prototype.forEach.call(d.children, function (el) {
          if (el.classList.contains("menu-rule")) { zone = el.textContent; return; }
          var lieu = el.tagName === "DETAILS" ? "non" : zone.indexOf(u.check) === 0 ? "doute" : zone.indexOf(u.ok) === 0 || zone.indexOf(boissons(lang)) === 0 ? "oui" : "";
          if (!lieu) return;
          el.querySelectorAll(".dish").forEach(function (x) { var n = x.querySelector(".dish-n").cloneNode(true), s = n.querySelector("sup"); if (s) s.remove(); vus[n.textContent.trim()] = { lieu: lieu, surDemande: !!x.querySelector(".note.ok"), traces: !!x.querySelector(".note.warn") }; });
        });
        // Dans un menu, un choix qui contient l'allergène ne doit jamais apparaître sans « sur demande »
        (data.menus || []).forEach(function (m) {
          var bloc = Array.prototype.filter.call(d.querySelectorAll(".dish"), function (x) { return x.querySelector(".dish-n").textContent.trim() === m.nom; })[0];
          if (!bloc) { fautes.push("menu absent"); return; }
          var txt = Array.prototype.map.call(bloc.querySelectorAll(".menu-etape"), function (x) { return x.textContent; }).join(" ") + " ";
          m.etapes.forEach(function (e) { e.plats.forEach(function (i) { var q = data.plats[i], b = q.contient.filter(function (c) { return sel.indexOf(c) >= 0; }); if (b.length && !(q.variante.fr && b.every(function (c) { return q.variante.retire.indexOf(c) >= 0; })) && txt.indexOf(q.nom + " ") >= 0) fautes.push("menu : " + q.nom + " proposé malgré " + b); }); });
        });
        data.plats.forEach(function (q) {
          var nom = (q.noms && q.noms[lang]) || q.nom, vu = vus[nom], b = q.contient.filter(function (c) { return sel.indexOf(c) >= 0; }), t = q.traces.some(function (c) { return sel.indexOf(c) >= 0; });
          var v = q.variante || {}, retirable = b.length && v.fr && b.every(function (c) { return (v.retire || []).indexOf(c) >= 0; });
          var attendu = b.length && !retirable ? "non" : t ? "doute" : "oui";
          if (!vu) fautes.push(lang + " " + sel + " : " + nom + " a disparu");
          else if (vu.lieu !== attendu) fautes.push(lang + " " + sel + " : " + nom + " rangé « " + vu.lieu + " » au lieu de « " + attendu + " »");
          else if (retirable && !vu.surDemande) fautes.push(nom + " : « sur demande » manque");
          else if (attendu === "doute" && !vu.traces) fautes.push(nom + " : avertissement de traces manquant");
        });
      });
    });
  });
  function boissons(l) { return {"fr": "Boissons", "en": "Drinks", "de": "Getränke", "it": "Bevande", "es": "Bebidas"}[l]; }
  return { cas: cas, fautes: fautes };
}

(async function () {
  var types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
  var serveur = http.createServer(function (q, r) {
    var f = path.join(RACINE, decodeURIComponent(q.url.split("?")[0])); if (f.slice(-1) === path.sep) f += "index.html";
    fs.readFile(f, function (e, b) { if (e || f.indexOf(RACINE) !== 0) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[path.extname(f)] || "text/plain" }); r.end(b); });
  });
  await new Promise(function (f) { serveur.listen(0, "127.0.0.1", f); });
  var base = "http://127.0.0.1:" + serveur.address().port + "/", nav = await chromium.launch();
  try {
    var ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR", serviceWorkers: "block" }), p = await ctx.newPage(), erreurs = [];
    p.setDefaultTimeout(8000);
    p.on("pageerror", function (e) { erreurs.push(e.message); });
    p.on("response", function (r) { if (r.status() >= 400 && !/favicon/.test(r.url())) erreurs.push(r.status() + " " + r.url()); });

    console.log("Tri des allergènes");
    await p.goto(base + "carte.html");
    var tri = await p.evaluate(controlerTri);
    ok(tri.cas + " cas (13 cartes, 5 langues, 1 ou 2 allergies)", !tri.fautes.length, tri.fautes.length + " faute(s), dont " + tri.fautes.slice(0, 3).join(" | "));

    console.log("Fiches");
    await p.goto(base + "pro.html?demo#recettes");
    var carte = p.locator(".list .card").first(), feuille = p.locator(".sheet");
    await carte.click(); await p.fill("#f-nom", "Plat du contrôle"); await p.fill("#f-prix", "13.5");
    await p.locator('.sheet [data-act="save"]').click();
    ok("nom changé : demande quoi faire des traductions", /Mushroom/.test(await p.innerText("#trad-perimee")));
    await p.locator("#trad-perimee button").last().click(); await feuille.waitFor({ state: "detached" });
    await carte.click(); await p.click("#trad-nom > summary"); await p.fill("#tr-nomen", "Checked dish"); await p.fill("#tr-nomes", " Plato revisado "); await p.locator('.sheet [data-act="save"]').click(); await feuille.waitFor({ state: "detached" });
    var trad = function (l) { return p.evaluate(function (l) { var c = CC.lireCarte(), d = document.createElement("div"); d.innerHTML = CC.carteHTML(c, l, []); return d.innerText || d.textContent; }, l); };
    ok("traductions de la fiche sur la carte, français si vide", /Checked dish/.test(await trad("en")) && /Plato revisado/.test(await trad("es")) && /Plat du contrôle/.test(await trad("de")));
    await p.click("#tab-carte"); await p.click("#trad-details summary"); await p.click('[data-act="trad-l"][data-l="es"]'); await p.fill("#tl-0", "Plato <b>dos</b>");
    ok("traduction en liste, gardée et affichée en texte", /Plato <b>dos<\/b>/.test(await trad("es")) && /6|7|8|9/.test(await p.innerText("#trad-compte")));
    await p.click("#tab-recettes");
    await p.reload();
    ok("fiche enregistrée, relue après rechargement", /Plat du contrôle/.test(await carte.innerText()) && /13,50/.test(await carte.innerText()));
    var q = await ctx.newPage(); await q.goto(base + "carte.html");
    ok("la carte client reçoit le nom et le prix", /Plat du contrôle[\s\S]{0,40}13,50/.test(await q.locator("#carte").innerText()));

    // Un allergène ajouté par un ingrédient doit atteindre la carte client
    var avant = await p.evaluate(function () { return JSON.parse(localStorage.getItem("carte-claire-carte-v1")).plats[0].contient; });
    var ajout = await p.evaluate(function () {
      var e = JSON.parse(localStorage.getItem("carte-claire-maquette-v1")), r = e.recettes[0], deja = JSON.parse(localStorage.getItem("carte-claire-carte-v1")).plats[0].contient;
      var g = e.ingredients.filter(function (x) { return (x.al || []).some(function (a) { return deja.indexOf(a) < 0; }); })[0];
      return { id: g.id, al: g.al.filter(function (a) { return deja.indexOf(a) < 0; })[0], recette: r.id };
    });
    await carte.click();
    var select = await p.evaluate(function (id) { var s = Array.prototype.filter.call(document.querySelectorAll(".sheet select"), function (x) { return Array.prototype.some.call(x.options, function (o) { return o.value === id; }); })[0]; return s && s.id; }, ajout.id);
    ok("la liste d'ingrédients est là", !!select);
    if (select) {
      await p.selectOption("#" + select, ajout.id);
      await p.locator('.sheet [data-act="save"]').click(); await feuille.waitFor({ state: "detached" });
      var apres = await p.evaluate(function () { return JSON.parse(localStorage.getItem("carte-claire-carte-v1")).plats[0].contient; });
      ok("ingrédient ajouté : son allergène (" + ajout.al + ") arrive sur la carte client", avant.indexOf(ajout.al) < 0 && apres.indexOf(ajout.al) >= 0, JSON.stringify(apres));
    }

    await carte.click(); await p.fill("#f-nom", "Ne pas perdre"); await p.keyboard.press("Escape");
    ok("fiche modifiée : fermer demande confirmation", await feuille.count() === 1 && await p.inputValue("#f-nom") === "Ne pas perdre");
    await p.locator("#quitter .danger").click(); await feuille.waitFor({ state: "detached" });

    console.log("QR code");
    var z = await ctx.newPage(); await z.goto(base + "pro.html?demo#carte"); await z.waitForFunction(function () { var i = document.querySelector("#qr img"); return i && i.naturalWidth; });
    var marge = await z.evaluate(function () {
      var i = document.querySelector("#qr img"), n = i.naturalWidth, c = document.createElement("canvas"); c.width = c.height = n; var g = c.getContext("2d"); g.drawImage(i, 0, 0);
      var d = g.getImageData(0, 0, n, n).data, noir = function (x, y) { return d[(y * n + x) * 4] < 128; }, a = 0, b; while (a < n && !noir(a, a)) a++; b = a; while (b < n && noir(b, a)) b++;
      return a / ((b - a) / 7);
    });
    ok("4 carrés blancs autour, dans l'image", marge >= 4, "marge de " + marge); await z.close();

    console.log("Calendrier des résultats");
    var k = await ctx.newPage(); k.on("pageerror", function (e) { erreurs.push(e.message); });
    await k.goto(base + "pro.html?demo#ventes"); await k.click("#vv-bilan");
    var cal = await k.evaluate(function () {
      var e = JSON.parse(localStorage.getItem("carte-claire-maquette-v1")), jours = Array.prototype.slice.call(document.querySelectorAll("button.cal-jour")), mois = jours[0].dataset.j.slice(0, 7), r = {}, n = 0;
      e.ventes.forEach(function (v) { if (v.date.slice(0, 7) === mois) v.lignes.forEach(function (l) { n += l.q * (l.ht - l.cout); r[v.date] = (r[v.date] || 0) + l.q * (l.ht - l.cout); }); });
      var lit = function (s) { return +s.replace(/[^0-9-]/g, ""); };
      return { ecart: jours.filter(function (b) { return lit(b.querySelector("b").textContent) !== Math.round(r[b.dataset.j]); }).length, jours: jours.length === Object.keys(r).length, total: lit(document.querySelector(".gros").textContent) === Math.round(n) };
    });
    ok("chaque jour et le total du mois sont justes", !cal.ecart && cal.jours && cal.total, JSON.stringify(cal));
    var j1 = k.locator("button.cal-jour").first(); await j1.click();
    ok("toucher un jour ouvre son détail", await j1.getAttribute("aria-pressed") === "true" && (await k.innerText("#v-jour .cal-titre b")).replace(/\D/g, "") === (await j1.locator("b").innerText()).replace(/\D/g, ""));
    await k.click("#vm-avant"); await k.click("#vm-avant"); ok("un mois sans vente le dit", /Aucune vente/.test(await k.innerText("#view")));
    await k.close();

    console.log("Chiffres qui défilent et ordre du ticket");
    var m = await ctx.newPage(); m.on("pageerror", function (e) { erreurs.push(e.message); });
    await m.goto(base + "pro.html?demo#recettes"); await m.locator(".list .card").first().click();
    var lu = function () { return m.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll("#live chiffre-defile"), function (e) { return { texte: e.textContent, vu: (e._internals || e).ariaLabel || e.getAttribute("aria-label"), n: +e.dataset.n }; }); }); };
    await m.evaluate(function () { window.temoin = document.querySelector("#live chiffre-defile"); });
    await m.fill("#f-prix", "27.5"); await m.fill("#q-0", "333"); await m.waitForTimeout(700); var l1 = await lu(), propre = function (x) { return String(x).replace(/\s/g, " "); };
    ok("coût, pourcentage et prix conseillé : le chiffre qui défile est le bon", l1.length === 3 && l1.every(function (x) { return propre(x.texte) === propre(x.vu); }), JSON.stringify(l1));
    ok("le chiffre reste en place au lieu d'être recréé", await m.evaluate(function () { return document.contains(window.temoin); }));
    await m.goto("about:blank"); await m.goto(base + "pro.html?demo#ventes"); await m.click("#vv-saisie"); await m.click('[data-act="v-rang"]');
    if (await m.locator("#glisser").count() === 0) { await m.locator(".rang").nth(1).click(); await m.locator(".rang").nth(0).click(); await m.click('[data-act="v-rang-ok"]'); await m.click('[data-act="v-rang"]'); }
    await m.waitForFunction(function () { return !!window.glisserListe; }); await m.waitForTimeout(200);
    var noms = function () { return m.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll("#glisser > .rang"), function (e) { return e.dataset.id; }); }); };
    var n0 = await noms(), po = m.locator("#glisser .poignee"), b0 = await po.nth(0).boundingBox(), b2 = await po.nth(2).boundingBox();
    await m.mouse.move(b0.x + 22, b0.y + 22); await m.mouse.down(); await m.mouse.move(b0.x + 22, b0.y + 40, { steps: 4 }); await m.mouse.move(b2.x + 22, b2.y + 30, { steps: 12 }); await m.waitForTimeout(150); await m.mouse.up(); await m.waitForTimeout(600);
    var n1 = await noms(), voulu = [n0[1], n0[2], n0[0]].concat(n0.slice(3));
    ok("une fiche glissée prend sa place", n1.join() === voulu.join(), n1.slice(0, 4).join());
    ok("les numéros suivent", await m.evaluate(function () { return Array.prototype.every.call(document.querySelectorAll("#glisser > .rang .num"), function (e, i) { return e.textContent === String(i + 1); }); }));
    await po.nth(0).focus(); await m.keyboard.press("Space"); await m.waitForTimeout(150); await m.keyboard.press("ArrowDown"); await m.waitForTimeout(300); await m.keyboard.press("Space"); await m.waitForTimeout(600);
    voulu = [voulu[1], voulu[0]].concat(voulu.slice(2)); var n2 = await noms();
    ok("au clavier aussi", n2.join() === voulu.join(), n2.slice(0, 4).join());
    await m.click('[data-act="v-rang-ok"]');
    ok("l'ordre est enregistré", (await m.evaluate(function () { return JSON.parse(localStorage.getItem("carte-claire-maquette-v1")).ordre; })).join() === voulu.join()); await m.close();

    console.log("Pages");
    for (var u of ["index.html", "carte.html", "mentions.html", "pro.html?demo#recettes", "pro.html?demo#allergenes", "pro.html?demo#carte", "pro.html?demo#ventes", "pro.html?demo#marges"]) {
      var n = await ctx.newPage(); n.on("pageerror", function (e) { erreurs.push(e.message); }); await n.goto(base + u); await n.waitForTimeout(250);
      ok(u, await n.evaluate(function () { return document.body.innerText.trim().length > 200 && document.documentElement.scrollWidth <= innerWidth; }), "vide ou déborde de l'écran"); await n.close();
    }
    ok("aucune erreur dans les pages", !erreurs.length, erreurs.slice(0, 3).join(" | "));
  } catch (e) { ok("contrôle terminé", false, e.message.split("\n")[0]); }
  await nav.close(); serveur.close();
  console.log(rates ? "\n" + rates + " contrôle(s) raté(s) : rien n'est envoyé." : "\nTout est bon.");
  process.exit(rates ? 1 : 0);
})();

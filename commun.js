/* Carte Claire : code commun à l'espace client et à l'espace restaurateur.
   La carte client ne reçoit que les plats, leurs prix de vente et leurs allergènes :
   aucun ingrédient, aucun coût, aucune marge. */
(function () {
  "use strict";

  // Les 14 allergènes à déclaration obligatoire (règlement INCO, annexe II)
  var ALLERGENES = [
    { c: "gluten", fr: "Gluten", long: "Céréales contenant du gluten", en: "Gluten", de: "Gluten", it: "Glutine", es: "Gluten" },
    { c: "crustaces", fr: "Crustacés", en: "Crustaceans", de: "Krebstiere", it: "Crostacei", es: "Crustáceos" },
    { c: "oeufs", fr: "Œufs", en: "Eggs", de: "Eier", it: "Uova", es: "Huevos" },
    { c: "poissons", fr: "Poissons", en: "Fish", de: "Fisch", it: "Pesce", es: "Pescado" },
    { c: "arachides", fr: "Arachides", en: "Peanuts", de: "Erdnüsse", it: "Arachidi", es: "Cacahuetes" },
    { c: "soja", fr: "Soja", en: "Soy", de: "Soja", it: "Soia", es: "Soja" },
    { c: "lait", fr: "Lait", en: "Milk", de: "Milch", it: "Latte", es: "Leche" },
    { c: "fruits_coque", fr: "Fruits à coque", en: "Tree nuts", de: "Schalenfrüchte", it: "Frutta a guscio", es: "Frutos de cáscara" },
    { c: "celeri", fr: "Céleri", en: "Celery", de: "Sellerie", it: "Sedano", es: "Apio" },
    { c: "moutarde", fr: "Moutarde", en: "Mustard", de: "Senf", it: "Senape", es: "Mostaza" },
    { c: "sesame", fr: "Sésame", long: "Graines de sésame", en: "Sesame", de: "Sesam", it: "Sesamo", es: "Sésamo" },
    { c: "sulfites", fr: "Sulfites", long: "Anhydride sulfureux et sulfites", en: "Sulphites", de: "Sulfite", it: "Solfiti", es: "Sulfitos" },
    { c: "lupin", fr: "Lupin", en: "Lupin", de: "Lupinen", it: "Lupini", es: "Altramuces" },
    { c: "mollusques", fr: "Mollusques", en: "Molluscs", de: "Weichtiere", it: "Molluschi", es: "Moluscos" }
  ];
  var A = {}; ALLERGENES.forEach(function (a, i) { a.n = i + 1; A[a.c] = a; });

  // Pictogrammes des 14 allergènes : jeu de données menuella/food-safety (https://github.com/menuella/food-safety), v2.1.0.
  // MIT License — Copyright (c) 2026 Nuh Kayran
  // Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal
  // in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
  // copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
  // The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
  // THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
  // FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
  // LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
  var ICONS = {"gluten": "<path fill=\"currentColor\" d=\"M12.95 3.5A0.95 0.95 0 0 0 11.05 3.5L11.05 21.8A0.95 0.95 0 0 0 12.95 21.8Z\"/> <path fill=\"currentColor\" d=\"M12 1.25Q14.8 3.125 12 5Q9.2 3.125 12 1.25Z\"/> <path fill=\"currentColor\" d=\"M11.2 9.8Q10.775 6.034 7 5.7Q7.425 9.466 11.2 9.8Z\"/> <path fill=\"currentColor\" d=\"M12.8 9.8Q13.225 6.034 17 5.7Q16.575 9.466 12.8 9.8Z\"/> <path fill=\"currentColor\" d=\"M11.2 14.5Q10.775 10.734 7 10.4Q7.425 14.166 11.2 14.5Z\"/> <path fill=\"currentColor\" d=\"M12.8 14.5Q13.225 10.734 17 10.4Q16.575 14.166 12.8 14.5Z\"/> <path fill=\"currentColor\" d=\"M11.2 19.2Q10.775 15.434 7 15.1Q7.425 18.866 11.2 19.2Z\"/> <path fill=\"currentColor\" d=\"M12.8 19.2Q13.225 15.434 17 15.1Q16.575 18.866 12.8 19.2Z\"/>", "crustaces": "<path fill=\"currentColor\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M15.15 3.96A9.2 9.2 0 1 1 2.94 14.2L7.68 12.9A5.2 5.2 0 1 0 14.58 7.11ZM15.95 6.35A1 1 0 1 0 13.95 6.35A1 1 0 1 0 15.95 6.35ZM16.83 15.99 18.43 18.29 18.97 17.91 17.37 15.61ZM13.35 17.79 13.29 20.89 13.95 20.91 14.01 17.81ZM9.53 16.92 7.63 19.72 8.17 20.08 10.07 17.28ZM7.06 13.8 3.96 15.2 4.24 15.8 7.34 14.4Z\"/> <path fill=\"currentColor\" d=\"M7.68 12.9 2.94 14.2 1.5 18.4Q1.2 19.3 2.1 19.3L6.4 19.3Q7.1 19.3 7.3 18.6Z\"/>", "oeufs": "<path fill=\"currentColor\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M3.85 14.6A8.15 8.15 0 0 0 20.15 14.6C20.15 6.9 16.5 1.25 12 1.25C7.5 1.25 3.85 6.9 3.85 14.6ZM6.173 10.879A6.2 6.2 0 0 1 8.9 7.631L9.5 8.67A5 5 0 0 0 7.301 11.29Z\"/>", "poissons": "<path fill=\"currentColor\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M7.15 8.35C9.45 5.85 12.35 4.5 15.45 4.5C19.1 4.5 21.55 6.95 22.85 10.95C23.05 11.6 23.05 12.4 22.85 13.05C21.55 17.05 19.1 19.5 15.45 19.5C12.35 19.5 9.45 18.15 7.15 15.65L3.35 18.35C2.45 19 1.2 18.35 1.2 17.25V6.75C1.2 5.65 2.45 5 3.35 5.65L7.15 8.35ZM16.9 9.25C16.21 9.25 15.65 9.81 15.65 10.5C15.65 11.19 16.21 11.75 16.9 11.75C17.59 11.75 18.15 11.19 18.15 10.5C18.15 9.81 17.59 9.25 16.9 9.25ZM9.35 9.1C10.15 9.95 10.6 10.95 10.6 12C10.6 13.05 10.15 14.05 9.35 14.9L10.55 15.7C11.55 14.65 12.1 13.35 12.1 12C12.1 10.65 11.55 9.35 10.55 8.3L9.35 9.1Z\" />", "arachides": "<path fill=\"currentColor\" d=\"M17.4 7.6A5.4 5.4 0 1 0 6.6 7.6Q9 12 5.8 16.4A6.2 6.2 0 1 0 18.2 16.4Q15 12 17.4 7.6Z\"/>", "soja": "<path fill=\"currentColor\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M4 20Q15.68 15.68 20 4Q8.32 8.32 4 20ZM9.9 16.1A1.9 1.9 0 1 0 6.1 16.1A1.9 1.9 0 1 0 9.9 16.1ZM13.9 12.1A1.9 1.9 0 1 0 10.1 12.1A1.9 1.9 0 1 0 13.9 12.1ZM17.9 8.1A1.9 1.9 0 1 0 14.1 8.1A1.9 1.9 0 1 0 17.9 8.1Z\"/>", "lait": "<path fill=\"currentColor\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M8.55 1.9Q8.85 1.25 9.55 1.25L14.45 1.25Q15.15 1.25 15.45 1.9L18.35 7.75Q18.5 8.06 18.5 8.4L18.5 21.25Q18.5 22.75 17 22.75L7 22.75Q5.5 22.75 5.5 21.25L5.5 8.4Q5.5 8.06 5.65 7.75ZM12 11.6C13.6 13.6 14.4 14.7 14.4 16.2A2.4 2.4 0 0 1 9.6 16.2C9.6 14.7 10.4 13.6 12 11.6Z\"/>", "fruits_coque": "<path fill=\"currentColor\" d=\"M4.6 8.5A7.4 7.4 0 0 1 19.4 8.5Z\"/> <path fill=\"currentColor\" d=\"M5.6 9.8C5.2 16 8.5 19.6 8.5 19.6C10.2 21.5 11.4 22.5 12 22.5C12.6 22.5 13.8 21.5 15.5 19.6C15.5 19.6 18.8 16 18.4 9.8Z\"/>", "celeri": "<path fill=\"currentColor\" d=\"M9.6 22.4Q9.4 13 11 9.6L13 9.6Q14.6 13 14.4 22.4Z\"/> <circle cx=\"8.6\" cy=\"6.6\" r=\"3.5\" fill=\"currentColor\"/> <circle cx=\"15.4\" cy=\"6.6\" r=\"3.5\" fill=\"currentColor\"/> <circle cx=\"12\" cy=\"4\" r=\"3.7\" fill=\"currentColor\"/>", "moutarde": "<path fill=\"currentColor\" d=\"M8.4 1.25Q7.4 1.25 7.4 2.25L7.4 4.15Q7.4 5.15 8.4 5.15L15.6 5.15Q16.6 5.15 16.6 4.15L16.6 2.25Q16.6 1.25 15.6 1.25Z\"/> <path fill=\"currentColor\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M8.8 6.5Q5.4 8 5.4 12L5.4 20.5Q5.4 22.75 7.65 22.75L16.35 22.75Q18.6 22.75 18.6 20.5L18.6 12Q18.6 8 15.2 6.5ZM16 12.2L8 12.2L8 17.2L16 17.2Z\"/>", "sesame": "<path fill=\"currentColor\" d=\"M4.99 8.55A2.1 1.25 -40 1 1 8.21 5.85A2.1 1.25 -40 1 1 4.99 8.55Z\"/> <path fill=\"currentColor\" d=\"M14.68 5.2A2.1 1.25 35 1 1 18.12 7.6A2.1 1.25 35 1 1 14.68 5.2Z\"/> <path fill=\"currentColor\" d=\"M9.97 12.74A2.1 1.25 -15 1 1 14.03 11.66A2.1 1.25 -15 1 1 9.97 12.74Z\"/> <path fill=\"currentColor\" d=\"M4.3 15.71A2.1 1.25 25 1 1 8.1 17.49A2.1 1.25 25 1 1 4.3 15.71Z\"/> <path fill=\"currentColor\" d=\"M14.98 18.25A2.1 1.25 -30 1 1 18.62 16.15A2.1 1.25 -30 1 1 14.98 18.25Z\"/>", "sulfites": "<path fill=\"currentColor\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M3.6 12.6A8.4 9.4 0 1 0 20.4 12.6A8.4 9.4 0 1 0 3.6 12.6ZM11.37 7.44A9 9 0 0 1 11.37 17.76L10.72 17.3A8.2 8.2 0 0 0 10.72 7.9Z\"/>", "lupin": "<path fill=\"currentColor\" d=\"M12.95 12.5A0.95 0.95 0 0 0 11.05 12.5L11.05 21.8A0.95 0.95 0 0 0 12.95 21.8Z\"/> <circle cx=\"12\" cy=\"3.05\" r=\"1.8\" fill=\"currentColor\"/> <circle cx=\"9.8\" cy=\"6.2\" r=\"1.9\" fill=\"currentColor\"/> <circle cx=\"14.2\" cy=\"6.2\" r=\"1.9\" fill=\"currentColor\"/> <circle cx=\"8.4\" cy=\"9.6\" r=\"2\" fill=\"currentColor\"/> <circle cx=\"12\" cy=\"9.2\" r=\"2\" fill=\"currentColor\"/> <circle cx=\"15.6\" cy=\"9.6\" r=\"2\" fill=\"currentColor\"/> <circle cx=\"7.4\" cy=\"13\" r=\"2\" fill=\"currentColor\"/> <circle cx=\"10.6\" cy=\"13.2\" r=\"2\" fill=\"currentColor\"/> <circle cx=\"13.4\" cy=\"13.2\" r=\"2\" fill=\"currentColor\"/> <circle cx=\"16.6\" cy=\"13\" r=\"2\" fill=\"currentColor\"/>", "mollusques": "<path fill=\"currentColor\" d=\"M12 22.2C7 21.6 2.6 17.2 2.2 11.6A2.6 2.6 0 0 1 7.1 11.6A2.6 2.6 0 0 1 12 11.6A2.6 2.6 0 0 1 16.9 11.6A2.6 2.6 0 0 1 21.8 11.6C21.4 17.2 17 21.6 12 22.2Z\"/>"};
  function ico(c) { return ICONS[c] ? '<svg class="ico" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">' + ICONS[c] + "</svg>" : ""; }

  var UI = {
    fr: { title: "Notre carte", choose: "Je suis allergique ou intolérant à :", ok: "Plats que vous pouvez choisir", check: "À vérifier avec le personnel", all: "Tous nos plats", none: "Aucun plat ne convient à votre sélection.", hidden: "Plats qui ne conviennent pas", contains: "Contient", traces: "Peut contenir des traces de", onRequest: "Possible sur demande", free: "Sans allergène à déclarer", warn: "Signalez toujours votre allergie au personnel avant de commander.", privacy: "Vos choix restent sur votre téléphone : rien n'est enregistré." },
    en: { title: "Our menu", choose: "I am allergic or intolerant to:", ok: "Dishes you can choose", check: "Please check with the staff", all: "All our dishes", none: "No dish matches your selection.", hidden: "Dishes that are not suitable", contains: "Contains", traces: "May contain traces of", onRequest: "Possible on request", free: "No allergen to declare", warn: "Always tell the staff about your allergy before ordering.", privacy: "Your choices stay on your phone: nothing is saved." },
    de: { title: "Unsere Karte", choose: "Ich bin allergisch oder unverträglich gegen:", ok: "Gerichte, die Sie wählen können", check: "Bitte beim Personal nachfragen", all: "Alle unsere Gerichte", none: "Kein Gericht passt zu Ihrer Auswahl.", hidden: "Nicht geeignete Gerichte", contains: "Enthält", traces: "Kann Spuren enthalten von", onRequest: "Auf Anfrage möglich", free: "Keine deklarationspflichtigen Allergene", warn: "Bitte informieren Sie das Personal vor der Bestellung über Ihre Allergie.", privacy: "Ihre Auswahl bleibt auf Ihrem Telefon: Es wird nichts gespeichert." },
    it: { title: "Il nostro menu", choose: "Sono allergico o intollerante a:", ok: "Piatti che puoi scegliere", check: "Da verificare con il personale", all: "Tutti i nostri piatti", none: "Nessun piatto è adatto alla tua selezione.", hidden: "Piatti non adatti", contains: "Contiene", traces: "Può contenere tracce di", onRequest: "Possibile su richiesta", free: "Nessun allergene da dichiarare", warn: "Segnala sempre la tua allergia al personale prima di ordinare.", privacy: "Le tue scelte restano sul tuo telefono: non viene salvato nulla." },
    es: { title: "Nuestra carta", choose: "Soy alérgico o intolerante a:", ok: "Platos que puede elegir", check: "Consulte con el personal", all: "Todos nuestros platos", none: "Ningún plato se ajusta a su selección.", hidden: "Platos no adecuados", contains: "Contiene", traces: "Puede contener trazas de", onRequest: "Posible a petición", free: "Sin alérgenos que declarar", warn: "Informe siempre al personal de su alergia antes de pedir.", privacy: "Sus elecciones se quedan en su teléfono: no se guarda nada." }
  };
  // Étapes d'un menu et mots de la carte, dans les 5 langues
  var ETAPES = {
    amuse: { fr: "Amuse-bouche", en: "Appetiser", de: "Appetithappen", it: "Stuzzichino", es: "Aperitivo" },
    entree: { fr: "Entrée", en: "Starter", de: "Vorspeise", it: "Antipasto", es: "Entrante" },
    plat: { fr: "Plat", en: "Main course", de: "Hauptgericht", it: "Portata principale", es: "Plato principal" },
    fromage: { fr: "Fromage", en: "Cheese", de: "Käse", it: "Formaggio", es: "Queso" },
    dessert: { fr: "Dessert", en: "Dessert", de: "Nachspeise", it: "Dolce", es: "Postre" },
    boisson: { fr: "Boisson", en: "Drink", de: "Getränk", it: "Bevanda", es: "Bebida" }
  };
  var MOTS = {
    fr: { menus: "Nos menus", boissons: "Boissons", ou: "ou", non: "Ce menu ne convient pas à votre sélection.", fini: "Épuisé", menuFini: "Épuisé pour ce service." },
    en: { menus: "Our set menus", boissons: "Drinks", ou: "or", non: "This menu is not suitable for your selection.", fini: "Sold out", menuFini: "Sold out for this service." },
    de: { menus: "Unsere Menüs", boissons: "Getränke", ou: "oder", non: "Dieses Menü passt nicht zu Ihrer Auswahl.", fini: "Ausverkauft", menuFini: "Für diesen Service ausverkauft." },
    it: { menus: "I nostri menu", boissons: "Bevande", ou: "o", non: "Questo menu non è adatto alla tua selezione.", fini: "Esaurito", menuFini: "Esaurito per questo servizio." },
    es: { menus: "Nuestros menús", boissons: "Bebidas", ou: "o", non: "Este menú no se ajusta a su selección.", fini: "Agotado", menuFini: "Agotado para este servicio." }
  };
  var LANGS = ["fr", "en", "de", "it", "es"];

  // Clé de la carte publiée : ne contient que ce que le client a le droit de voir
  var CARTE_KEY = "carte-claire-carte-v1";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function eur(n) { return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €"; }
  function aName(c, lang) { return A[c] ? (A[c][lang] || A[c].fr) : c; }
  function nomPlat(d, lang) { return (lang !== "fr" && d.noms && d.noms[lang]) ? d.noms[lang] : d.nom; }

  // Contenu de la carte vue par le client, mis en page comme une carte de restaurant :
  // nom du plat, points de conduite, prix, et les numéros d'allergènes en exposant (1 à 14, ordre réglementaire).
  // data = { resto, plats: [{ nom, noms, prix, contient: [], traces: [], variante: { fr, en, de, it, es, retire: [] } }] }
  function codes(list) { return list.map(function (x) { return A[x] ? A[x].n : ""; }).join("·"); }
  // Un logo détouré sombre sur un fond sombre (ou clair sur clair) reçoit une plaque pour rester visible
  function plaque(t) {
    var clair = lum(t.fond) > 0.4;
    return t.logoTon === "sombre" && !clair ? " plaque-claire" : t.logoTon === "clair" && clair ? " plaque-sombre" : "";
  }
  // Jour de service : avant 5 h du matin, c'est encore la veille. Un plat épuisé hier ne l'est plus aujourd'hui.
  function jourService() { var d = new Date(); if (d.getHours() < 5) d.setDate(d.getDate() - 1); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function carteHTML(data, lang, sel) {
    var u = UI[lang] || UI.fr;
    var sep = lang === "fr" ? " : " : ": ";
    var th = nettoyer(data.theme) || {};
    var h = (th.photo ? '<img class="menu-photo" src="' + th.photo + '" alt="">' : "") + '<header class="menu-head">' + (th.logo ? '<img class="menu-logo' + plaque(th) + '" src="' + th.logo + '" alt="">' : "") + '<h3 class="menu-resto">' + esc(data.resto) + '</h3><div class="langs" role="group" aria-label="Langue / Language">';
    LANGS.forEach(function (l) { h += '<button class="lang" data-act="lang" data-lang="' + l + '" aria-pressed="' + (l === lang) + '">' + l.toUpperCase() + "</button>"; });
    h += "</div>" + (th.phrase ? '<p class="menu-phrase">' + esc(th.phrase) + "</p>" : "") + "</header>";
    h += '<p class="menu-q">' + esc(u.choose) + '</p><div class="allergen-pick">';
    ALLERGENES.forEach(function (a) {
      h += '<label class="toggle"><input type="checkbox" data-act="pick" id="pick-' + a.c + '" value="' + a.c + '"' + (sel.indexOf(a.c) >= 0 ? " checked" : "") + '><span><b class="n">' + a.n + "</b>" + ico(a.c) + esc(aName(a.c, lang)) + "</span></label>";
    });
    h += "</div>";

    var mots = MOTS[lang] || MOTS.fr;
    // Un plat face à la sélection : convient, possible sur demande, ou à éviter
    function juger(d) {
      var bloque = d.contient.filter(function (x) { return sel.indexOf(x) >= 0; }), v = d.variante || {}, rv = v.retire || [];
      return { d: d, fini: d.epuise === true && data.jourEpuise === jourService(), bloque: bloque, variante: bloque.length > 0 && !!v.fr && bloque.every(function (x) { return rv.indexOf(x) >= 0; }), tr: d.traces.filter(function (x) { return !sel.length || sel.indexOf(x) >= 0; }) };
    }
    function va(o) { return !o.bloque.length || o.variante; }
    // Traces d'un allergène coché : ni conseillé ni exclu, à voir avec le personnel
    function sur(o) { return va(o) && !(sel.length && o.tr.length); }
    function noms(l) { return esc(l.map(function (x) { return aName(x, lang); }).join(", ")); }
    function ligne(o) {
      var d = o.d, t = '<div class="dish' + (o.fini ? " fini" : "") + '"><div class="dish-line"><span class="dish-n">' + esc(nomPlat(d, lang)) + (d.contient.length ? ' <sup class="codes">' + codes(d.contient) + "</sup>" : "") + '</span><span class="lead" aria-hidden="true"></span>' + (o.fini ? '<span class="badge-fini">' + esc(mots.fini) + "</span>" : '<span class="num">' + eur(d.prix) + "</span>") + "</div>";
      if (o.variante) t += '<p class="note ok">' + esc(u.onRequest) + sep + esc(d.variante[lang] || d.variante.fr) + "</p>";
      else if (!sel.length) t += '<p class="note muted">' + (d.contient.length ? esc(u.contains) + sep + noms(d.contient) : esc(u.free)) + "</p>";
      if (o.tr.length) t += '<p class="note warn">' + esc(u.traces) + sep + noms(o.tr) + "</p>";
      return t + "</div>";
    }
    var tous = data.plats.map(juger), noList = tous.filter(function (o) { return !va(o); });
    var section = function (cat) { return tous.filter(function (o) { return (o.d.cat === "boisson") === cat; }); };
    var plats = section(false), verres = section(true), okList = plats.filter(sur), okVerres = verres.filter(sur), doute = tous.filter(function (o) { return va(o) && !sur(o); }), dispo = function (o) { return va(o) && !o.fini; }, net = function (o) { return sur(o) && !o.fini; }, nbDispo = plats.filter(net).length;
    if ((data.menus || []).length) {
      h += '<p class="menu-rule"><span>' + esc(mots.menus) + "</span></p><div>";
      data.menus.forEach(function (m) {
        var etapes = m.etapes.map(function (e) { return { type: e.type, l: e.plats.map(function (i) { return tous[i]; }).filter(Boolean) }; });
        var ok = etapes.every(function (e) { return e.l.some(va); }), reste = etapes.every(function (e) { return e.l.some(dispo); });
        h += '<div class="dish' + (ok ? reste ? "" : " fini" : " off") + '"><div class="dish-line"><span class="dish-n">' + esc(nomPlat(m, lang)) + '</span><span class="lead" aria-hidden="true"></span><span class="num">' + eur(m.prix) + "</span></div>";
        if (!ok) { h += '<p class="note bad">' + esc(mots.non) + "</p></div>"; return; }
        if (!reste) { h += '<p class="note"><b>' + esc(mots.menuFini) + "</b></p>"; }
        etapes.forEach(function (e) {
          h += '<p class="menu-etape"><b>' + esc((ETAPES[e.type] || ETAPES.plat)[lang]) + "</b> " + e.l.filter(va).map(function (o) {
            var notes = o.fini ? ['<strong class="note">' + esc(mots.fini) + "</strong>"] : [];
            if (o.variante) notes.push('<span class="note ok">' + esc(u.onRequest) + sep + esc(o.d.variante[lang] || o.d.variante.fr) + "</span>");
            if (o.tr.length) notes.push('<span class="note warn">' + esc(u.traces) + sep + noms(o.tr) + "</span>");
            return esc(nomPlat(o.d, lang)) + (o.d.contient.length ? ' <sup class="codes">' + codes(o.d.contient) + "</sup>" : "") + (notes.length ? " (" + notes.join(" ; ") + ")" : "");
          }).join(" <i>" + esc(mots.ou) + "</i> ") + "</p>";
        });
        h += "</div>";
      });
      h += "</div>";
    }
    h += '<p class="menu-rule"><span>' + esc(sel.length ? u.ok : u.all) + (sel.length ? " · " + nbDispo + "/" + plats.length : "") + "</span></p><div>";
    if (!nbDispo) h += '<p class="note bad">' + esc(u.none) + "</p>";
    h += okList.map(ligne).join("") + "</div>";
    if (okVerres.length) h += '<p class="menu-rule"><span>' + esc(mots.boissons) + (sel.length ? " · " + verres.filter(net).length + "/" + verres.length : "") + "</span></p><div>" + okVerres.map(ligne).join("") + "</div>";
    if (doute.length) h += '<p class="menu-rule"><span>' + esc(u.check) + " · " + doute.length + "</span></p><div>" + doute.map(ligne).join("") + "</div>";
    if (noList.length) {
      h += "<details><summary>" + esc(u.hidden) + " (" + noList.length + ")</summary><div>";
      noList.forEach(function (o) {
        h += '<div class="dish off"><div class="dish-line"><span class="dish-n">' + esc(nomPlat(o.d, lang)) + '</span></div><p class="note bad">' + esc(u.contains) + sep + esc(o.bloque.map(function (x) { return aName(x, lang); }).join(", ")) + "</p></div>";
      });
      h += "</div></details>";
    }
    h += '<p class="legend-codes">' + ALLERGENES.map(function (a) { return "<span>" + a.n + " " + esc(aName(a.c, lang)) + "</span>"; }).join("") + "</p>";
    h += '<p class="notice">' + esc(u.warn) + "<br>" + esc(u.privacy) + "</p>";
    return h;
  }

  // Cartes enregistrées avant l'ajout de l'espagnol : on complète les plats d'exemple restés tels quels
  function completer(plats) {
    plats.forEach(function (p) {
      EXEMPLE.plats.forEach(function (x) {
        if (p.nom === x.nom && p.noms && p.noms.en && !p.noms.es) p.noms.es = x.noms.es;
        if (p.variante && p.variante.fr && p.variante.fr === x.variante.fr && p.variante.en && !p.variante.es) p.variante.es = x.variante.es;
      });
    });
  }
  // ---------- Carte aux couleurs du restaurant ----------
  // theme = { fond, accent, encre, police, forme, coins, tete, taille, logo, photo, phrase } ; null = style Carte Claire
  var POLICES = {
    moderne: { nom: "Moderne", css: '"Hanken Grotesk", ui-sans-serif, system-ui, sans-serif' },
    classique: { nom: "Classique", css: '"Newsreader", ui-serif, Georgia, serif' },
    elegante: { nom: "Élégante", css: '"Cormorant Garamond", ui-serif, Georgia, serif' },
    bistrot: { nom: "Bistrot", css: '"Oswald", "Arial Narrow", sans-serif' },
    branchee: { nom: "Branchée", css: '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif' },
    chic: { nom: "Chic", css: '"Playfair Display", ui-serif, Georgia, serif' },
    ardoise: { nom: "Ardoise", css: '"Caveat", "Segoe Print", cursive' }
  };
  // Réglages à choix : la première valeur est celle des cartes enregistrées avant leur ajout
  var CHOIX = {
    forme: { titre: "Présentation", v: { pointilles: "Pointillés", epuree: "Épurée", cartes: "Cartes" } },
    coins: { titre: "Coins", v: { droits: "Droits", doux: "Doux", ronds: "Ronds" } },
    tete: { titre: "Nom et logo", v: { gauche: "À gauche", centre: "Au centre" } },
    taille: { titre: "Taille du texte", v: { normale: "Normale", grande: "Grande" } }
  };
  function image(s, max) { return typeof s === "string" && s.length < max && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(s) ? s : ""; }
  function hexOk(s) { return typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s); }
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function hex(a) { return "#" + a.map(function (v) { return ("0" + Math.round(v).toString(16)).slice(-2); }).join(""); }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
  function lum(h) { var p = rgb(h).map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; }
  function contraste(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  // Rapproche une couleur du noir ou du blanc jusqu'à ce qu'elle se lise sur le fond
  function lisible(col, fond, min) {
    var vers = contraste("#000000", fond) >= contraste("#ffffff", fond) ? "#000000" : "#ffffff", t = 0, r = col;
    while (contraste(r, fond) < min && t < 1) { t += 0.05; r = mix(col, vers, Math.min(t, 1)); }
    return r;
  }
  function nettoyer(t) {
    if (!t || !hexOk(t.fond) || !hexOk(t.accent)) return null;
    var n = { fond: t.fond.toLowerCase(), accent: t.accent.toLowerCase(), encre: hexOk(t.encre) ? t.encre.toLowerCase() : "",
      police: POLICES.hasOwnProperty(t.police) ? t.police : "moderne", logo: image(t.logo, 1e6), photo: image(t.photo, 4e5), logoTon: t.logoTon === "clair" || t.logoTon === "sombre" ? t.logoTon : "", phrase: String(t.phrase || "").slice(0, 60) };
    Object.keys(CHOIX).forEach(function (k) { n[k] = CHOIX[k].v.hasOwnProperty(t[k]) ? t[k] : Object.keys(CHOIX[k].v)[0]; });
    return n;
  }
  function couleurs(t) {
    var f = t.fond, sombre = contraste("#ffffff", f) > contraste("#000000", f);
    var encre = lisible(t.encre || (sombre ? "#f4f1ea" : "#14181c"), f, 7);
    // Sur un fond moyen, les encadrés s'éloignent de la couleur du texte au lieu de s'en rapprocher
    var p2 = contraste(encre, f) < 9 ? mix(f, lum(encre) > lum(f) ? "#000000" : "#ffffff", 0.14) : mix(f, encre, 0.07);
    var pire = contraste(encre, p2) < contraste(encre, f) ? p2 : f, accent = lisible(t.accent, pire, 4.5);
    // Les textes discrets et les alertes d'allergènes restent lisibles, quel que soit le fond choisi
    return {
      "--color-sheet": f, "--color-paper": mix(f, encre, 0.06), "--color-paper-2": p2, "--color-paper-3": mix(f, encre, 0.16),
      "--color-ink": encre, "--color-ink-2": lisible(mix(encre, f, 0.08), pire, 7), "--color-muted": lisible(mix(encre, f, 0.35), pire, 4.5),
      "--color-rule": mix(f, encre, 0.22), "--color-rule-2": accent, "--color-accent": accent,
      "--color-accent-ink": contraste("#ffffff", accent) >= contraste("#000000", accent) ? "#ffffff" : "#000000", "--color-focus": accent,
      "--color-warn": lisible("#8a5300", pire, 4.5), "--color-error": lisible("#b3261e", pire, 4.5), "--color-success-ink": lisible("#1f6b43", pire, 4.5),
      "--font-display": POLICES[t.police].css, "--menu-font": POLICES[t.police].css
    };
  }
  var VARS = Object.keys(couleurs({ fond: "#ffffff", accent: "#000000", police: "moderne" }));
  function habiller(el, theme) {
    var t = nettoyer(theme), v = t ? couleurs(t) : null;
    VARS.forEach(function (k) { if (v) el.style.setProperty(k, v[k]); else el.style.removeProperty(k); });
    el.classList.toggle("habillee", !!t);
    ["police"].concat(Object.keys(CHOIX)).forEach(function (k) { if (t) el.setAttribute("data-" + k, t[k]); else el.removeAttribute("data-" + k); });
    return v;
  }
  // Lien de démonstration : le nom et le style voyagent dans l'adresse (après le #, donc jamais envoyés au serveur).
  // Le logo est trop lourd pour un QR code : il ne s'affiche que sur l'appareil où il a été ajouté.
  function lienStyle(data) {
    var t = nettoyer(data.theme), o = { r: String(data.resto || "").slice(0, 60) };
    if (t) { o.f = t.fond.slice(1); o.a = t.accent.slice(1); o.p = t.police; if (t.phrase) o.s = t.phrase; if (t.encre) o.e = t.encre.slice(1); o.c = [t.forme, t.coins, t.tete, t.taille].join("."); }
    if (!t && data.resto === EXEMPLE.resto) return "";
    return "#m=" + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function lireLien(hash) {
    try {
      var m = /^#m=([\w-]+)$/.exec(hash || ""); if (!m) return null;
      var o = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")))));
      var c = String(o.c || "").split(".");
      return { resto: String(o.r || EXEMPLE.resto).slice(0, 60), theme: nettoyer({ fond: "#" + o.f, accent: "#" + o.a, police: o.p, phrase: o.s, encre: "#" + o.e, forme: c[0], coins: c[1], tete: c[2], taille: c[3] }) };
    } catch (e) { return null; }
  }

  function lireCarte() { try { var d = JSON.parse(localStorage.getItem(CARTE_KEY) || "null"); if (d) completer(d.plats); return d; } catch (e) { return null; } }
  function ecrireCarte(data) { try { localStorage.setItem(CARTE_KEY, JSON.stringify(data)); } catch (e) {} }

  // Carte d'exemple : plats, prix de vente et allergènes seulement
  var EXEMPLE = {"resto":"Le Bistrot d'exemple","lang":"fr","plats":[{"nom":"Velouté de champignons","noms":{"en":"Mushroom velouté","de":"Champignon-Cremesuppe","it":"Vellutata di funghi","es":"Crema de champiñones"},"prix":9,"contient":["lait","celeri"],"traces":[],"variante":{"fr":"Sans crème ni beurre, cuit à l'huile d'olive","en":"Without cream or butter, cooked in olive oil","de":"Ohne Sahne und Butter, mit Olivenöl gekocht","it":"Senza panna né burro, cotto con olio d'oliva","es":"Sin nata ni mantequilla, cocinado con aceite de oliva","retire":["lait"]}},{"nom":"Moules marinières, frites","noms":{"en":"Mussels marinière with fries","de":"Miesmuscheln Marinière mit Pommes","it":"Cozze alla marinara con patatine","es":"Mejillones a la marinera con patatas fritas"},"prix":17,"contient":["lait","sulfites","mollusques"],"traces":["gluten","poissons"],"variante":{"fr":"","en":"","de":"","it":"","es":"","retire":[]}},{"nom":"Saumon, beurre blanc, légumes de saison","noms":{"en":"Salmon, beurre blanc, seasonal vegetables","de":"Lachs, Beurre blanc, Saisongemüse","it":"Salmone, beurre blanc, verdure di stagione","es":"Salmón, beurre blanc, verduras de temporada"},"prix":22,"contient":["poissons","lait","sulfites"],"traces":[],"variante":{"fr":"Sans beurre blanc, avec un filet d'huile d'olive","en":"Without beurre blanc, with a drizzle of olive oil","de":"Ohne Beurre blanc, mit etwas Olivenöl","it":"Senza beurre blanc, con un filo d'olio d'oliva","es":"Sin beurre blanc, con un chorrito de aceite de oliva","retire":["lait","sulfites"]}},{"nom":"Tagliatelles au pesto maison","noms":{"en":"Tagliatelle with homemade pesto","de":"Tagliatelle mit hausgemachtem Pesto","it":"Tagliatelle al pesto della casa","es":"Tagliatelle al pesto casero"},"prix":15,"contient":["gluten","lait","fruits_coque"],"traces":[],"variante":{"fr":"Pesto sans noisettes","en":"Pesto without hazelnuts","de":"Pesto ohne Haselnüsse","it":"Pesto senza nocciole","es":"Pesto sin avellanas","retire":["fruits_coque"]}},{"nom":"Paleron de bœuf, purée à la truffe, carottes glacées à l'orange, jus aux échalotes confites","noms":{"en":"Braised beef blade, truffle mash, orange-glazed carrots, confit shallot red wine jus","de":"Geschmortes Schaufelstück vom Rind, Trüffelpüree, Orangen-Karotten, Rotweinjus mit Schalotten","it":"Cappello del prete brasato, purè al tartufo, carote glassate all'arancia, salsa al vino rosso e scalogno","es":"Espaldilla de ternera, puré con trufa, zanahorias glaseadas a la naranja, jugo de vino tinto y chalotas"},"prix":25,"contient":["lait","celeri","sulfites"],"traces":[],"variante":{"fr":"","en":"","de":"","it":"","es":"","retire":[]}},{"nom":"Moelleux au chocolat","noms":{"en":"Chocolate fondant","de":"Schokoladen-Fondant","it":"Tortino al cioccolato","es":"Coulant de chocolate"},"prix":8,"contient":["gluten","oeufs","soja","lait"],"traces":["fruits_coque"],"variante":{"fr":"","en":"","de":"","it":"","es":"","retire":[]}}]};

  window.CC = { jourService: jourService, ETAPES: ETAPES, POLICES: POLICES, CHOIX: CHOIX, lisible: lisible, contraste: contraste, nettoyer: nettoyer, couleurs: couleurs, habiller: habiller, lienStyle: lienStyle, lireLien: lireLien, ico: ico, completer: completer, EXEMPLE: EXEMPLE, ALLERGENES: ALLERGENES, A: A, UI: UI, LANGS: LANGS, esc: esc, eur: eur, aName: aName, carteHTML: carteHTML, lireCarte: lireCarte, ecrireCarte: ecrireCarte };
})();

// Page de gestion, réservée au gérant de Carte Claire. Le code reste en mémoire : il est redemandé à chaque ouverture.
(function () {
  "use strict";
  var cle = "", $ = function (id) { return document.getElementById(id); }, demande = "";
  function el(nom, classe, texte) { var e = document.createElement(nom); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; }
  function appel(m, chemin, corps) {
    $("erreur").hidden = true;
    return fetch("/admin/comptes" + chemin, { method: m, cache: "no-store", credentials: "omit", headers: { authorization: "Bearer " + cle, "content-type": "application/json" }, body: corps ? JSON.stringify(corps) : undefined }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw r.status; return d; });
    }).catch(function (s) { $("erreur").textContent = s === 401 ? "Ce code n'est pas le bon." : s === 429 ? "Trop d'essais : attends une minute." : s === 507 ? "Nombre maximum de comptes atteint." : "Pas fait : réessaie."; $("erreur").hidden = false; throw s; });
  }
  function bouton(texte, classe, f) { var b = el("button", "btn" + (classe ? " " + classe : ""), texte); b.type = "button"; b.addEventListener("click", f); return b; }
  function inviter(nom, code) {
    var z = $("invitation"), lien = location.origin + "/pro.html#code=" + code, msg = "Bonjour, voici ton accès à Carte Claire pour " + nom + " : " + lien + "\nLe lien marche une seule fois, pendant 14 jours. Code : " + code;
    z.textContent = ""; z.appendChild(el("p", "label", "Accès pour " + nom)); z.appendChild(el("p", "lien", lien)); z.appendChild(el("p", "small muted", "Marche une seule fois, pendant 14 jours. Envoie-le seulement au restaurateur."));
    var r = el("div", "row"); r.appendChild(bouton("Copier le message", "", function () { navigator.clipboard.writeText(msg).then(function () { r.firstChild.textContent = "Copié"; }); })); z.appendChild(r); z.hidden = false; z.scrollIntoView({ block: "center" });
  }
  function lister() {
    return appel("GET", "").then(function (d) {
      var z = $("liste"); z.textContent = ""; $("compte-titre").textContent = d.comptes.length + (d.comptes.length > 1 ? " restaurants" : " restaurant");
      d.comptes.forEach(function (c) {
        var k = el("div", "card"), jour = function (x) { return new Date(x).toLocaleDateString("fr-FR"); }, pause = c.etat !== "actif";
        k.appendChild(el("p", "label", c.resto));
        k.appendChild(el("p", "small muted", (pause ? "En pause. " : "") + (c.maj ? "Dernière sauvegarde le " + jour(c.maj) : "Pas encore ouvert") + ". " + c.appareils + (c.appareils > 1 ? " appareils" : " appareil") + (c.carte ? ", carte en ligne." : ".")));
        var r = el("div", "row");
        if (demande === c.id) { k.appendChild(el("p", "small el-souci", "Tout supprimer pour ce restaurant ? C'est définitif.")); r.appendChild(bouton("Oui, supprimer", "danger", function () { appel("DELETE", "/" + c.id).then(function () { demande = ""; lister(); }).catch(function () {}); })); r.appendChild(bouton("Annuler", "", function () { demande = ""; lister(); })); }
        else {
          r.appendChild(bouton("Nouveau code", "", function () { appel("POST", "/" + c.id + "/code").then(function (x) { inviter(c.resto, x.code); }).catch(function () {}); }));
          r.appendChild(bouton(pause ? "Réactiver" : "Mettre en pause", "", function () { appel("POST", "/" + c.id + "/etat", { etat: pause ? "actif" : "suspendu" }).then(lister).catch(function () {}); }));
          r.appendChild(bouton("Supprimer", "danger", function () { demande = c.id; lister(); }));
        }
        k.appendChild(r); z.appendChild(k);
      });
    });
  }
  $("entree").addEventListener("submit", function (e) { e.preventDefault(); cle = $("cle").value.trim(); lister().then(function () { $("cle").value = ""; $("entree").hidden = true; $("suite").hidden = false; }).catch(function () { cle = ""; }); });
  $("inviter").addEventListener("submit", function (e) { e.preventDefault(); var n = $("resto").value.trim(); if (!n) return; appel("POST", "", { resto: n }).then(function (x) { $("resto").value = ""; inviter(n, x.code); return lister(); }).catch(function () {}); });
})();

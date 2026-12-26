// Carte client en ligne : échanges avec le serveur (dossier serveur/). Adresse vide = fonction éteinte, rien ne change.
(function () {
  "use strict";
  var SERVEUR = "https://carte-claire.maxime-desmoulin22.workers.dev";
  // Comptes des restaurants : allumés seulement dans la version Cloudflare (serveur/construire.cjs)
  var COMPTES = false;
  function appel(methode, chemin, jeton, corps, garder) {
    var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, methode === "GET" ? 10000 : 25000), o = { method: methode, signal: stop.signal, cache: "no-store", headers: {}, credentials: "omit" };
    if (jeton) o.headers.authorization = "Bearer " + jeton;
    if (corps) { o.headers["content-type"] = "application/json"; o.body = JSON.stringify(corps); if (garder && o.body.length < 6e4) o.keepalive = true; }
    return fetch(SERVEUR + chemin, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { if (r.ok) return d; var e = new Error(d.erreur || "panne"); e.code = d.erreur || "panne"; e.statut = r.status; throw e; });
    }).finally(function () { clearTimeout(t); });
  }
  CC.compte = !COMPTES ? null : {
    ouvrir: function (code, nom) { return appel("POST", "/compte/ouvrir", "", { code: code, appareil: nom }); },
    lire: function (j) { return appel("GET", "/compte", j); },
    sauvegarde: function (j, moment) { return appel("GET", "/compte/sauvegarde" + (moment ? "?moment=" + encodeURIComponent(moment) : ""), j); },
    envoyer: function (j, rev, donnees, forcer, garder) { return appel("PUT", "/compte/sauvegarde", j, { rev: rev, donnees: donnees, forcer: !!forcer }, garder); },
    code: function (j) { return appel("POST", "/compte/code", j); },
    quitter: function (j) { return appel("DELETE", "/compte/appareil", j); },
    seul: function (j) { return appel("DELETE", "/compte/appareils", j); },
    supprimer: function (j) { return appel("DELETE", "/compte", j); }
  };
  CC.enLigne = {
    actif: !!SERVEUR,
    lire: function (id, rev) { return appel("GET", "/c/" + id + (rev ? "?rev=" + rev : "")); },
    creer: function (code, carte, appareil) { return appel("POST", "/c", code, { carte: carte, appareil: appareil }); },
    envoyer: function (l, carte, appareil, forcer, garder) { return appel("PUT", "/c/" + l.id, l.cle, { carte: carte, appareil: appareil, rev: l.rev, forcer: !!forcer }, garder); },
    retirer: function (l) { return appel("DELETE", "/c/" + l.id, l.cle); }
  };
})();

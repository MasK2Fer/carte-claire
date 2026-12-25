# Serveur des cartes client de Carte Claire

Cloudflare Workers + base D1. Il garde ce que voit le client (plats, prix, allergènes, style), jamais les recettes, les coûts ni les marges.

Installation : ouvrir <https://deploy.workers.cloudflare.com/?url=https://github.com/MasK2Fer/carte-claire/tree/carte-en-ligne/serveur> et inventer un `CODE_ACTIVATION` d'au moins 12 caractères. Ce code permet d'activer la carte d'un restaurant ; il ne s'écrit jamais dans le dépôt.

Vérification : l'adresse du serveur doit répondre `"pret": true`. Mettre ensuite cette adresse dans `enligne.js` (`SERVEUR`).

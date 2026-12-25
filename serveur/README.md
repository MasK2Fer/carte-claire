# Serveur des cartes client de Carte Claire

Cloudflare Workers + base D1. Il garde ce que voit le client (plats, prix, allergènes, style), jamais les recettes, les coûts ni les marges.

Installation : le Worker Cloudflare `carte-claire` est relié à ce dépôt. Chaque envoi sur `main` le réinstalle avec `wrangler.jsonc`, à la racine. Le code d'activation (12 caractères minimum) se règle dans Cloudflare, Settings, « Variables and Secrets » du Worker, en type Secret, nom `CODE_ACTIVATION`. Pas dans la partie Build, et jamais dans le dépôt.

Vérification : <https://carte-claire.maxime-desmoulin22.workers.dev/> doit répondre `"pret":true`.

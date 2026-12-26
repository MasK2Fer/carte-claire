# Déménagement vers Cloudflare

Prêt sur la branche `demenagement-cloudflare`. Le site actuel (GitHub Pages + `wrangler.jsonc`) n'est pas touché.

1. Choisir le nom (recherche de marque INPI), puis acheter le nom de domaine. Les QR codes imprimés doivent utiliser ce domaine.
2. Cloudflare, Storage & databases, D1, Create Database : nom `carte-claire-europe`, Data location, « Specify jurisdiction », EU. Ce choix est définitif.
3. Coller l'identifiant de la base dans `wrangler.europe.jsonc` (`A_REMPLIR`).
4. Créer un second Worker `carte-claire-app` relié au dépôt. Build : `node serveur/construire.cjs https://le-domaine`. Deploy : `npx wrangler deploy -c wrangler.europe.jsonc`.
5. Ajouter le secret `CODE_ACTIVATION` (12 caractères minimum) au nouveau Worker, puis relier le domaine.
6. Contrôle : `node tests/cloudflare.js https://le-domaine "code"`.
7. Testeurs : enregistrer la sauvegarde sur l'ancien site, la charger sur le nouveau, puis remettre la carte en ligne (nouveau QR code).
8. Quand tout le monde a changé : message sur l'ancien site, dépôt en privé, ancienne base supprimée.

À faire avant de vendre : un compte par restaurant, le paiement, les conditions de vente et l'accord sur les données.

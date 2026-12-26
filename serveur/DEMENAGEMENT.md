# Déménagement vers Cloudflare

Prêt sur la branche `demenagement-cloudflare`. Le site actuel (GitHub Pages + `wrangler.jsonc`) n'est pas touché.

1. Choisir le nom (recherche de marque INPI), puis acheter le nom de domaine. Les QR codes imprimés doivent utiliser ce domaine.
2. Cloudflare, Storage & databases, D1, Create Database : nom `carte-claire-europe`, Data location, « Specify jurisdiction », EU. Ce choix est définitif.
3. Coller l'identifiant de la base dans `wrangler.europe.jsonc` (`A_REMPLIR`).
4. Créer un second Worker `carte-claire-app` relié au dépôt. Build : `node serveur/construire.cjs https://le-domaine`. Deploy : `npx wrangler deploy -c wrangler.europe.jsonc`.
5. Ajouter deux secrets au nouveau Worker (jamais dans le dépôt ni dans une conversation), puis relier le domaine :
   - `CODE_ADMIN`, 20 caractères minimum : ouvre `gestion.html`.
   - `CLE_DONNEES`, 32 caractères minimum, tirés au hasard : chiffre les fiches. À garder dans un gestionnaire de mots de passe : perdue, les sauvegardes sont illisibles pour toujours. Ne jamais la changer.
6. Contrôle : `node tests/cloudflare.js https://le-domaine "code de gestion"` (à lancer avant d'inviter de vrais restaurants : il bloque les essais de code pendant une minute).
7. Testeurs : enregistrer la sauvegarde sur l'ancien site, la charger sur le nouveau, puis remettre la carte en ligne (nouveau QR code).
8. Quand tout le monde a changé : message sur l'ancien site, dépôt en privé, ancienne base supprimée.

## Sécurité

Fait : codes à usage unique (60 bits), clés gardées en empreinte, fiches chiffrées (AES-GCM, liées au compte), un compte ne voit que ses données, essais freinés, autres sites refusés, seuls nos scripts autorisés, appareils révocables, oubli après 6 mois, dix sauvegardes.

À faire au déménagement : double authentification sur GitHub, Cloudflare et la boîte mail ; Cloudflare Access devant `/gestion.html` et `/admin/*` ; dépôt en privé ; branche `main` protégée.

Avant de vendre : test par un professionnel extérieur, procédure en cas de fuite (CNIL sous 72 h), paiement, conditions de vente, accord sur les données.

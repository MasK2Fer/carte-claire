# Carte Claire — maquette

Maquette cliquable d'une appli pour restaurateurs : une fiche recette saisie une fois donne le tableau des 14 allergènes, une carte client en 5 langues filtrable par allergie, et le coût matière de chaque plat.

- **Accueil :** https://mask2fer.github.io/carte-claire/
- **Carte client** (ce que voit le client en scannant le QR code) : https://mask2fer.github.io/carte-claire/carte.html
- **Espace restaurateur** (recettes, allergènes, marges ; code de démonstration 1234) : https://mask2fer.github.io/carte-claire/pro.html

La carte client ne reçoit que les plats, leurs prix de vente et leurs allergènes : aucun ingrédient, coût ou marge.

- **Ingrédients** : création et modification, prix calculé depuis l'achat (ex. 90 € pour 3 kg), perte habituelle en %, allergènes à cocher ou à confirmer absents.
- **Pertes** : on saisit la quantité servie ; quantité à acheter = quantité servie ÷ (1 − perte). Modifiable ligne par ligne.
- **Préparations maison** (sauces, fonds, pâtes) : utilisées comme un ingrédient ; coût, allergènes et traces suivent dans les plats, même sur plusieurs niveaux.
- **Boissons** : fiches à part, avec ou sans alcool, et leur propre coût visé.
- **Menus** : étapes et choix pris dans les fiches ; coût minimum, moyen et maximum. Prix HT = prix du menu × (somme des prix HT à la carte ÷ somme des prix TTC), soit la ventilation du BOI-TVA-LIQ-30-20-10-20, § 80 (18 € TTC avec vin → 16,02 € HT).
- **TVA** : 10 % sur place et 20 % sur l'alcool par défaut, réglables dans Marges.
- **Ventes** : quantités par service (midi, soir), dans l'ordre du ticket de caisse, avec contrôle sur le total du ticket. Prix et coûts sont figés au moment de la saisie. Résultats sur un mois (calendrier : reste HT de chaque jour, détail au toucher, gain possible au prix conseillé), 7 jours ou un jour ; les conseils comparent les plats d'une même famille.
- **Décompte en direct** (onglet Service) : portions prêtes, puis une touche par assiette servie. À zéro, le plat est « Épuisé » sur la carte client jusqu'à 5 h du matin. Les assiettes servies préremplissent les ventes. Sur un seul appareil dans cette maquette.
- **Sauvegarde** : un fichier JSON à garder ou à restaurer sur un autre appareil. Un fichier incomplet est refusé, pour ne jamais perdre un allergène en silence.
- **Sans réseau** : après une première visite en ligne de l'espace restaurateur, toutes les pages s'ouvrent hors ligne (`sw.js`) et l'appli s'installe sur l'écran d'accueil. **Publier** : `./publier.sh "ce qui change"` lance d'abord le contrôle automatique (`node tests/verifier.js` : tri des allergènes, fiches, pages), et n'envoie rien s'il y a une erreur. Ensuite il numérote la version partout, enregistre et envoie. Les pages ouvertes proposent alors la nouvelle version.
- **Carte à la DA du restaurant** : logo (les couleurs en sont tirées), photo d'en-tête, 8 ambiances, couleurs, 7 polices, présentation, coins, titre, taille du texte, phrase ; aperçu en direct et annulation. Contrastes corrigés tout seuls. Le lien du QR code emporte le style, pas le logo ni la photo.
- **Habillage** : `pro.css` ne concerne que l'espace restaurateur à l'écran ; `style.css` sert à l'accueil, à la carte client et à l'impression.
- Données d'exemple ; les prix des ingrédients sont fictifs.
- L'import photo, le scan de code-barres et la lecture de facture sont simulés.
- Le code d'accès est une démonstration, pas une vraie protection : la vraie version aura des comptes avec mot de passe.
- Chaque visiteur garde ses saisies dans son propre navigateur : rien n'est envoyé ni partagé.
- Pictogrammes des allergènes : [menuella/food-safety](https://github.com/menuella/food-safety) (licence MIT, texte dans `commun.js`).
- Carte aux couleurs du restaurant (ambiances, couleurs, police, logo, phrase d'accueil) : le QR code et le lien transportent le nom et le style, pas le logo ni les plats.
- QR code : [qrcodejs](https://github.com/davidshimjs/qrcodejs) (licence MIT, texte dans qrcode-LICENSE.txt).
- **Carte en ligne** : `enligne.js` (adresse du serveur ; vide = fonction éteinte) et `serveur/` (Cloudflare Workers + D1). Le QR code devient `carte.html?c=…` et ne change plus. Le serveur ne reçoit que ce que voit le client, vérifie tout, et refuse une carte entière si un allergène est inconnu. Chaque carte a une clé secrète, gardée sur l'appareil et dans la sauvegarde. Si la carte ne se charge pas, le client lit « Demandez au personnel », jamais les plats d'exemple. Contrôle : `node tests/en-ligne.js`.

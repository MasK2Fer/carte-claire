#!/bin/sh
# Met en ligne : ./publier.sh "ce qui change"
# Donne le même nouveau numéro à toutes les pages, sinon les appareils garderaient l'ancienne version.
set -e
cd "$(dirname "$0")"
[ -n "$1" ] || { echo 'Dis ce qui change : ./publier.sh "texte"'; exit 1; }
[ "$(git branch --show-current)" = main ] || { echo "À lancer depuis la branche main"; exit 1; }
# Contrôle : tri des allergènes, fiches et pages. Une erreur arrête tout, rien n'est envoyé.
node tests/verifier.js
node --no-warnings tests/en-ligne.js
V=$(sed -n 's/^var V = "\([0-9]*\)".*/\1/p' sw.js); N=$((V + 1))
for f in index.html pro.html carte.html mentions.html gestion.html style.css sw.js; do
  sed "s/?v=$V\"/?v=$N\"/g; s/^var V = \"$V\"/var V = \"$N\"/" "$f" > "$f.tmp" && mv "$f.tmp" "$f"
done
git add -A && git commit -qm "$1" && git push origin main && echo "Version $N envoyée"

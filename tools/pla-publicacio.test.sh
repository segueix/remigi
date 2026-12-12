#!/usr/bin/env bash
# Proves aïllades, sense connexió ni canvis al repositori de treball.
set -euo pipefail
source "$(dirname "$0")/pla-publicacio.sh"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
git init -q -b main
git config user.name prova
git config user.email prova@example.invalid
canvi() {
  mkdir -p "$(dirname "$1")"
  echo canvi >> "$1"
  git add "$1"
  git commit -qm "$1"
}
comprova() {
  local resultat
  resultat=$(pla_publicacio "$1" HEAD "$2")
  [[ "$resultat" == "recalibra=$3" ]] || { echo "Resultat inesperat $resultat"; exit 1; }
}
canvi README.md
base=$(git rev-parse HEAD)
for f in cami escenes decorat melodies so remicrack.test calibrat; do
  canvi "apps/web/src/remicrack/$f.ts"
  comprova "$base" auto false
done
canvi apps/web/src/screens/RemiCrack.css
comprova "$base" auto false
comprova "$base" forca true
comprova '' auto true
canvi apps/web/src/remicrack/remicrack.ts
motor=$(git rev-parse HEAD)
comprova "$base" auto true
canvi apps/web/src/remicrack/cami.ts
comprova "$base" auto true
comprova "$motor" auto false
comprova "$base" mai false
comprova '' mai false
# Només compta una execució que va recalibrar i publicar.
GITHUB_REPOSITORY=prova/remigi
gh() {
  case "$2" in
    */workflows/*) printf '43\t%s\n42\t%s\n41\t%s\n' "$motor" "$motor" "$base" ;;
    */43/jobs) echo 'success skipped' ;;
    */42/jobs) echo 'skipped success' ;;
    */41/jobs) echo 'success success' ;;
    *) return 1 ;;
  esac
}
[[ "$(ultima_calibracio)" == "$base" ]]
echo 'Proves de selecció i agrupació correctes.'

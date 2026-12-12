#!/usr/bin/env bash
# Decideix si cal recalibrar el RemiCrack. Compara el tram complet des de la
# darrera calibració desada: un push de disseny no ha d'amagar canvis del motor.
#   mai   (fusions): es publica de seguida, amb els valors actuals.
#   auto  (cada dia i a mà): recalibra si el motor ha canviat des de la darrera calibració.
#   forca (a mà): recalibra sempre.
set -euo pipefail

# La darrera execució que va recalibrar i publicar (els valors només es desen si es publica).
ultima_calibracio() {
  local runs id sha resultat
  runs=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/desplega.yml/runs?branch=main&status=success&per_page=100" \
    --jq '.workflow_runs[] | [.id, .head_sha] | @tsv')
  while read -r id sha; do
    [[ -n "$id" ]] || continue
    resultat=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$id/jobs" \
      --jq '[.jobs[] | select(.name == "Publica") | .conclusion] + [.jobs[] | .steps[]? | select(.name == "Recalibra el RemiCrack") | .conclusion] | join(" ")')
    if [[ "$resultat" == "success success" ]]; then
      echo "$sha"
      return
    fi
  done <<< "$runs"
}

pla_publicacio() {
  local base=$1 cap=$2 mode=$3
  local motor=(
    apps/web/src/remicrack/{remicrack,nivells,elements,objectius,dificultat,partida,faristol,impuls,festes,calibratge}.ts
    packages/core/src/core/constants.ts
    tools/{recalibra,comprova}-remicrack.ts
  )
  if [[ "$mode" == mai ]]; then
    echo 'recalibra=false'
    return
  fi
  if [[ "$mode" == forca || -z "$base" ]] || ! git merge-base --is-ancestor "$base" "$cap"; then
    echo 'recalibra=true'
    return
  fi
  local status=0
  git diff --quiet "$base" "$cap" -- "${motor[@]}" || status=$?
  case "$status" in
    0) echo 'recalibra=false' ;;
    1) echo 'recalibra=true' ;;
    *) return "$status" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  base=''
  [[ "$1" == mai ]] || base=$(ultima_calibracio)
  echo "Darrera calibració publicada: ${base:-cap}"
  pla_publicacio "$base" "$GITHUB_SHA" "$1" | tee -a "$GITHUB_OUTPUT"
fi

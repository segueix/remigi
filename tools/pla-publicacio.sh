#!/usr/bin/env bash
# Compara el tram complet. Un push de disseny no ha d'amagar canvis del motor.
set -euo pipefail

ultima_publicacio() {
  local runs id sha resultat
  runs=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/desplega.yml/runs?branch=main&status=success&per_page=50" \
    --jq '.workflow_runs[] | [.id, .head_sha] | @tsv')
  while read -r id sha; do
    [[ -n "$id" ]] || continue
    resultat=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$id/jobs" \
      --jq '.jobs[] | select(.name == "Publica") | .conclusion')
    if [[ "$resultat" == success ]]; then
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
  base=$(ultima_publicacio)
  echo "Darrera publicació confirmada: ${base:-cap}"
  pla_publicacio "$base" "$GITHUB_SHA" "$1" | tee -a "$GITHUB_OUTPUT"
fi

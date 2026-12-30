#!/usr/bin/env bash
# Rebuild the slide PDFs in parallel (needs a TeX Live install with latexmk).
set -euo pipefail
cd "$(dirname "$0")"
export TEXINPUTS="$PWD/theme:${TEXINPUTS:-}"

pids=()
for tex in 0*/presentation/*.tex; do
  (cd "$(dirname "$tex")" && latexmk -pdf -interaction=nonstopmode -halt-on-error \
    -silent -outdir=build "$(basename "$tex")" > /dev/null \
    && cp build/"$(basename "$tex" .tex)".pdf . && echo "built ${tex%.tex}.pdf") &
  pids+=($!)
done
status=0
for pid in "${pids[@]}"; do wait "$pid" || status=1; done
exit $status

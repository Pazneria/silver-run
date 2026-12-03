#!/usr/bin/env bash
set -euo pipefail
target=${1:?Expected a staged Silver Run Pages directory}
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# Refuse to mask edits in a different set of release archives.
printf '%s  %s\n' \
  258636b15fe7c6c37470cea27f00b630d8f7173cdebfa09aa821cb60a63677ee "$target/playtest.js" \
  1f691731b06e73c8c76cd366a4d8e7b42f89b8328afb4c8939908f81c3277e11 "$target/mountain-city/figures.js" | sha256sum -c -
for path in playtest.js garment-drape.mjs garment-tailor.mjs thigh-fit.mjs mountain-city/figures.js; do
  install -m 0644 "$here/$path" "$target/$path"
done

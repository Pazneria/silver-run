#!/usr/bin/env bash
set -euo pipefail
target=${1:?Expected the staged Silver Run site}
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# These are the exact assembled release versions, after the existing cloth pass.
printf '%s  %s\n' \
  51ca42761f63a7b7cb87a1efd1d31d33fb3d1be9ace6420631a6bd62180b2745 "$target/playtest.js" \
  d9a2bb1a9c2a21ab50c3157cbae37d6fe0fe67afb313193a6d9412081280d673 "$target/blackglass-inhabitants.mjs" \
  fa26c4dc6936ca52b92c47cccdf7c35b3f33384f8080570653fe6d257bacd307 "$target/blackglass/adapter.mjs" \
  283f6115ea104fd0ea3c1c9bec66b526551f9bfafb50bb9152304d4d67d2cc75 "$target/playtest.html" | sha256sum -c -
for file in timed-combat.mjs timed-combat.css combat-hud.mjs combat-pose.mjs blackglass-inhabitants.mjs blackglass/adapter.mjs playtest.html playtest.js; do
  install -m 0644 "$here/$file" "$target/$file"
done

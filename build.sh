#!/usr/bin/env bash
# Stamps style.css, script.js and scene.js with their content hash, so browsers never show an old version.
set -euo pipefail
cd "$(dirname "$0")"
for f in style.css script.js scene.js; do
  h=$(sha1sum "$f" | cut -c1-8)
  sed -i -E "s#((href|src)=\"(\.\./)?${f//./\\.})(\?v=[0-9a-z]+)?\"#\1?v=$h\"#" index.html blog.html posts/*.html
done

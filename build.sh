#!/usr/bin/env bash
# Siteyi iki dilde derler: _site/tr ve _site/en, kökte dil yönlendirmesi.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf _site
quarto render tr
quarto render en
cp shared/root-index.html _site/index.html
touch _site/.nojekyll
echo "Hazır: _site/"

#!/bin/sh
# Publica o ramo homologacao em https://ereism1.github.io/homologacao/ (repositório ereism1/homologacao, Pages no ramo main).
# A cada vez substitui tudo por um envio só, pra não acumular cópias do site.
set -e
cd "$(dirname "$0")/.."
[ "$(git branch --show-current)" = homologacao ] || { echo "só a partir do ramo homologacao"; exit 1; }
npm run teste && npm run homologacao
V=$(git rev-parse --short HEAD); T=$(mktemp -d); cp -r saida-homologacao/. "$T"; cd "$T"
git init -q -b main && git add -A
git -c user.name=ereism1 -c user.email=ereism1@users.noreply.github.com commit -qm "homologacao $V"
git push -q --force https://github.com/ereism1/homologacao.git main
echo "publicado: $V"

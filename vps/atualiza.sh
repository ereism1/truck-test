#!/bin/sh
# Busca no GitHub a última versão que passou nos testes. Roda de 2 em 2 minutos, sem senha nenhuma guardada aqui.
set -eu
REPO=${REPO:-https://github.com/ereism1/truck-test.git}; PASTA=${PASTA:-/srv/truco/site}
[ -d "$PASTA/.git" ] || git clone -q --depth 1 --branch publicado "$REPO" "$PASTA"
cd "$PASTA"
git fetch -q --depth 1 origin publicado
[ "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" ] && exit 0
git reset -q --hard FETCH_HEAD
echo "site atualizado: $(git log -1 --format=%s)"

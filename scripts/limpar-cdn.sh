#!/usr/bin/env bash
# Avisa o jsDelivr (CDN de onde o app lê o Banco Aberto) que o catálogo e os índices mudaram.
# Sem isso, a cópia em cache pode levar até 12 horas para se atualizar. Falhas não interrompem a automação.
REPO="${GITHUB_REPOSITORY:-santosjp10/avaliacoes}"
for f in banco/catalogo.json banco/indice/*.json; do
  curl -fsS -m 20 "https://purge.jsdelivr.net/gh/${REPO}@main/${f}" > /dev/null && echo "CDN atualizado: $f" || echo "Aviso: não consegui atualizar $f no CDN"
done
exit 0

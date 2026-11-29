#!/bin/sh
# Regenera las páginas de archify. Ejecutar desde la raíz del repositorio:
#   ARCHIFY=/ruta/a/archify sh docs/agentes/arquitectura/archify/fuentes/regenerar.sh
# Cada diagrama se valida y se abre en un navegador sin cabeza (finalize); si algo falla, el comando lo dice.
set -e
A="${ARCHIFY:-$HOME/.claude/skills/archify}"
D=docs/agentes/arquitectura/archify
for par in architecture:agentes architecture:componentes sequence:consulta lifecycle:estados dataflow:capas; do
  t=${par%%:*}; n=${par##*:}
  node "$A/bin/archify.mjs" finalize "$t" "$D/fuentes/$n.$t.json" "$D/$n.html" --quality showcase
done
node "$A/bin/archify.mjs" finalize erd "$D/fuentes/datos.erd.json" "$D/datos.html" --quality standard
(cd "$D/fuentes" && node "$A/bin/archify.mjs" finalize explainer candidate.archify.md ../../arquitectura-y-guardrails.html --repo-root ../../../../..)

#!/bin/sh
# Carga supabase/seed.sql en la base local una sola vez.
set -eu

# Salvaguarda: solo contra la base del compose (sección "Salvaguardas" de la Fase 0).
if [ "${SEED_TARGET:-}" != "local" ]; then
  echo "seed: SEED_TARGET=local es obligatorio" >&2
  exit 1
fi
case "${PGHOST:-}" in
  db|localhost|127.0.0.1) ;;
  *) echo "seed: host no local ($PGHOST), se cancela" >&2; exit 1 ;;
esac

if [ "$(psql -tAc "select 1 from auth.users where email = 'admin@sgn.test'")" = "1" ]; then
  echo "seed: la base ya tiene datos sintéticos, se omite"
  exit 0
fi

psql -v ON_ERROR_STOP=1 -q -f /seed.sql > /dev/null
echo "seed: datos sintéticos cargados"

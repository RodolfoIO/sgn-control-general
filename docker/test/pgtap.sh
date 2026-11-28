#!/bin/sh
set -eu

if ! docker compose ps --status running --services | grep -qx "db"; then
  echo "pgtap: el servicio db no está en ejecución; usa docker compose up -d --wait" >&2
  exit 1
fi

docker compose exec -T db psql \
  -U postgres \
  -d postgres \
  -v ON_ERROR_STOP=1 \
  -c "create extension if not exists pgtap with schema extensions" \
  >/dev/null

failed=0
found=0
for file in supabase/tests/*.test.sql; do
  [ -e "$file" ] || continue
  found=1
  output=$(mktemp)

  echo "pgtap: $file"
  if ! docker compose exec -T db psql \
    -U postgres \
    -d postgres \
    -v ON_ERROR_STOP=1 \
    <"$file" >"$output" 2>&1; then
    cat "$output"
    rm -f "$output"
    failed=1
    continue
  fi

  cat "$output"
  if grep -Eq '^[[:space:]]*(not ok|Bail out!|# Looks like)' "$output"; then
    failed=1
  fi
  rm -f "$output"
done

if [ "$found" -eq 0 ]; then
  echo "pgtap: no se encontraron pruebas en supabase/tests/*.test.sql" >&2
  exit 1
fi

# `agentes` no debe estar expuesto en PostgREST (F4-A4): pedir ese perfil debe fallar (406).
# Se omite si el gateway local no está publicado.
gateway="${PGTAP_GATEWAY_URL:-http://localhost:8000}"
anon_key=$(sed -n 's/^SUPABASE_ANON_KEY=//p' docker/local.env | head -1)
if [ -n "$anon_key" ] && curl -s -o /dev/null --max-time 3 "$gateway/rest/v1/"; then
  status=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 \
    -H "apikey: $anon_key" -H "Authorization: Bearer $anon_key" -H "Accept-Profile: agentes" \
    "$gateway/rest/v1/inventario_bienes?limit=1")
  if [ "$status" = "406" ]; then
    echo "ok - PostgREST no expone el esquema agentes (HTTP 406)"
  else
    echo "not ok - PostgREST respondió HTTP $status al perfil agentes; debe ser 406"
    failed=1
  fi
else
  echo "pgtap: gateway no disponible; se omite la comprobación de PostgREST"
fi

exit "$failed"

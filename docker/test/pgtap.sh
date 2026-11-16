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

exit "$failed"

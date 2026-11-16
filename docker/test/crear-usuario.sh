#!/bin/sh
set -eu

if ! docker compose ps --status running --services | grep -qx "functions"; then
  echo "crear-usuario: el servicio functions no está en ejecución; usa docker compose up -d --wait" >&2
  exit 1
fi

set -a
. docker/local.env
set +a

base_url="http://localhost:8000"
payload='{"email":"nuevo@sgn.test","password":"sgn-local-123","rol_id":"98f83331-5d3e-430b-a6f3-b5eda7c9738f","area_id":"1da46196-bb9c-468a-ba7b-29f6cb277aa6"}'
headers=$(mktemp)
body=$(mktemp)
trap 'rm -f "$headers" "$body"' EXIT

without_token_status=$(curl -sS \
  -D "$headers" \
  -o "$body" \
  -w "%{http_code}" \
  -X POST "$base_url/functions/v1/crear-usuario" \
  -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  --data "$payload")

if [ "$without_token_status" != "401" ]; then
  echo "crear-usuario: se esperaba 401 sin JWT y se recibió $without_token_status" >&2
  cat "$body" >&2
  exit 1
fi
echo "crear-usuario: rechazo sin JWT (401)"

login_response=$(curl -sS \
  -X POST "$base_url/auth/v1/token?grant_type=password" \
  -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  --data '{"email":"sinasistente@sgn.test","password":"sgn-local-123"}')
non_admin_token=$(
  printf '%s' "$login_response" |
    sed -n 's/.*"access_token":"\([^"]*\)".*/\1/p'
)

if [ -z "$non_admin_token" ]; then
  echo "crear-usuario: no fue posible iniciar sesión con el usuario de prueba" >&2
  printf '%s\n' "$login_response" >&2
  exit 1
fi

non_admin_status=$(curl -sS \
  -D "$headers" \
  -o "$body" \
  -w "%{http_code}" \
  -X POST "$base_url/functions/v1/crear-usuario" \
  -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Authorization: Bearer $non_admin_token" \
  -H "Content-Type: application/json" \
  --data "$payload")

if [ "$non_admin_status" != "403" ]; then
  echo "crear-usuario: se esperaba 403 con un usuario sin permiso y se recibió $non_admin_status" >&2
  cat "$body" >&2
  exit 1
fi
echo "crear-usuario: rechazo de usuario sin permiso (403)"

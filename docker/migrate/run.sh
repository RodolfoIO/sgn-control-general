#!/bin/sh
# Aplica supabase/migrations/ en orden sobre la base local, una sola vez cada una.
# Lleva el registro en supabase_migrations.schema_migrations, la misma tabla que
# usa la CLI de Supabase.
set -eu

MIGRATIONS_DIR=/migrations
# Migraciones que cargan datos reales de la organización: nunca se aplican en local
# (sección 2.11 de la propuesta). El seed sintético las sustituye.
SKIP="20261012223945"

psql -v ON_ERROR_STOP=1 -q <<'SQL'
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);
SQL

applied=0
for file in "$MIGRATIONS_DIR"/*.sql; do
  name=$(basename "$file" .sql)
  version=${name%%_*}

  if [ "$(psql -tAc "select 1 from supabase_migrations.schema_migrations where version = '$version'")" = "1" ]; then
    continue
  fi

  case " $SKIP " in
    *" $version "*)
      echo "omitida (datos reales): $name"
      ;;
    *)
      echo "aplicando: $name"
      psql -v ON_ERROR_STOP=1 -q -f "$file" > /dev/null
      applied=$((applied + 1))
      ;;
  esac

  psql -v ON_ERROR_STOP=1 -q -c \
    "insert into supabase_migrations.schema_migrations (version, name) values ('$version', '${name#*_}')"
done

# PostgREST recarga el esquema para ver las tablas y funciones nuevas.
psql -q -c "notify pgrst, 'reload schema'"
echo "migraciones aplicadas: $applied"

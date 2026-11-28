-- F4-A3: RPC `public.agentes_ejecutar_consulta(dominio text, sql text)` (D-007, D-011).
--
-- Última barrera de seguridad entre el SQL generado por un agente de dominio y la base. El
-- validador de Deno (carril B) ya filtró el texto; esta función vuelve a comprobar lo esencial
-- porque no se debe confiar en que el validador no se omita:
--
--   1. SECURITY INVOKER: corre con la identidad de quien pregunta, así la RLS de las tablas base
--      (a través de las vistas `security_invoker`) devuelve solo lo que esa persona puede ver.
--   2. Requiere sesión (`auth.uid()`), dominio del catálogo y SQL de tamaño razonable.
--   3. Rechaza texto con comentarios, comillas dobles, `$`, `\`, `;`, referencias a cualquier
--      esquema que no sea `agentes`, vistas `agentes.*` que no sean del dominio y funciones de
--      sistema (`pg_*`, `dblink`, `lo_*`, `set_config`...). El agente solo escribe SQL simple
--      con nombres en minúscula, así que ninguna consulta legítima se pierde.
--   4. `search_path = pg_catalog` (sin `agentes`): todo nombre de relación debe ir calificado
--      `agentes.<vista>`, de modo que una vista de otro dominio no se cuele sin esquema.
--   5. Transacción de solo lectura (`set local transaction_read_only = on`; PostgreSQL no permite
--      ponerlo como atributo de función, por eso se hace con `set_config(..., true)`), timeout obligatorio (ver más abajo) y
--      límite de filas acotado.
--   6. El SQL se ejecuta como subconsulta: `select ... from (<sql>) q limit N`. Con eso una
--      segunda sentencia produce error de sintaxis y un `INSERT`/`DELETE` no es una consulta.
--
-- Retorna `jsonb`: arreglo de filas (`[{"col": valor}, ...]`), `[]` si no hay filas. Cada
-- rechazo lanza `P0001` con un mensaje que empieza por el código (`DOMINIO_INVALIDO`,
-- `SQL_RECHAZADO`); sin sesión lanza `42501`; el timeout lanza `57014`.
--
-- Parámetro de configuración (solo para pruebas; se acota siempre):
--   agentes.max_filas   (por defecto 500, entre 1 y 5000)

begin;

create function public.agentes_ejecutar_consulta(dominio text, sql text)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog
as $$
declare
  c_max_sql constant integer := 8000;
  v_dominio text := lower(btrim(dominio));
  v_sql text := btrim(sql);
  v_texto text;
  v_vistas text[];
  v_permitidas text[];
  v_vista text;
  v_esquema text;
  v_timeout integer;
  v_limite integer;
  v_resultado jsonb;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada';
  end if;

  v_permitidas := case v_dominio
    when 'inventario' then array[
      'inventario_bienes', 'inventario_vales', 'inventario_mantenimientos', 'instalaciones'
    ]
    when 'ingresos' then array['ingresos_diarios', 'ingresos_mensuales', 'instalaciones']
    when 'eventos' then array['eventos_registros', 'eventos_solicitudes_dafa', 'instalaciones']
  end;

  if v_permitidas is null then
    raise exception using
      errcode = 'P0001',
      message = 'DOMINIO_INVALIDO: el dominio debe ser inventario, ingresos o eventos';
  end if;

  if v_sql is null or v_sql = '' then
    raise exception using errcode = 'P0001', message = 'SQL_RECHAZADO: la consulta está vacía';
  end if;
  if length(v_sql) > c_max_sql then
    raise exception using
      errcode = 'P0001',
      message = 'SQL_RECHAZADO: la consulta supera ' || c_max_sql || ' caracteres';
  end if;

  v_texto := lower(v_sql);

  if v_texto !~ '^\s*(select|with)\s' then
    raise exception using
      errcode = 'P0001',
      message = 'SQL_RECHAZADO: solo se permiten consultas SELECT';
  end if;

  if v_texto ~ '(--|/\*|\*/|"|\$|\\|;)' then
    raise exception using
      errcode = 'P0001',
      message = 'SQL_RECHAZADO: comentarios, comillas dobles, $, \ y ; no están permitidos';
  end if;

  -- Cualquier otro esquema (rrhh, auth, public, inventario, information_schema, ...).
  for v_esquema in
    select nspname::text
    from pg_catalog.pg_namespace
    where nspname <> 'agentes'
  loop
    if v_texto ~ ('(^|[^a-z0-9_])' || v_esquema || '\s*\.') then
      raise exception using
        errcode = 'P0001',
        message = 'SQL_RECHAZADO: solo se pueden consultar vistas agentes.* del dominio';
    end if;
  end loop;

  -- Solo vistas del dominio.
  select coalesce(array_agg(m[1]), '{}'::text[])
  into v_vistas
  from regexp_matches(v_texto, '(?:^|[^a-z0-9_])agentes\s*\.\s*([a-z0-9_]+)', 'g') as m;

  foreach v_vista in array v_vistas loop
    if not (v_vista = any (v_permitidas)) then
      raise exception using
        errcode = 'P0001',
        message = 'SQL_RECHAZADO: la vista agentes.' || v_vista || ' no pertenece al dominio '
          || v_dominio;
    end if;
  end loop;

  if cardinality(v_vistas) = 0 then
    raise exception using
      errcode = 'P0001',
      message = 'SQL_RECHAZADO: la consulta debe leer alguna vista agentes.* del dominio';
  end if;

  -- Funciones y objetos de sistema que un agente nunca necesita.
  if v_texto ~ '(^|[^a-z0-9_])(pg_[a-z0-9_]*|dblink[a-z0-9_]*|lo_[a-z0-9_]+|set_config|current_setting|nextval|setval|txid_[a-z0-9_]*|query_to_xml[a-z0-9_]*|xmlforest|copy|into)([^a-z0-9_]|$)' then
    raise exception using
      errcode = 'P0001',
      message = 'SQL_RECHAZADO: la consulta usa funciones o palabras reservadas no permitidas';
  end if;

  -- PostgreSQL arma el temporizador de `statement_timeout` al iniciar la sentencia de nivel
  -- superior (aquí, la llamada a esta función), así que un `set_config` dentro de ella no lo
  -- cambia para la ejecución en curso. El tiempo máximo lo impone la configuración del rol
  -- (`alter role authenticated set statement_timeout`, que PostgREST aplica en cada petición;
  -- en Supabase es 8 s). Para no depender de eso a ciegas, la función falla cerrada: si no hay
  -- timeout, o es mayor al máximo, rechaza la consulta.
  v_timeout := (
    select setting::integer
    from pg_catalog.pg_settings
    where name = 'statement_timeout'
  );
  if v_timeout = 0 or v_timeout > 30000 then
    raise exception using
      errcode = 'P0001',
      message = 'TIMEOUT_NO_CONFIGURADO: statement_timeout debe estar entre 1 ms y 30 s';
  end if;

  v_limite := least(
    greatest(coalesce(nullif(current_setting('agentes.max_filas', true), '')::integer, 500), 1),
    5000
  );

  -- SET LOCAL equivalente: dura hasta el fin de la transacción (en PostgREST, la petición).
  -- Una vez activo, la transacción no puede volver a lectura-escritura.
  perform set_config('transaction_read_only', 'on', true);

  -- El salto de línea antes del `)` evita que un comentario final se coma el cierre.
  execute
    'select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) '
    || 'from (select * from (' || v_sql || E'\n) as q limit ' || v_limite || ') as t'
  into v_resultado;

  return v_resultado;
end;
$$;

revoke all on function public.agentes_ejecutar_consulta(text, text) from public, anon;
grant execute on function public.agentes_ejecutar_consulta(text, text) to authenticated;

comment on function public.agentes_ejecutar_consulta(text, text) is
  'Ejecuta SQL de solo lectura de un dominio del asistente sobre vistas agentes.* con la identidad y la RLS de quien llama. Devuelve un arreglo jsonb de filas (máx. 500). Exige un statement_timeout de rol de 30 s o menos.';

commit;

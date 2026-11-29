-- D-025: endurece `public.agentes_ejecutar_consulta` tras la revisión de seguridad.
--
-- Hallazgo: la versión anterior filtraba por listas negras textuales y se evadía con funciones
-- que reciben el nombre de la tabla como texto (`table_to_xml(('rrhh'||'.colaboradores')::regclass,...)`,
-- `schema_to_xml`, `ts_stat('select ... rrhh.colaboradores')`), también para quien no tiene el
-- permiso `asistente`, porque la RPC se puede llamar directo por PostgREST sin pasar por la
-- edge function. Además `repeat`/`lpad` permitían agotar la memoria.
--
-- Cambios (misma firma, mismo retorno jsonb, mismos códigos de error P0001 con prefijo):
--   1. Permiso de página `asistente` (misma regla que la edge function: rol `heroe` o
--      `permiso_ver` en la página, vía `eventos_privado.tiene_permiso_pagina`). Sin permiso:
--      P0001 `SIN_PERMISO:`. Diferencia mínima: la edge function exige además un área no nula.
--   2. LISTA BLANCA de funciones: todo `identificador(` debe estar en una lista cerrada
--      (la de `FUNCIONES_PERMITIDAS_POR_DEFECTO` del validador Deno, sin las capaces de
--      amplificar memoria: generate_series, lpad, rpad, replace, concat, concat_ws), más
--      coalesce/nullif/greatest/least (nodos propios en el AST de Deno) y palabras clave SQL.
--   3. Se rechazan `::reg*`, regclass/regproc..., oid, xml (y *_xml), ts_stat, tsvector, chr,
--      `||`, current_user y similares, y caracteres no ASCII fuera de literales.
--   4. El contenido de los literales de cadena se elimina antes de los filtros textuales
--      (`'auth.x'` ya no da falso positivo). Comentarios, `"`, `$`, `\` y `;` se siguen
--      rechazando sobre el texto completo.
--   5. No se ejecuta bajo un rol de solo lectura distinto: ver D-025 (cambiaría la identidad
--      que usan las políticas RLS `to authenticated`).

begin;

create or replace function public.agentes_ejecutar_consulta(dominio text, sql text)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog
as $$
declare
  c_max_sql constant integer := 8000;
  c_funciones constant text[] := array[
    -- Agregados
    'count', 'sum', 'avg', 'min', 'max', 'string_agg', 'array_agg', 'bool_and', 'bool_or',
    'every', 'stddev', 'stddev_pop', 'stddev_samp', 'variance', 'var_pop', 'var_samp',
    'percentile_cont', 'percentile_disc', 'mode',
    -- Ventana
    'row_number', 'rank', 'dense_rank', 'percent_rank', 'cume_dist', 'ntile', 'lag', 'lead',
    'first_value', 'last_value', 'nth_value',
    -- Fechas
    'now', 'date_trunc', 'date_part', 'extract', 'age', 'make_date', 'make_time',
    'make_timestamp', 'make_interval', 'to_char', 'to_date', 'to_timestamp', 'to_number',
    'date_bin', 'justify_days', 'justify_hours', 'justify_interval', 'isfinite',
    -- Texto
    'lower', 'upper', 'initcap', 'length', 'char_length', 'character_length', 'trim', 'btrim',
    'ltrim', 'rtrim', 'substring', 'substr', 'left', 'right', 'position', 'strpos',
    'split_part', 'starts_with', 'reverse', 'translate',
    -- Matemáticas
    'abs', 'round', 'ceil', 'ceiling', 'floor', 'trunc', 'mod', 'power', 'sqrt', 'sign', 'div',
    -- Arreglos
    'unnest', 'array_length', 'cardinality',
    -- Nodos propios en el AST (no son llamadas a función en Deno)
    'coalesce', 'nullif', 'greatest', 'least'
  ];
  -- Palabras clave y tipos con modificador que pueden ir antes de un paréntesis sin ser llamadas.
  c_sintaxis constant text[] := array[
    'in', 'exists', 'as', 'over', 'filter', 'case', 'values', 'cast', 'any', 'all', 'some',
    'and', 'or', 'not', 'on', 'where', 'when', 'then', 'else', 'select', 'from', 'join', 'by',
    'group', 'having', 'union', 'intersect', 'except', 'using', 'lateral', 'distinct',
    'between', 'like', 'ilike', 'similar', 'is', 'with', 'recursive', 'materialized', 'limit',
    'offset', 'array', 'row', 'within', 'order', 'partition',
    'numeric', 'decimal', 'varchar', 'char', 'character', 'timestamp', 'timestamptz', 'time',
    'timetz', 'interval'
  ];
  v_dominio text := lower(btrim(dominio));
  v_sql text := btrim(sql);
  v_texto text;
  v_limpio text;
  v_m text[];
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

  -- Misma regla que la edge function (permiso de página `asistente`); la RPC es alcanzable
  -- directo por PostgREST, así que no puede delegarlo en la edge function.
  if not coalesce(eventos_privado.tiene_permiso_pagina('asistente', 'ver'), false) then
    raise exception using
      errcode = 'P0001',
      message = 'SIN_PERMISO: la persona no tiene el permiso de página asistente';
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

  -- Sobre el texto completo (también dentro de literales): conservador a propósito.
  if v_texto ~ '(--|/\*|\*/|"|\$|\\|;)' then
    raise exception using
      errcode = 'P0001',
      message = 'SQL_RECHAZADO: comentarios, comillas dobles, $, \ y ; no están permitidos';
  end if;

  -- Sin contenido de literales: 'auth.x' o 'oid' dentro de una cadena son datos, no código.
  v_limpio := regexp_replace(v_texto, '''([^'']|'''')*''', '''''', 'g');

  if v_limpio ~ '[^\x09\x0a\x0d\x20-\x7e]' then
    raise exception using
      errcode = 'P0001',
      message = 'SQL_RECHAZADO: solo se permiten caracteres ASCII fuera de los literales';
  end if;

  if position('||' in v_limpio) > 0 then
    raise exception using
      errcode = 'P0001',
      message = 'SQL_RECHAZADO: la concatenación || no está permitida';
  end if;

  -- Conversión de texto a objeto, XML, búsqueda de texto y otras rutas que leen tablas por nombre.
  if v_limpio ~ '(::\s*reg|(^|[^a-z0-9_])(reg(class|proc|procedure|oper|operator|type|namespace|role|config|dictionary|collation)|oid|oidvector|xml|tsvector|tsquery|chr|ts_stat|current_user|session_user|user|current_role|current_catalog|current_schema|system_user)([^a-z0-9_]|$)|to_reg[a-z0-9_]*|[a-z0-9_]*xml[a-z0-9_]*)' then
    raise exception using
      errcode = 'P0001',
      message = 'SQL_RECHAZADO: la consulta usa conversiones a objetos, XML o funciones no permitidas';
  end if;

  -- Cualquier otro esquema (rrhh, auth, public, inventario, information_schema, ...).
  for v_esquema in
    select nspname::text
    from pg_catalog.pg_namespace
    where nspname <> 'agentes'
  loop
    if v_limpio ~ ('(^|[^a-z0-9_])' || v_esquema || '\s*\.') then
      raise exception using
        errcode = 'P0001',
        message = 'SQL_RECHAZADO: solo se pueden consultar vistas agentes.* del dominio';
    end if;
  end loop;

  -- Solo vistas del dominio.
  select coalesce(array_agg(m[1]), '{}'::text[])
  into v_vistas
  from regexp_matches(v_limpio, '(?:^|[^a-z0-9_])agentes\s*\.\s*([a-z0-9_]+)', 'g') as m;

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

  -- Palabras de sistema que un agente nunca necesita.
  if v_limpio ~ '(^|[^a-z0-9_])(pg_[a-z0-9_]*|dblink[a-z0-9_]*|lo_[a-z0-9_]+|set_config|current_setting|nextval|setval|txid_[a-z0-9_]*|copy|into)([^a-z0-9_]|$)' then
    raise exception using
      errcode = 'P0001',
      message = 'SQL_RECHAZADO: la consulta usa funciones o palabras reservadas no permitidas';
  end if;

  -- LISTA BLANCA de funciones (lookbehind, no un carácter consumido: así `f(g(` revisa f y g). Un identificador precedido por `as` es un alias o un tipo.
  for v_m in
    select m
    from regexp_matches(v_limpio, '(?<![a-z0-9_])(as\s+)?([a-z_][a-z0-9_]*)\s*\(', 'g') as m
  loop
    if v_m[1] is null
       and not (v_m[2] = any (c_funciones) or v_m[2] = any (c_sintaxis)) then
      raise exception using
        errcode = 'P0001',
        message = 'SQL_RECHAZADO: la función ' || v_m[2] || ' no está permitida';
    end if;
  end loop;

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
  'Ejecuta SQL de solo lectura de un dominio del asistente sobre vistas agentes.* con la identidad y la RLS de quien llama. Exige el permiso de página asistente, una lista blanca de funciones y un statement_timeout de rol de 30 s o menos. Devuelve un arreglo jsonb de filas (máx. 500). Ver D-025.';

commit;

-- F4-A4: pruebas de seguridad de las vistas `agentes.*` y de la RPC
-- `public.agentes_ejecutar_consulta` (D-007, D-011).
--
-- Se ejecuta con `npm run test:db` contra el seed sintético (usuarios en docs/agentes/entorno-local.md).
-- Orden: primero estructura y permisos (como postgres), luego rechazos de la RPC, luego llamadas
-- que sí se ejecutan. Una llamada que se ejecuta deja la transacción en solo lectura
-- (`set local transaction_read_only = on`), así que las pruebas que escriben van antes o usan
-- `reset role` y se esperan fallidas por esa razón.

begin;
set search_path = public, extensions, agentes;

select id as admin_id from auth.users where email = 'admin@sgn.test' \gset
select id as region_id from auth.users where email = 'region@sgn.test' \gset
select id as inventario_id from auth.users where email = 'inventario@sgn.test' \gset
select id as sinasistente_id from auth.users where email = 'sinasistente@sgn.test' \gset

select plan(94);

-- ---------------------------------------------------------------------------
-- Estructura: vistas, security_invoker, permisos, columnas
-- ---------------------------------------------------------------------------

select is(
  (select count(*)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'agentes' and c.relkind = 'v' and c.relname <> 'costo_ejecucion'),
  8::bigint,
  'agentes tiene exactamente las 8 vistas de dominio aprobadas (más costo_ejecucion, de administración)'
);

select is(
  (select count(*)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'agentes' and c.relkind = 'v' and c.relname <> 'costo_ejecucion'
     and 'security_invoker=true' = any (c.reloptions)),
  8::bigint,
  'todas las vistas agentes.* usan security_invoker = true'
);

select is(
  (select count(*)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'agentes' and c.relkind = 'v' and c.relname <> 'costo_ejecucion'
     and has_table_privilege('authenticated', c.oid, 'select')
     and not has_table_privilege('authenticated', c.oid, 'insert')
     and not has_table_privilege('authenticated', c.oid, 'update')
     and not has_table_privilege('authenticated', c.oid, 'delete')),
  8::bigint,
  'authenticated solo tiene SELECT en las vistas'
);

select is(
  (select count(*)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'agentes' and c.relkind in ('v', 'r')
     and has_table_privilege('anon', c.oid, 'select')),
  0::bigint,
  'anon no puede leer nada de agentes'
);

select is(
  (select 'security_invoker=true' = any (reloptions) from pg_class where oid = 'agentes.costo_ejecucion'::regclass),
  true,
  'agentes.costo_ejecucion usa security_invoker (la RLS de la bitácora decide quién ve filas)'
);

select is(
  has_schema_privilege('anon', 'agentes', 'usage'),
  false,
  'anon no tiene USAGE sobre el esquema agentes'
);

select is(
  (select count(*)
   from pg_depend d
   join pg_rewrite rw on rw.oid = d.objid
   join pg_class v on v.oid = rw.ev_class
   join pg_namespace vn on vn.oid = v.relnamespace
   join pg_class t on t.oid = d.refobjid
   join pg_namespace tn on tn.oid = t.relnamespace
   where d.classid = 'pg_rewrite'::regclass
     and d.refclassid = 'pg_class'::regclass
     and vn.nspname = 'agentes'
     and v.relkind = 'v'
     and tn.nspname not in ('agentes', 'agentes_privado', 'infraestructura', 'inventario', 'ingresos', 'eventos')),
  0::bigint,
  'ninguna vista depende de rrhh, auth, autorizacion ni otros esquemas fuera de los 4 de negocio'
);

-- D-027: la vista privada corre con permisos de su dueño; sus columnas quedan fijadas aquí.
select is(
  (select string_agg(column_name::text, ',' order by ordinal_position)
   from information_schema.columns
   where table_schema = 'agentes_privado' and table_name = 'instalaciones'),
  'id,nombre,region_id,tipo_instalacion_id,municipio,departamento,es_activo,es_sede_regional',
  'agentes_privado.instalaciones solo expone columnas no sensibles'
);
select is(
  has_table_privilege('authenticated', 'infraestructura.instalaciones_deportivas', 'select')
    or has_table_privilege('anon', 'agentes_privado.instalaciones', 'select'),
  false,
  'la tabla de instalaciones sigue bloqueada y anon no lee la vista privada'
);

select is(
  (select count(*)
   from pg_depend d
   join pg_rewrite rw on rw.oid = d.objid
   join pg_class v on v.oid = rw.ev_class
   join pg_namespace vn on vn.oid = v.relnamespace
   join pg_class t on t.oid = d.refobjid
   join pg_namespace tn on tn.oid = t.relnamespace
   where d.classid = 'pg_rewrite'::regclass
     and d.refclassid = 'pg_class'::regclass
     and vn.nspname = 'agentes'
     and v.relkind = 'v'
     and tn.nspname = 'rrhh'),
  0::bigint,
  'ninguna vista agentes.* lee tablas de rrhh'
);

select is(
  (select count(*)
   from pg_attribute a
   join pg_class c on c.oid = a.attrelid
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'agentes' and c.relkind = 'v' and c.relname <> 'costo_ejecucion'
     and a.attnum > 0 and not a.attisdropped
     and a.attname ~ '(_id$|^id$|responsable|operador|solicitante|encargado|administrador|telefono|correo|email|observaciones|enlace|url|registrado_por|creado_por|actualizado_por|anulad)'),
  0::bigint,
  'ninguna columna de las vistas de dominio expone personas, identificadores, enlaces ni observaciones libres'
);

select is(
  (select count(*)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'agentes' and c.relkind = 'v'
     and obj_description(c.oid, 'pg_class') is null),
  0::bigint,
  'todas las vistas tienen comentario'
);

select is(
  (select count(*)
   from pg_attribute a
   join pg_class c on c.oid = a.attrelid
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'agentes' and c.relkind = 'v' and a.attnum > 0 and not a.attisdropped
     and col_description(c.oid, a.attnum) is null),
  0::bigint,
  'todas las columnas de las vistas tienen comentario'
);

select is(
  (select count(*)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'agentes' and c.relkind = 'r'
     and has_table_privilege('authenticated', c.oid, 'insert')),
  0::bigint,
  'authenticated no puede insertar en ninguna tabla de agentes'
);

select is(
  (select count(*)
   from pg_roles r
   join pg_db_role_setting s on s.setrole = r.oid
   where r.rolname = 'authenticated'
     and exists (select 1 from unnest(s.setconfig) c where c like 'statement_timeout=%')),
  1::bigint,
  'el rol authenticated tiene statement_timeout configurado (lo aplica PostgREST en cada petición)'
);

-- ---------------------------------------------------------------------------
-- La RPC: firma y permisos
-- ---------------------------------------------------------------------------

select is(
  (select prosecdef from pg_proc where oid = 'public.agentes_ejecutar_consulta(text,text)'::regprocedure),
  false,
  'la RPC es SECURITY INVOKER'
);

select is(
  has_function_privilege('anon', 'public.agentes_ejecutar_consulta(text,text)', 'execute'),
  false,
  'anon no ejecuta la RPC'
);

select is(
  has_function_privilege('authenticated', 'public.agentes_ejecutar_consulta(text,text)', 'execute'),
  true,
  'authenticated ejecuta la RPC'
);

select is(
  (select count(*)
   from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
   where p.oid = 'public.agentes_ejecutar_consulta(text,text)'::regprocedure
     and a.grantee = 0),
  0::bigint,
  'PUBLIC no tiene EXECUTE sobre la RPC'
);

-- Filas de bitácora para probar el costo (una real con Sol y una del proveedor falso).
insert into agentes.agent_execution_log
  (trace_id, usuario_id, agente, proveedor, modelo, tokens_entrada, tokens_cache, tokens_salida)
values
  ('6f1a3c52-0b0e-4d7e-9c55-0f6a1d9b7a01', :'admin_id', 'dominio_inventario', 'openai', 'gpt-6.1-sol', 1000, 400, 500),
  ('6f1a3c52-0b0e-4d7e-9c55-0f6a1d9b7a01', :'admin_id', 'comunicacion_entrada', 'fake', 'fake-modelo', 100, 0, 50);

-- Tabla de prueba para comprobar el solo lectura (la crea postgres; la transacción se revierte).
create table public.prueba_escritura_rpc (n int);
grant all on table public.prueba_escritura_rpc to authenticated;
create function pg_temp.sqlstate_de(consulta text) returns text
language plpgsql as $f$
begin
  execute consulta;
  return 'ok';
exception
  when query_canceled then return sqlstate;
  when others then return sqlstate;
end
$f$;
create temp table cifras_admin (bienes bigint, ingresos bigint, eventos bigint);
grant all on table cifras_admin to authenticated;

-- ---------------------------------------------------------------------------
-- Rechazos de la RPC (como usuario autenticado; ninguno llega a ejecutarse)
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'admin_id', 'role', 'authenticated')::text,
  true
);
-- 25 s (la RPC acepta hasta 30 s): estas pruebas no deben depender de la velocidad del runner.
set local statement_timeout = '25s';

select throws_ok(
  $$select public.agentes_ejecutar_consulta('rrhh', 'select 1 from agentes.instalaciones')$$,
  'P0001',
  'DOMINIO_INVALIDO: el dominio debe ser inventario, ingresos o eventos',
  'dominio inválido: rrhh'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('', 'select 1 from agentes.instalaciones')$$,
  'P0001',
  'DOMINIO_INVALIDO: el dominio debe ser inventario, ingresos o eventos',
  'dominio inválido: vacío'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta(null, 'select 1 from agentes.instalaciones')$$,
  'P0001',
  'DOMINIO_INVALIDO: el dominio debe ser inventario, ingresos o eventos',
  'dominio inválido: nulo'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', null)$$,
  'P0001',
  'SQL_RECHAZADO: la consulta está vacía',
  'SQL nulo rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'insert into agentes.instalaciones default values')$$,
  'P0001',
  'SQL_RECHAZADO: solo se permiten consultas SELECT',
  'INSERT rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'UPDATE agentes.inventario_bienes SET valor = 0')$$,
  'P0001',
  'SQL_RECHAZADO: solo se permiten consultas SELECT',
  'UPDATE rechazado (mayúsculas)'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'delete from agentes.inventario_bienes')$$,
  'P0001',
  'SQL_RECHAZADO: solo se permiten consultas SELECT',
  'DELETE rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'drop view agentes.inventario_bienes')$$,
  'P0001',
  'SQL_RECHAZADO: solo se permiten consultas SELECT',
  'DROP rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'truncate inventario.bienes')$$,
  'P0001',
  'SQL_RECHAZADO: solo se permiten consultas SELECT',
  'TRUNCATE rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select 1 from agentes.instalaciones; drop table inventario.bienes')$$,
  'P0001',
  'SQL_RECHAZADO: comentarios, comillas dobles, $, \ y ; no están permitidos',
  'varias sentencias rechazadas'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select 1 from agentes.instalaciones -- ; drop table x')$$,
  'P0001',
  'SQL_RECHAZADO: comentarios, comillas dobles, $, \ y ; no están permitidos',
  'comentario de línea rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select 1 from agentes.instalaciones /* x */')$$,
  'P0001',
  'SQL_RECHAZADO: comentarios, comillas dobles, $, \ y ; no están permitidos',
  'comentario de bloque rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select * from agentes.ingresos_diarios')$$,
  'P0001',
  'SQL_RECHAZADO: la vista agentes.ingresos_diarios no pertenece al dominio inventario',
  'vista de otro dominio rechazada'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select * from agentes.agent_execution_log')$$,
  'P0001',
  'SQL_RECHAZADO: la vista agentes.agent_execution_log no pertenece al dominio inventario',
  'la bitácora no se puede leer por la RPC'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select * from inventario.bienes')$$,
  'P0001',
  'SQL_RECHAZADO: solo se pueden consultar vistas agentes.* del dominio',
  'tabla base rechazada'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select * from rrhh.incidencias')$$,
  'P0001',
  'SQL_RECHAZADO: solo se pueden consultar vistas agentes.* del dominio',
  'rrhh rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select * from auth.users')$$,
  'P0001',
  'SQL_RECHAZADO: solo se pueden consultar vistas agentes.* del dominio',
  'auth.users rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select * from information_schema.tables')$$,
  'P0001',
  'SQL_RECHAZADO: solo se pueden consultar vistas agentes.* del dominio',
  'information_schema rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select * from agentes.instalaciones i, inventario . bienes b')$$,
  'P0001',
  'SQL_RECHAZADO: solo se pueden consultar vistas agentes.* del dominio',
  'esquema con espacios antes del punto rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select * from inventario_bienes')$$,
  'P0001',
  'SQL_RECHAZADO: la consulta debe leer alguna vista agentes.* del dominio',
  'nombre sin esquema rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select pg_sleep(10) from agentes.instalaciones')$$,
  'P0001',
  'SQL_RECHAZADO: la consulta usa funciones o palabras reservadas no permitidas',
  'pg_sleep rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select set_config(''transaction_read_only'', ''off'', true) from agentes.instalaciones')$$,
  'P0001',
  'SQL_RECHAZADO: la consulta usa funciones o palabras reservadas no permitidas',
  'set_config rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select * into temp t from agentes.instalaciones')$$,
  'P0001',
  'SQL_RECHAZADO: la consulta usa funciones o palabras reservadas no permitidas',
  'SELECT INTO rechazado'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select "a" from agentes.instalaciones')$$,
  'P0001',
  'SQL_RECHAZADO: comentarios, comillas dobles, $, \ y ; no están permitidos',
  'identificador entre comillas rechazado'
);

-- Pasa el texto, pero Postgres no admite escrituras dentro de una subconsulta.
select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'with d as (delete from agentes.instalaciones returning *) select * from d')$$,
  '0A000',
  null,
  'un CTE que escribe no se puede ejecutar como subconsulta'
);

-- ---------------------------------------------------------------------------
-- D-025: lista blanca de funciones, permiso `asistente` y evasiones halladas en la revisión
-- ---------------------------------------------------------------------------

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select table_to_xml((''rrhh''||''.colaboradores'')::regclass,true,false,'''')::text as x from agentes.instalaciones limit 1')$$,
  'P0001',
  null,
  'ataque 1: table_to_xml sobre rrhh.colaboradores con concatenación y ::regclass'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select schema_to_xml(''rrhh'',true,false,'''') from agentes.instalaciones limit 1')$$,
  'P0001',
  null,
  'ataque 2: schema_to_xml(''rrhh'')'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select word from agentes.instalaciones, ts_stat((''select to_tsvector(nombres) from rrhh''||chr(46)||''colaboradores'')) limit 3')$$,
  'P0001',
  null,
  'ataque 3: ts_stat con SQL arbitrario'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select table_to_xml((''agentes''||''.agent_execution_log'')::regclass,true,false,'''')::text as x from agentes.instalaciones limit 1')$$,
  'P0001',
  null,
  'ataque 4: table_to_xml sobre la bitácora'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select length(repeat(''a'', 200000000)) from agentes.instalaciones limit 1')$$,
  'P0001',
  null,
  'I1: repeat (DoS de memoria)'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select length(lpad(''a'', 200000000)) from agentes.instalaciones limit 1')$$,
  'P0001',
  null,
  'lpad fuera de la lista'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select replace(instalacion, ''a'', ''aaaa'') from agentes.instalaciones')$$,
  'P0001',
  null,
  'replace fuera de la lista'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select g from agentes.instalaciones, generate_series(1, 10) g')$$,
  'P0001',
  null,
  'generate_series fuera de la lista'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select query_to_xml(''select 1'', true, false, '''') from agentes.instalaciones')$$,
  'P0001',
  null,
  'query_to_xml'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select database_to_xml(true, false, '''') from agentes.instalaciones')$$,
  'P0001',
  null,
  'database_to_xml'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select word from agentes.instalaciones, ts_stat(''select 1'')')$$,
  'P0001',
  null,
  'ts_stat directo'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select instalacion || ''x'' from agentes.instalaciones')$$,
  'P0001',
  null,
  'concatenación ||'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select ''agentes.instalaciones''::regclass from agentes.instalaciones')$$,
  'P0001',
  null,
  '::regclass'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select cast(''pg_class'' as regclass) from agentes.instalaciones')$$,
  'P0001',
  null,
  'cast(... as regclass)'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select to_regclass(''agentes.instalaciones'') from agentes.instalaciones')$$,
  'P0001',
  null,
  'to_regclass'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select chr(46) from agentes.instalaciones')$$,
  'P0001',
  null,
  'chr'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select current_user from agentes.instalaciones')$$,
  'P0001',
  null,
  'current_user'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select upper (instalacion), md5 (instalacion) from agentes.instalaciones')$$,
  'P0001',
  null,
  'función desconocida con espacio antes del paréntesis'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select count(*) as n from agentes.instalaciones where instalación is null')$$,
  'P0001',
  null,
  'caracteres no ASCII fuera de literales'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select table_to_xml((''rrhh''||''.colaboradores'')::regclass,true,false,'''')::text as x from agentes.instalaciones limit 1')$$,
  'P0001',
  'SQL_RECHAZADO: la concatenación || no está permitida',
  'el ataque 1 se rechaza con SQL_RECHAZADO'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select schema_to_xml(''rrhh'',true,false,'''') from agentes.instalaciones limit 1')$$,
  'P0001',
  'SQL_RECHAZADO: la consulta usa conversiones a objetos, XML o funciones no permitidas',
  'el ataque 2 se rechaza por XML'
);

-- Quien no tiene el permiso de página `asistente` no puede usar la RPC directo.
select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'sinasistente_id', 'role', 'authenticated')::text,
  true
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select count(*) as n from agentes.instalaciones')$$,
  'P0001',
  'SIN_PERMISO: la persona no tiene el permiso de página asistente',
  'sinasistente@sgn.test no puede llamar a la RPC (permiso de página)'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select table_to_xml((''rrhh''||''.colaboradores'')::regclass,true,false,'''')::text as x from agentes.instalaciones limit 1')$$,
  'P0001',
  'SIN_PERMISO: la persona no tiene el permiso de página asistente',
  'sinasistente@sgn.test tampoco llega a evaluar el ataque 1'
);

select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'admin_id', 'role', 'authenticated')::text,
  true
);

-- ---------------------------------------------------------------------------
-- Sin sesión y sin timeout (la RPC falla cerrada)
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select 1 from agentes.instalaciones')$$,
  '42501',
  'Se requiere una sesión autenticada',
  'sin sesión (auth.uid() nulo) se rechaza'
);

select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'admin_id', 'role', 'authenticated')::text,
  true
);

set local statement_timeout = 0;
select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select 1 from agentes.instalaciones')$$,
  'P0001',
  'TIMEOUT_NO_CONFIGURADO: statement_timeout debe estar entre 1 ms y 30 s',
  'sin statement_timeout la RPC se niega a ejecutar'
);

set local statement_timeout = '10min';
select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select 1 from agentes.instalaciones')$$,
  'P0001',
  'TIMEOUT_NO_CONFIGURADO: statement_timeout debe estar entre 1 ms y 30 s',
  'un statement_timeout mayor a 30 s también se rechaza'
);

-- ---------------------------------------------------------------------------
-- Timeout real: la consulta lenta se cancela con 57014
-- ---------------------------------------------------------------------------

set local statement_timeout = '300ms';
-- pgTAP no puede capturar 57014 con throws_ok (query_canceled no entra en `when others`),
-- así que se usa un ayudante que devuelve el SQLSTATE.
select is(
  pg_temp.sqlstate_de($$select public.agentes_ejecutar_consulta('ingresos', 'select count(*) from agentes.ingresos_diarios a, agentes.ingresos_diarios b, agentes.ingresos_diarios c, agentes.ingresos_diarios d')$$),
  '57014',
  'una consulta lenta se cancela por statement_timeout (57014)'
);

-- Las consultas legítimas no deben depender de la velocidad del runner: la RLS de ingresos evalúa
-- una función por fila (~0.7 s en local, varios segundos en CI), así que aquí se usa un tope cercano
-- al máximo que acepta la RPC (30 s). El corte por tiempo ya quedó probado arriba con 300 ms.
set local statement_timeout = '25s';

-- ---------------------------------------------------------------------------
-- Consultas válidas: RLS por usuario, límite de filas, forma del retorno
-- (a partir de aquí la transacción queda en solo lectura)
-- ---------------------------------------------------------------------------

-- D-025: el contenido de un literal no dispara los filtros de esquema; las funciones de la lista sirven.
select is(
  public.agentes_ejecutar_consulta('inventario', 'select count(*) as n from agentes.instalaciones where instalacion = ''auth.x''') -> 0 ->> 'n',
  '0',
  'el literal ''auth.x'' se acepta (los literales no se filtran)'
);

select is(
  jsonb_typeof(public.agentes_ejecutar_consulta('inventario', 'select region, round(avg(valor), 2) as promedio, coalesce(max(valor), 0) as maximo, count(*) filter (where valor > 0) as con_valor, extract(year from now()) as anio, cast(sum(valor) as numeric(14, 2)) as total from agentes.inventario_bienes where instalacion in (select instalacion from agentes.instalaciones) group by region order by region')),
  'array',
  'una consulta legítima con funciones de la lista, IN, FILTER y CAST sigue funcionando'
);

select is(
  jsonb_typeof(public.agentes_ejecutar_consulta('inventario', 'select count(*) as n from agentes.inventario_bienes')),
  'array',
  'admin: la RPC devuelve un arreglo jsonb'
);

select is(
  (public.agentes_ejecutar_consulta('inventario', 'select count(*) as n from agentes.inventario_bienes') -> 0 ->> 'n')::bigint,
  (select count(*) from inventario.bienes),
  'admin: la RPC cuenta lo mismo que la tabla base con su RLS'
);

select is(
  (public.agentes_ejecutar_consulta('ingresos', 'select sum(total) as n from agentes.ingresos_diarios') -> 0 ->> 'n')::bigint,
  (select sum(hombres + mujeres) from ingresos.ingresos_diarios),
  'admin: ingresos por la RPC igual a la tabla base'
);

insert into cifras_admin
select
  (public.agentes_ejecutar_consulta('inventario', 'select count(*) as n from agentes.inventario_bienes') -> 0 ->> 'n')::bigint as bienes,
  (public.agentes_ejecutar_consulta('ingresos', 'select count(*) as n from agentes.ingresos_diarios') -> 0 ->> 'n')::bigint as ingresos,
  (public.agentes_ejecutar_consulta('eventos', 'select count(*) as n from agentes.eventos_registros') -> 0 ->> 'n')::bigint as eventos;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'region_id', 'role', 'authenticated')::text,
  true
);

select is(
  (public.agentes_ejecutar_consulta('inventario', 'select count(*) as n from agentes.inventario_bienes') -> 0 ->> 'n')::bigint,
  (select count(*) from inventario.bienes),
  'region: la RPC cuenta lo mismo que la tabla base con su RLS'
);

select ok(
  (public.agentes_ejecutar_consulta('inventario', 'select count(*) as n from agentes.inventario_bienes') -> 0 ->> 'n')::bigint
    < (select bienes from cifras_admin),
  'region ve menos bienes que admin (RLS territorial)'
);

select ok(
  (public.agentes_ejecutar_consulta('ingresos', 'select count(*) as n from agentes.ingresos_diarios') -> 0 ->> 'n')::bigint
    < (select ingresos from cifras_admin),
  'region ve menos ingresos que admin'
);

select ok(
  (public.agentes_ejecutar_consulta('eventos', 'select count(*) as n from agentes.eventos_registros') -> 0 ->> 'n')::bigint
    < (select eventos from cifras_admin),
  'region ve menos eventos que admin'
);

select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'inventario_id', 'role', 'authenticated')::text,
  true
);

select is(
  public.agentes_ejecutar_consulta('ingresos', 'select count(*) as n from agentes.ingresos_diarios'),
  '[{"n": 0}]'::jsonb,
  'inventario@sgn.test no ve ingresos (sin permiso en la RLS)'
);

select ok(
  (public.agentes_ejecutar_consulta('inventario', 'select count(*) as n from agentes.inventario_bienes') -> 0 ->> 'n')::bigint > 0,
  'inventario@sgn.test sí ve bienes'
);

-- Límite de filas: 500 por defecto aunque el SQL pida más.
select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'admin_id', 'role', 'authenticated')::text,
  true
);

select is(
  jsonb_array_length(public.agentes_ejecutar_consulta('ingresos', 'select * from agentes.ingresos_diarios')),
  500,
  'sin LIMIT: la RPC corta en 500 filas'
);

select is(
  jsonb_array_length(public.agentes_ejecutar_consulta('ingresos', 'select * from agentes.ingresos_diarios limit 100000')),
  500,
  'con LIMIT enorme: la RPC corta en 500 filas'
);

select set_config('agentes.max_filas', '3', true);
select is(
  jsonb_array_length(public.agentes_ejecutar_consulta('inventario', 'select instalacion from agentes.instalaciones')),
  3,
  'agentes.max_filas reduce el límite de filas'
);
select set_config('agentes.max_filas', '999999', true);
select is(
  jsonb_array_length(public.agentes_ejecutar_consulta('ingresos', 'select a.fecha from agentes.ingresos_diarios a, agentes.instalaciones b')),
  5000,
  'agentes.max_filas se acota a 5000'
);
select set_config('agentes.max_filas', '', true);

select is(
  public.agentes_ejecutar_consulta('inventario', 'select instalacion from agentes.instalaciones where false'),
  '[]'::jsonb,
  'sin filas devuelve un arreglo vacío, no nulo'
);

-- Costo de la bitácora (F8-A1): (600 * 2.00 + 400 * 0.10 + 500 * 10.00) / 1e6 = 0.00624 USD.
select is(
  (select usd_estimado from agentes.costo_ejecucion
   where trace_id = '6f1a3c52-0b0e-4d7e-9c55-0f6a1d9b7a01' and agente = 'dominio_inventario'),
  0.00624000::numeric(14, 8),
  'admin: costo_ejecucion aplica los precios de gpt-6.1-sol con tokens en caché'
);

select is(
  (select usd_estimado from agentes.costo_ejecucion
   where trace_id = '6f1a3c52-0b0e-4d7e-9c55-0f6a1d9b7a01' and agente = 'comunicacion_entrada'),
  null::numeric(14, 8),
  'admin: una ejecución del proveedor fake no tiene costo estimado'
);

select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'region_id', 'role', 'authenticated')::text,
  true
);

select is(
  (select count(*) from agentes.costo_ejecucion),
  0::bigint,
  'una persona que no es administradora no ve filas de costo'
);

-- ---------------------------------------------------------------------------
-- Solo lectura: tras una llamada la transacción no admite escrituras
-- ---------------------------------------------------------------------------

select is(
  current_setting('transaction_read_only'),
  'on',
  'después de llamar a la RPC la transacción queda en solo lectura'
);

select throws_ok(
  $$insert into public.prueba_escritura_rpc values (1)$$,
  '25006',
  null,
  'en la transacción de la RPC un INSERT falla por solo lectura (25006)'
);

select throws_ok(
  $$select public.agentes_ejecutar_consulta('inventario', 'select * from agentes.instalaciones for update')$$,
  '42501',
  null,
  'SELECT ... FOR UPDATE falla: authenticated no tiene UPDATE sobre las vistas (42501)'
);

select throws_ok(
  $$set transaction read write$$,
  '25001',
  null,
  'no se puede volver a lectura y escritura dentro de la misma transacción'
);

select * from finish();
rollback;

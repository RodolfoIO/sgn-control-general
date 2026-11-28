begin;
set search_path = public, extensions, agentes;

select id as admin_id from auth.users where email = 'admin@sgn.test' \gset
select id as region_id from auth.users where email = 'region@sgn.test' \gset

\set traza '9d0f6a52-1111-4c3e-9a55-0f2b8c7d1e01'
\set cortada '9d0f6a52-1111-4c3e-9a55-0f2b8c7d1e02'

-- Fechas en 2001 para aislar estas filas de las que ya tenga la base local.
insert into agentes.agent_execution_log
  (trace_id, usuario_id, agente, proveedor, inicio, fin, entrada, salida, estado, tokens_entrada, tokens_salida)
values
  (:'traza', :'region_id', 'comunicacion_entrada', 'fake',
   '2001-01-10 10:00:00+00', '2001-01-10 10:00:01+00',
   '{"trace_id":"x","pregunta":"¿Cuántas \"sillas\" hay?","estado":"OK"}', '{"estado":"OK"}', 'OK', 10, 5),
  (:'traza', :'region_id', 'comunicacion_salida', 'fake',
   '2001-01-10 10:00:01+00', '2001-01-10 10:00:03+00',
   '{}', '{"respuesta":"Hay 4."}', 'OK', 20, 7),
  -- Entrada recortada (JSON inválido), como la deja el ejecutor al superar 2000 caracteres.
  (:'cortada', :'region_id', 'comunicacion_entrada', 'ninguno',
   '2001-01-11 10:00:00+00', '2001-01-11 10:00:00+00',
   '{"trace_id":"y","pregunta":"Dime un chiste","historial…', '{}', 'RECHAZADO', null, null);

insert into agentes.agent_feedback (trace_id, usuario_id, util, comentario)
values (:'traza', :'region_id', false, 'No coincide');

select plan(15);

select is(
  has_function_privilege('anon', 'public.agentes_bitacora_detalle(uuid)', 'EXECUTE'),
  false,
  'anon no puede ejecutar el detalle de la bitácora'
);

set local role authenticated;

select set_config('request.jwt.claims',
  json_build_object('sub', :'region_id', 'role', 'authenticated')::text, true);

select throws_ok(
  $$ select public.agentes_bitacora_consultas() $$,
  '42501', null,
  'quien no es administración no lista la bitácora, ni siquiera sus propias consultas'
);
select throws_ok(
  format('select public.agentes_bitacora_detalle(%L::uuid)', :'traza'),
  '42501', null,
  'quien no es administración no ve el detalle'
);

select set_config('request.jwt.claims',
  json_build_object('sub', :'admin_id', 'role', 'authenticated')::text, true);

select public.agentes_bitacora_consultas('2001-01-01', '2001-02-01') as r \gset

select is((:'r'::jsonb #>> '{resumen,total}')::int, 2, 'agrupa por consulta, no por fila');
select is(
  :'r'::jsonb #>> '{consultas,1,pregunta}',
  '¿Cuántas "sillas" hay?',
  'extrae y decodifica la pregunta'
);
select is(
  :'r'::jsonb #>> '{consultas,0,pregunta}',
  'Dime un chiste',
  'extrae la pregunta aunque la entrada esté recortada'
);
select is(:'r'::jsonb #>> '{consultas,1,usuario_correo}', 'region@sgn.test', 'identifica al usuario');
select is((:'r'::jsonb #>> '{consultas,1,duracion_ms}')::int, 3000, 'duración de extremo a extremo');
select is((:'r'::jsonb #>> '{resumen,tokens_entrada}')::int, 30, 'suma los tokens');
select is(:'r'::jsonb #>> '{resumen,usd_estimado}', null, 'las consultas simuladas no suman costo');
select is((:'r'::jsonb #>> '{resumen,no_utiles}')::int, 1, 'cuenta las valoraciones negativas');

select is(
  (public.agentes_bitacora_consultas('2001-01-01', '2001-02-01', 'RECHAZADO') #>> '{resumen,total}')::int,
  1,
  'filtra por estado final'
);
select is(
  (public.agentes_bitacora_consultas('2001-01-01', '2001-02-01', null, 'SILLAS', 'no_util') #>> '{resumen,total}')::int,
  1,
  'filtra por texto sin distinguir mayúsculas y por valoración'
);
select is(
  jsonb_array_length(
    public.agentes_bitacora_consultas('2001-01-01', '2001-02-01', null, null, null, 1, 1) -> 'consultas'
  ),
  1,
  'pagina los resultados'
);
select is(
  jsonb_path_query_array(public.agentes_bitacora_detalle(:'traza'), '$[*].agente'),
  '["comunicacion_entrada", "comunicacion_salida"]'::jsonb,
  'el detalle devuelve los pasos en orden'
);

reset role;
select * from finish();
rollback;

begin;
set search_path = public, extensions, agentes;

select id as admin_id
from auth.users
where email = 'admin@sgn.test'
\gset

select id as region_id
from auth.users
where email = 'region@sgn.test'
\gset

select id as inventory_id
from auth.users
where email = 'inventario@sgn.test'
\gset

select id as without_assistant_id
from auth.users
where email = 'sinasistente@sgn.test'
\gset

\set trace_id '3bb8584d-be63-4d8e-a3a6-9f7aba88b976'

select plan(15);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'without_assistant_id', 'role', 'authenticated')::text,
  true
);

select is(
  (select count(*) from agentes.agent_execution_log),
  0::bigint,
  'un usuario común no ve la bitácora'
);

select throws_ok(
  format(
    'insert into agentes.agent_execution_log '
    '(trace_id, usuario_id, agente, proveedor) '
    'values (%L::uuid, %L::uuid, %L, %L)',
    :'trace_id',
    :'without_assistant_id',
    'prueba_cliente',
    'fake'
  ),
  '42501',
  null,
  'un usuario común no inserta directamente en la bitácora'
);
select is(
  has_function_privilege(
    'authenticated',
    'public.agentes_registrar_ejecucion(uuid,uuid,text,text,text,text,timestamptz,timestamptz,text,text,text,jsonb,integer,integer,integer,integer,text,text)',
    'EXECUTE'
  ),
  false,
  'el cliente tampoco puede invocar directamente la función de registro'
);
reset role;

set local role service_role;
select lives_ok(
  format(
    'select public.agentes_registrar_ejecucion('
    'p_trace_id => %L::uuid, '
    'p_usuario_id => %L::uuid, '
    'p_agente => %L, '
    'p_proveedor => %L, '
    'p_modelo => %L, '
    'p_esfuerzo => %L, '
    'p_inicio => statement_timestamp(), '
    'p_fin => statement_timestamp(), '
    'p_entrada => %L, '
    'p_salida => %L, '
    'p_estado => %L, '
    'p_herramientas => %L::jsonb, '
    'p_tokens_entrada => 12, '
    'p_tokens_cache => 0, '
    'p_tokens_salida => 4, '
    'p_tokens_razonamiento => 0, '
    'p_respuesta_id => %L, '
    'p_error => null)',
    :'trace_id',
    :'admin_id',
    'comunicacion',
    'fake',
    'modelo-falso',
    'none',
    'entrada enmascarada',
    'salida sintética',
    'OK',
    '[]',
    'respuesta-falsa'
  ),
  'el servicio privilegiado registra una ejecución'
);
reset role;

select is(
  (
    select count(*)
    from agentes.agent_execution_log
    where trace_id = :'trace_id'::uuid
  ),
  1::bigint,
  'la función de registro inserta una fila'
);
select is(
  (
    select tokens_entrada
    from agentes.agent_execution_log
    where trace_id = :'trace_id'::uuid
  ),
  12,
  'la función conserva los tokens de la ejecución'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'admin_id', 'role', 'authenticated')::text,
  true
);
select is(
  (
    select count(*)
    from agentes.agent_execution_log
    where trace_id = :'trace_id'::uuid
  ),
  1::bigint,
  'administración puede leer la bitácora'
);
select lives_ok(
  format(
    'select public.agentes_valorar(%L::uuid, true, %L)',
    :'trace_id',
    'respuesta útil'
  ),
  'el autor de la ejecución puede valorarla'
);
reset role;

select is(
  (
    select util
    from agentes.agent_feedback
    where trace_id = :'trace_id'::uuid
      and usuario_id = :'admin_id'::uuid
  ),
  true,
  'la valoración queda guardada'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'without_assistant_id', 'role', 'authenticated')::text,
  true
);
select throws_ok(
  format(
    'select public.agentes_valorar(%L::uuid, false, null)',
    :'trace_id'
  ),
  '42501',
  null,
  'un usuario no valora la ejecución de otra persona'
);
select throws_ok(
  format(
    'insert into agentes.agent_feedback '
    '(trace_id, usuario_id, util, comentario) '
    'values (%L::uuid, %L::uuid, true, %L)',
    :'trace_id',
    :'without_assistant_id',
    'inserción directa'
  ),
  '42501',
  null,
  'la retroalimentación solo se escribe mediante la función'
);

select is(
  exists (
    select 1
    from public.vw_perfil as perfil
    join public.vw_acceso_paginas as acceso
      on acceso.rol = perfil.rol
      and acceso.area = perfil.area
      and acceso.pagina = 'asistente'
    where perfil.user_id = auth.uid()
      and acceso.permiso_ver
  ),
  false,
  'sinasistente no tiene permiso para la página asistente'
);
reset role;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'admin_id', 'role', 'authenticated')::text,
  true
);
select is(
  exists (
    select 1
    from public.vw_perfil as perfil
    join public.vw_acceso_paginas as acceso
      on acceso.rol = perfil.rol
      and acceso.area = perfil.area
      and acceso.pagina = 'asistente'
    where perfil.user_id = auth.uid()
      and acceso.permiso_ver
  ),
  true,
  'admin tiene permiso para la página asistente'
);
reset role;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'region_id', 'role', 'authenticated')::text,
  true
);
select is(
  exists (
    select 1
    from public.vw_perfil as perfil
    join public.vw_acceso_paginas as acceso
      on acceso.rol = perfil.rol
      and acceso.area = perfil.area
      and acceso.pagina = 'asistente'
    where perfil.user_id = auth.uid()
      and acceso.permiso_ver
  ),
  true,
  'region tiene permiso para la página asistente'
);
reset role;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'inventory_id', 'role', 'authenticated')::text,
  true
);
select is(
  exists (
    select 1
    from public.vw_perfil as perfil
    join public.vw_acceso_paginas as acceso
      on acceso.rol = perfil.rol
      and acceso.area = perfil.area
      and acceso.pagina = 'asistente'
    where perfil.user_id = auth.uid()
      and acceso.permiso_ver
  ),
  true,
  'inventario tiene permiso para la página asistente'
);
reset role;

select * from finish();
rollback;

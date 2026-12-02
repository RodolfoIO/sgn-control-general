-- Módulo de personal y plazas: alcance de plazas y reactivación de
-- colaboradores.
--
-- Cubre:
--   * Quien puede gestionar asignaciones (`puede_gestionar_asignaciones_plaza`)
--     ve todas las plazas, igual que la página de plazas, sin importar su
--     instalación o región.
--   * Quien no gestiona asignaciones conserva el alcance por
--     instalación/región.
--   * La asignación cruzada de plazas queda registrada para gestores.
--   * La reactivación exige `colaboradores/eliminar`, valida el estado y el
--     motivo, y no reabre la asignación cerrada por la baja.
--
-- Se ejecuta con `npm run test:db` contra el seed sintético. Todo ocurre en una
-- transacción que termina en rollback.

begin;
set search_path = public, extensions, rrhh;

select id as heroe_id from auth.users where email = 'admin@sgn.test' \gset
select id as region_id from auth.users where email = 'region@sgn.test' \gset
select id as inventario_id from auth.users where email = 'inventario@sgn.test' \gset

-- El seed local no crea estas páginas (solo existen en la base real), así que
-- se crean dentro de la transacción para poder probar los permisos.
insert into public.paginas (nombre) values
  ('colaborador'),
  ('colaboradores'),
  ('plazas')
on conflict (nombre) do nothing;

insert into autorizacion.acceso_paginas (
  rol_id,
  area_id,
  pagina_id,
  permiso_ver,
  permiso_editar,
  permiso_eliminar
)
select rol.id, area.id, pagina.id, true, true, true
from autorizacion.roles as rol
join autorizacion.areas as area on area.area = 'Dirección Regional'
join public.paginas as pagina
  on pagina.nombre in ('colaborador', 'colaboradores', 'plazas')
where rol.rol = 'director regional'
  and not exists (
    select 1
    from autorizacion.acceso_paginas as existente
    where existente.rol_id = rol.id
      and existente.area_id = area.id
      and existente.pagina_id = pagina.id
  );

-- Un rol que solo puede ver colaboradores, sin editar ni eliminar.
insert into autorizacion.acceso_paginas (
  rol_id,
  area_id,
  pagina_id,
  permiso_ver,
  permiso_editar,
  permiso_eliminar
)
select rol.id, area.id, pagina.id, true, false, false
from autorizacion.roles as rol
join autorizacion.areas as area on area.area = 'Inventario'
join public.paginas as pagina on pagina.nombre = 'colaboradores'
where rol.rol = 'tecnico'
  and not exists (
    select 1
    from autorizacion.acceso_paginas as existente
    where existente.rol_id = rol.id
      and existente.area_id = area.id
      and existente.pagina_id = pagina.id
  );

-- Plaza nueva en una instalación fuera de la región del gestor (Gimnasio
-- Sacatepéquez, Región Central) y colaborador sin asignaciones.
insert into rrhh.plazas (id, puesto_id, instalacion_id, es_regional, es_activo)
values (
  '11111111-1111-4111-8111-111111111111',
  '105bccb6-597f-4753-aae2-3278858a7057',
  'a7359dee-29f2-4f6c-b6cf-d106970f6eff',
  false,
  true
);

insert into rrhh.colaboradores (id, nombres, apellidos, es_activo)
values (
  '22222222-2222-4222-8222-222222222222',
  'Colaborador',
  'De Prueba',
  true
);

-- Colaboradores inactivos para validar el motivo y el rechazo por permisos.
update rrhh.colaboradores
set es_activo = false,
    fecha_baja_programada = rrhh.fecha_actual() - 1
where id in (
  '49933eac-6968-40cc-8b54-5fa13d6d57c5',
  '8b6f9586-106a-458f-9647-cba28dedbe63'
);

select plan(26);

-- ---------------------------------------------------------------------------
-- Heroe: permiso total y alcance global
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'heroe_id', 'role', 'authenticated')::text,
  true
);

select ok(
  rrhh.puede_gestionar_asignaciones_plaza(),
  'heroe puede gestionar asignaciones de plaza'
);

select ok(
  rrhh.plaza_en_alcance('48e28fa8-99f3-45b6-935b-d2af194872be'),
  'heroe ve una plaza de otra instalación y región'
);

select is(
  (
    select count(*)
    from rrhh.plazas_disponibles_en_fecha(
      '2d41f947-7c11-4a06-9eae-bedbc12f8977',
      rrhh.fecha_actual()
    )
  ),
  3::bigint,
  'heroe ve las 3 plazas activas de Palacio de los Deportes'
);

-- Baja realista como heroe: cierra la asignación vigente del colaborador.
select lives_ok(
  $$
    select rrhh.registrar_baja_colaborador(
      '803f0287-e622-4216-90f1-965968b9be10',
      rrhh.fecha_actual() - 1,
      'Baja de prueba'
    )
  $$,
  'heroe registra la baja de prueba'
);

select is(
  (
    select es_activo
    from public.vw_colaboradores
    where id = '803f0287-e622-4216-90f1-965968b9be10'
  ),
  false,
  'la baja deja al colaborador inactivo'
);

select is(
  (
    select fecha_fin
    from rrhh.colaborador_plaza
    where colaborador_id = '803f0287-e622-4216-90f1-965968b9be10'
      and plaza_id = 'a5906fb2-2b35-49d2-b674-e5b76c61dad9'
  ),
  rrhh.fecha_actual() - 1,
  'la baja cierra la asignación vigente'
);

-- ---------------------------------------------------------------------------
-- Gestor (director regional con eliminación): mismas plazas que la página
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'region_id', 'role', 'authenticated')::text,
  true
);

select ok(
  rrhh.puede_gestionar_asignaciones_plaza(),
  'director regional con permiso de eliminación puede gestionar asignaciones'
);

select ok(
  rrhh.plaza_en_alcance('db9d0025-fc37-489e-af02-32236b77a6ef'),
  'el gestor ve una plaza de otra región'
);

select is(
  (
    select count(*)
    from rrhh.plazas_disponibles_en_fecha(
      '2d41f947-7c11-4a06-9eae-bedbc12f8977',
      rrhh.fecha_actual()
    )
  ),
  3::bigint,
  'el gestor ve las 3 plazas activas de otra instalación'
);

select lives_ok(
  $$
    select rrhh.asignar_plaza_colaborador(
      '22222222-2222-4222-8222-222222222222',
      '11111111-1111-4111-8111-111111111111',
      'f547413c-6ccf-4f0c-9736-58639666d7e0',
      rrhh.fecha_actual()
    )
  $$,
  'el gestor asigna una plaza fuera de su instalación y región'
);

select is(
  (
    select count(*)
    from rrhh.colaborador_plaza
    where colaborador_id = '22222222-2222-4222-8222-222222222222'
      and plaza_id = '11111111-1111-4111-8111-111111111111'
  ),
  1::bigint,
  'la asignación cruzada del gestor queda registrada'
);

-- ---------------------------------------------------------------------------
-- Reactivación de colaboradores
-- ---------------------------------------------------------------------------

select lives_ok(
  $$
    select rrhh.reactivar_colaborador(
      '803f0287-e622-4216-90f1-965968b9be10',
      'Reactivación de prueba'
    )
  $$,
  'el gestor reactiva a un colaborador dado de baja'
);

select is(
  (
    select es_activo
    from public.vw_colaboradores
    where id = '803f0287-e622-4216-90f1-965968b9be10'
  ),
  true,
  'la reactivación deja al colaborador activo'
);

select is(
  (
    select fecha_baja_programada
    from rrhh.colaboradores
    where id = '803f0287-e622-4216-90f1-965968b9be10'
  ),
  null::date,
  'la reactivación limpia la fecha de baja programada'
);

select ok(
  (
    select motivo_baja
    from rrhh.colaboradores
    where id = '803f0287-e622-4216-90f1-965968b9be10'
  ) like 'Reactivado:%',
  'la reactivación registra el motivo'
);

select is(
  (
    select fecha_fin
    from rrhh.colaborador_plaza
    where colaborador_id = '803f0287-e622-4216-90f1-965968b9be10'
      and plaza_id = 'a5906fb2-2b35-49d2-b674-e5b76c61dad9'
  ),
  rrhh.fecha_actual() - 1,
  'la reactivación no reabre la asignación cerrada por la baja'
);

select throws_ok(
  $$
    select rrhh.reactivar_colaborador(
      '803f0287-e622-4216-90f1-965968b9be10',
      'Otra reactivación'
    )
  $$,
  '22023',
  'El colaborador ya está activo.',
  'no se puede reactivar a un colaborador activo'
);

select throws_ok(
  $$
    select rrhh.reactivar_colaborador(
      '49933eac-6968-40cc-8b54-5fa13d6d57c5',
      '   '
    )
  $$,
  '22023',
  'El motivo de reactivación es obligatorio.',
  'la reactivación exige un motivo'
);

-- ---------------------------------------------------------------------------
-- Rol sin permisos de gestión: conserva el alcance limitado
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', :'inventario_id', 'role', 'authenticated')::text,
  true
);

select is(
  rrhh.puede_gestionar_asignaciones_plaza(),
  false,
  'un rol sin editar/eliminar no puede gestionar asignaciones'
);

select is(
  rrhh.plaza_en_alcance('db9d0025-fc37-489e-af02-32236b77a6ef'),
  false,
  'sin gestión, una plaza de otra instalación queda fuera de alcance'
);

select ok(
  rrhh.plaza_en_alcance('0dd4028d-1a41-4fb0-9a57-0ba5ed670c22'),
  'sin gestión, una plaza de la propia instalación sigue en alcance'
);

select is(
  (
    select count(*)
    from rrhh.plazas_disponibles_en_fecha(
      '2d41f947-7c11-4a06-9eae-bedbc12f8977',
      rrhh.fecha_actual()
    )
  ),
  0::bigint,
  'sin gestión no ve plazas de otra instalación'
);

select is(
  (
    select count(*)
    from rrhh.plazas_disponibles_en_fecha(
      '11958d32-b229-438f-9d14-c6894cff3db6',
      rrhh.fecha_actual()
    )
  ),
  3::bigint,
  'sin gestión ve las 3 plazas de su propia instalación'
);

select throws_ok(
  $$
    select rrhh.asignar_plaza_colaborador(
      '22222222-2222-4222-8222-222222222222',
      '11111111-1111-4111-8111-111111111111',
      'f547413c-6ccf-4f0c-9736-58639666d7e0',
      rrhh.fecha_actual()
    )
  $$,
  '42501',
  'No tiene permiso para asignar o cambiar plazas.',
  'un rol sin gestión no puede asignar plazas'
);

select throws_ok(
  $$
    select rrhh.reactivar_colaborador(
      '8b6f9586-106a-458f-9647-cba28dedbe63',
      'Intento sin permiso'
    )
  $$,
  '42501',
  'No tiene permiso para reactivar colaboradores.',
  'un rol sin permiso de eliminación no puede reactivar'
);

select is(
  has_function_privilege(
    'anon',
    'rrhh.reactivar_colaborador(uuid, text)',
    'execute'
  ),
  false,
  'anon no puede ejecutar la reactivación'
);

reset role;
select * from finish();
rollback;

-- Convierte colaborador_plaza en un historial temporal con intervalos de fechas
-- inclusivos. Las asignaciones canceladas se conservan como auditoria, pero no
-- participan en la ocupacion vigente ni en las validaciones de solapamiento.

begin;

set local search_path = public, extensions, rrhh, infraestructura, autorizacion;

create extension if not exists btree_gist with schema extensions;

alter table rrhh.colaborador_plaza
  add column if not exists asignado_por uuid,
  add column if not exists finalizado_por uuid,
  add column if not exists finalizado_en timestamptz,
  add column if not exists cancelada_por uuid,
  add column if not exists cancelada_en timestamptz,
  add column if not exists motivo_cancelacion text,
  add column if not exists reemplazo_asignacion jsonb,
  add column if not exists corregido_en timestamptz,
  add column if not exists motivo_correccion text;

alter table rrhh.colaboradores
  add column if not exists fecha_baja_programada date,
  add column if not exists baja_registrada_por uuid,
  add column if not exists baja_registrada_en timestamptz,
  add column if not exists motivo_baja text,
  add column if not exists baja_asignacion_id uuid,
  add column if not exists baja_fecha_fin_anterior date,
  add column if not exists baja_finalizado_por_anterior uuid,
  add column if not exists baja_finalizado_en_anterior timestamptz,
  add column if not exists baja_motivo_retiro_anterior text,
  add column if not exists baja_asignaciones_canceladas uuid[];

comment on column rrhh.colaborador_plaza.fecha_inicio is
  'Primer dia inclusive de la asignacion.';
comment on column rrhh.colaborador_plaza.fecha_fin is
  'Ultimo dia inclusive de la asignacion; null indica continuidad abierta.';
comment on column rrhh.colaboradores.fecha_baja_programada is
  'Ultimo dia activo del colaborador.';

-- Cualquier solapamiento existente detiene la migracion para revision manual.
do $preflight$
declare
  v_conflicts text;
  v_invalid_ranges text;
begin
  select string_agg(
    format('colaborador_plaza:%s', assignment.id),
    ', ' order by assignment.id
  )
  into v_invalid_ranges
  from rrhh.colaborador_plaza as assignment
  where assignment.fecha_fin is not null
    and assignment.fecha_fin < assignment.fecha_inicio;

  if v_invalid_ranges is not null then
    raise exception
      'Existen asignaciones con fecha_fin anterior a fecha_inicio: %',
      v_invalid_ranges;
  end if;

  select string_agg(
    format(
      'colaborador %s: %s y %s',
      overlap.colaborador_id,
      overlap.left_id,
      overlap.right_id
    ),
    '; ' order by overlap.colaborador_id, overlap.left_id
  )
  into v_conflicts
  from (
    select
      left_assignment.colaborador_id,
      left_assignment.id as left_id,
      right_assignment.id as right_id
    from rrhh.colaborador_plaza as left_assignment
    join rrhh.colaborador_plaza as right_assignment
      on right_assignment.colaborador_id = left_assignment.colaborador_id
     and right_assignment.id > left_assignment.id
     and right_assignment.cancelada_en is null
     and left_assignment.cancelada_en is null
     and daterange(
       left_assignment.fecha_inicio,
       left_assignment.fecha_fin,
       '[]'
     ) && daterange(
       right_assignment.fecha_inicio,
       right_assignment.fecha_fin,
       '[]'
     )
  ) as overlap;

  if v_conflicts is not null then
    raise exception
      'Existen asignaciones solapadas por colaborador. Resuelva antes de aplicar la migracion: %',
      v_conflicts;
  end if;

  select string_agg(
    format(
      'plaza %s: %s y %s',
      overlap.plaza_id,
      overlap.left_id,
      overlap.right_id
    ),
    '; ' order by overlap.plaza_id, overlap.left_id
  )
  into v_conflicts
  from (
    select
      left_assignment.plaza_id,
      left_assignment.id as left_id,
      right_assignment.id as right_id
    from rrhh.colaborador_plaza as left_assignment
    join rrhh.colaborador_plaza as right_assignment
      on right_assignment.plaza_id = left_assignment.plaza_id
     and right_assignment.id > left_assignment.id
     and right_assignment.cancelada_en is null
     and left_assignment.cancelada_en is null
     and daterange(
       left_assignment.fecha_inicio,
       left_assignment.fecha_fin,
       '[]'
     ) && daterange(
       right_assignment.fecha_inicio,
       right_assignment.fecha_fin,
       '[]'
     )
  ) as overlap;

  if v_conflicts is not null then
    raise exception
      'Existen asignaciones solapadas por plaza. Resuelva antes de aplicar la migracion: %',
      v_conflicts;
  end if;
end;
$preflight$;

do $constraints$
declare
  v_constraint_name text;
begin
  for v_constraint_name in
    select constraint_name
    from information_schema.table_constraints
    where table_schema = 'rrhh'
      and table_name = 'colaborador_plaza'
      and constraint_type = 'UNIQUE'
      and constraint_name in (
        'colaborador_plaza_plaza_id_colaborador_id_key',
        'colaborador_plaza_plaza_id_colaborador_id_unique'
      )
  loop
    execute format(
      'alter table rrhh.colaborador_plaza drop constraint %I',
      v_constraint_name
    );
  end loop;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'rrhh.colaborador_plaza'::regclass
      and conname = 'colaborador_plaza_fechas_validas'
  ) then
    alter table rrhh.colaborador_plaza
      add constraint colaborador_plaza_fechas_validas
      check (fecha_fin is null or fecha_fin >= fecha_inicio);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'rrhh.colaborador_plaza'::regclass
      and conname = 'colaborador_plaza_sin_solape_colaborador'
  ) then
    alter table rrhh.colaborador_plaza
      add constraint colaborador_plaza_sin_solape_colaborador
      exclude using gist (
        colaborador_id with =,
        daterange(fecha_inicio, fecha_fin, '[]') with &&
      )
      where (cancelada_en is null);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'rrhh.colaborador_plaza'::regclass
      and conname = 'colaborador_plaza_sin_solape_plaza'
  ) then
    alter table rrhh.colaborador_plaza
      add constraint colaborador_plaza_sin_solape_plaza
      exclude using gist (
        plaza_id with =,
        daterange(fecha_inicio, fecha_fin, '[]') with &&
      )
      where (cancelada_en is null);
  end if;
end;
$constraints$;

create index if not exists colaborador_plaza_colaborador_fechas_idx
  on rrhh.colaborador_plaza (colaborador_id, fecha_inicio, fecha_fin);

create index if not exists colaborador_plaza_plaza_fechas_idx
  on rrhh.colaborador_plaza (plaza_id, fecha_inicio, fecha_fin);

create or replace function rrhh.nombre_usuario(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $function$
  select nullif(
    btrim(concat_ws(' ', colaborador.nombres, colaborador.apellidos)),
    ''
  )
  from public.vw_perfil as perfil
  left join rrhh.colaboradores as colaborador
    on colaborador.id = perfil.colaborador_id
  where perfil.user_id = p_user_id
  limit 1;
$function$;

create or replace function rrhh.fecha_actual()
returns date
language sql
stable
security definer
set search_path = ''
as $function$
  select timezone('America/Guatemala', now())::date;
$function$;

create or replace function rrhh.plaza_en_alcance(p_plaza_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  with actor as (
    select
      lower(coalesce(perfil.rol, '')) as rol,
      perfil.instalacion::text as instalacion_id,
      lower(coalesce(perfil.instalacion, '')) as instalacion_nombre,
      lower(coalesce(perfil.region, '')) as region,
      coalesce(perfil.es_regional, false) as es_regional
    from public.vw_perfil as perfil
    where perfil.user_id = (select auth.uid())
    limit 1
  ),
  destino as (
    select
      plaza.id,
      plaza.es_activo,
      plaza.es_regional,
      instalacion.id as instalacion_id,
      lower(coalesce(instalacion.nombre, '')) as instalacion_nombre,
      lower(coalesce(region.nombre, '')) as region
    from rrhh.plazas as plaza
    join infraestructura.instalaciones_deportivas as instalacion
      on instalacion.id = plaza.instalacion_id
    left join infraestructura.regiones as region
      on region.id = instalacion.region_id
    where plaza.id = p_plaza_id
  )
  select coalesce(exists (
    select 1
    from actor
    cross join destino
    where (
        actor.rol = 'heroe'
        or actor.rol like '%coordinador%'
        or actor.instalacion_nombre = 'palacio de los deportes'
        or actor.instalacion_id = destino.instalacion_id::text
        or actor.instalacion_nombre = destino.instalacion_nombre
        or (
          (actor.es_regional or actor.rol like '%director regional%')
          and actor.region <> ''
          and actor.region = destino.region
        )
      )
      and (
        not destino.es_regional
        or actor.rol = 'heroe'
        or actor.rol like '%director%'
        or actor.instalacion_nombre = 'palacio de los deportes'
      )
  ), false);
$function$;

create or replace function rrhh.puede_gestionar_asignaciones_plaza()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce(
    rrhh.tiene_permiso_personal('colaboradores', 'editar')
    or rrhh.tiene_permiso_personal('colaboradores', 'eliminar')
    or rrhh.tiene_permiso_personal('plazas', 'editar')
    or rrhh.tiene_permiso_personal('plazas', 'eliminar'),
    false
  );
$function$;

-- Las asignaciones programadas no deben conceder alcance antes de su inicio.
create or replace function inventario.usuario_tiene_acceso_global()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce(exists (
    select 1
    from autorizacion.perfil as perfil
    join autorizacion.roles as rol on rol.id = perfil.rol_id
    left join rrhh.colaborador_plaza as asignacion
      on asignacion.colaborador_id = perfil.colaborador_id
     and asignacion.cancelada_en is null
     and asignacion.fecha_inicio <= rrhh.fecha_actual()
     and (
       asignacion.fecha_fin is null
       or asignacion.fecha_fin >= rrhh.fecha_actual()
     )
    left join rrhh.plazas as plaza
      on plaza.id = asignacion.plaza_id and plaza.es_activo
    left join infraestructura.instalaciones_deportivas as instalacion
      on instalacion.id = plaza.instalacion_id
    where perfil.user_id = (select auth.uid())
      and (
        lower(btrim(rol.rol)) = 'heroe'
        or lower(btrim(coalesce(instalacion.nombre, ''))) = 'palacio de los deportes'
      )
  ), false);
$function$;

create or replace function inventario.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_instalacion_id is not null and (
    exists (
      select 1
      from infraestructura.instalaciones_deportivas as objetivo
      where objetivo.id = p_instalacion_id
        and lower(btrim(coalesce(objetivo.nombre, ''))) = 'palacio de los deportes'
    )
    or inventario.usuario_tiene_acceso_global()
    or exists (
      select 1
      from autorizacion.perfil as perfil
      join lateral (
        select plaza.instalacion_id, plaza.es_regional, instalacion.region_id
        from rrhh.colaborador_plaza as asignacion
        join rrhh.plazas as plaza on plaza.id = asignacion.plaza_id
        join infraestructura.instalaciones_deportivas as instalacion
          on instalacion.id = plaza.instalacion_id
        where asignacion.colaborador_id = perfil.colaborador_id
          and asignacion.cancelada_en is null
          and asignacion.fecha_inicio <= rrhh.fecha_actual()
          and (
            asignacion.fecha_fin is null
            or asignacion.fecha_fin >= rrhh.fecha_actual()
          )
          and plaza.es_activo
        order by asignacion.fecha_inicio desc, asignacion.id desc
        limit 1
      ) as asignacion_actual on true
      left join infraestructura.instalaciones_deportivas as objetivo
        on objetivo.id = p_instalacion_id
      where perfil.user_id = (select auth.uid())
        and (
          asignacion_actual.instalacion_id = p_instalacion_id
          or (
            asignacion_actual.es_regional
            and asignacion_actual.region_id is not null
            and asignacion_actual.region_id = objetivo.region_id
          )
        )
    )
  );
$function$;

create or replace function control_ingresos.instalacion_en_alcance(
  p_instalacion_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_instalacion_id is not null
    and exists (
      select 1
      from infraestructura.instalaciones_deportivas as destino
      where destino.id = p_instalacion_id and destino.es_activo
    )
    and (
      exists (
        select 1
        from autorizacion.perfil as perfil
        join autorizacion.roles as rol on rol.id = perfil.rol_id
        where perfil.user_id = (select auth.uid())
          and lower(btrim(rol.rol)) = 'heroe'
      )
      or exists (
        select 1
        from autorizacion.perfil as perfil
        join autorizacion.roles as rol on rol.id = perfil.rol_id
        join rrhh.colaborador_plaza as asignacion
          on asignacion.colaborador_id = perfil.colaborador_id
         and asignacion.cancelada_en is null
         and asignacion.fecha_inicio <= rrhh.fecha_actual()
         and (
           asignacion.fecha_fin is null
           or asignacion.fecha_fin >= rrhh.fecha_actual()
         )
        join rrhh.plazas as plaza
          on plaza.id = asignacion.plaza_id and plaza.es_activo
        join infraestructura.instalaciones_deportivas as origen
          on origen.id = plaza.instalacion_id and origen.es_activo
        join infraestructura.instalaciones_deportivas as destino
          on destino.id = p_instalacion_id and destino.es_activo
        where perfil.user_id = (select auth.uid())
          and (
            plaza.instalacion_id = p_instalacion_id
            or (
              plaza.es_regional
              and origen.region_id is not null
              and origen.region_id = destino.region_id
            )
          )
      )
    );
$function$;

create or replace function eventos_privado.instalacion_en_alcance(
  p_instalacion_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_instalacion_id is not null
    and exists (
      select 1
      from infraestructura.instalaciones_deportivas as destino
      where destino.id = p_instalacion_id and destino.es_activo
    )
    and (
      exists (
        select 1
        from autorizacion.perfil as perfil
        join autorizacion.roles as rol on rol.id = perfil.rol_id
        where perfil.user_id = (select auth.uid())
          and lower(btrim(rol.rol)) = 'heroe'
      )
      or exists (
        select 1
        from autorizacion.perfil as perfil
        join rrhh.colaborador_plaza as asignacion
          on asignacion.colaborador_id = perfil.colaborador_id
         and asignacion.cancelada_en is null
         and asignacion.fecha_inicio <= rrhh.fecha_actual()
         and (
           asignacion.fecha_fin is null
           or asignacion.fecha_fin >= rrhh.fecha_actual()
         )
        join rrhh.plazas as plaza
          on plaza.id = asignacion.plaza_id and plaza.es_activo
        join infraestructura.instalaciones_deportivas as origen
          on origen.id = plaza.instalacion_id and origen.es_activo
        join infraestructura.instalaciones_deportivas as destino
          on destino.id = p_instalacion_id and destino.es_activo
        where perfil.user_id = (select auth.uid())
          and (
            plaza.instalacion_id = p_instalacion_id
            or (
              plaza.es_regional
              and origen.region_id is not null
              and origen.region_id = destino.region_id
            )
          )
      )
    );
$function$;

create or replace function infraestructura_privado.instalacion_en_alcance_areas(
  p_instalacion_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_instalacion_id is not null and coalesce(exists (
    select 1
    from autorizacion.perfil as perfil
    join autorizacion.roles as rol on rol.id = perfil.rol_id
    join infraestructura.instalaciones_deportivas as objetivo
      on objetivo.id = p_instalacion_id
    where perfil.user_id = (select auth.uid())
      and (
        lower(btrim(rol.rol)) = 'heroe'
        or exists (
          select 1
          from rrhh.colaborador_plaza as asignacion
          join rrhh.plazas as plaza
            on plaza.id = asignacion.plaza_id and plaza.es_activo
          join infraestructura.instalaciones_deportivas as instalacion_asignada
            on instalacion_asignada.id = plaza.instalacion_id
          where asignacion.colaborador_id = perfil.colaborador_id
            and asignacion.cancelada_en is null
            and asignacion.fecha_inicio <= rrhh.fecha_actual()
            and (
              asignacion.fecha_fin is null
              or asignacion.fecha_fin >= rrhh.fecha_actual()
            )
            and (
              translate(
                lower(btrim(coalesce(instalacion_asignada.nombre, ''))),
                'áéíóúüñ',
                'aeiouun'
              ) = 'palacio de los deportes'
              or instalacion_asignada.id = p_instalacion_id
              or (
                (
                  coalesce(plaza.es_regional, false)
                  or position(
                    'director regional' in translate(
                      lower(btrim(coalesce(rol.rol, ''))),
                      'áéíóúüñ',
                      'aeiouun'
                    )
                  ) > 0
                )
                and instalacion_asignada.region_id is not null
                and instalacion_asignada.region_id = objetivo.region_id
              )
            )
        )
      )
  ), false);
$function$;

create or replace function rrhh.colaborador_en_alcance(
  p_colaborador_id uuid
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $function$
  with actor as (
    select
      perfil.colaborador_id,
      lower(coalesce(perfil.rol, '')) as rol,
      perfil.instalacion as instalacion_id,
      lower(coalesce(perfil.region, '')) as region,
      coalesce(perfil.es_regional, false) as es_regional,
      lower(coalesce(instalacion.nombre, '')) as instalacion
    from public.vw_perfil as perfil
    left join infraestructura.instalaciones_deportivas as instalacion
      on instalacion.id::text = perfil.instalacion
    where perfil.user_id = (select auth.uid())
    limit 1
  ),
  destino as (
    select
      plaza.instalacion_id::text as instalacion_id,
      lower(coalesce(region.nombre, '')) as region,
      coalesce(plaza.es_regional, false) as es_regional
    from rrhh.colaboradores as colaborador
    left join lateral (
      select asignacion.plaza_id
      from rrhh.colaborador_plaza as asignacion
      join rrhh.plazas as plaza_activa
        on plaza_activa.id = asignacion.plaza_id
       and plaza_activa.es_activo = true
      where asignacion.colaborador_id = colaborador.id
        and asignacion.cancelada_en is null
        and asignacion.fecha_inicio <= rrhh.fecha_actual()
        and (
          asignacion.fecha_fin is null
          or asignacion.fecha_fin >= rrhh.fecha_actual()
        )
      order by asignacion.fecha_inicio desc, asignacion.created_at desc
      limit 1
    ) as asignacion_actual on true
    left join rrhh.plazas as plaza on plaza.id = asignacion_actual.plaza_id
    left join infraestructura.instalaciones_deportivas as instalacion
      on instalacion.id = plaza.instalacion_id
    left join infraestructura.regiones as region
      on region.id = instalacion.region_id
    where colaborador.id = p_colaborador_id
  )
  select coalesce(exists (
    select 1
    from actor
    cross join destino
    where actor.colaborador_id = p_colaborador_id
      or (
        destino.instalacion_id is not null
        and (
          actor.rol = 'heroe'
          or actor.rol like '%coordinador%'
          or actor.instalacion = 'palacio de los deportes'
          or actor.instalacion_id = destino.instalacion_id
          or (
            (actor.es_regional or actor.rol like '%director regional%')
            and actor.region <> ''
            and actor.region = destino.region
          )
        )
        and (
          not destino.es_regional
          or actor.rol = 'heroe'
          or actor.rol like '%director%'
          or actor.instalacion = 'palacio de los deportes'
        )
      )
  ), false);
$function$;

create or replace function rrhh.asignar_plaza_colaborador(
  p_colaborador_id uuid,
  p_plaza_id uuid,
  p_renglon_id uuid,
  p_fecha_inicio date
)
returns rrhh.colaborador_plaza
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_colaborador rrhh.colaboradores%rowtype;
  v_actual rrhh.colaborador_plaza%rowtype;
  v_siguiente rrhh.colaborador_plaza%rowtype;
  v_nueva rrhh.colaborador_plaza%rowtype;
  v_fecha_fin date;
  v_reemplazo jsonb;
begin
  if v_actor is null then
    raise exception using
      errcode = '42501',
      message = 'Se requiere una sesión autenticada.';
  end if;

  if not rrhh.puede_gestionar_asignaciones_plaza() then
    raise exception using
      errcode = '42501',
      message = 'No tiene permiso para asignar o cambiar plazas.';
  end if;

  if p_fecha_inicio is null or p_renglon_id is null then
    raise exception using
      errcode = '22023',
      message = 'La fecha de inicio y el renglón son obligatorios.';
  end if;

  select *
  into v_colaborador
  from rrhh.colaboradores
  where id = p_colaborador_id
  for update;

  if not found or coalesce(v_colaborador.es_activo, false) = false then
    raise exception using
      errcode = 'P0002',
      message = 'El colaborador no existe o está inactivo.';
  end if;

  if v_colaborador.fecha_baja_programada is not null
    and p_fecha_inicio > v_colaborador.fecha_baja_programada then
    raise exception using
      errcode = '22023',
      message = 'La asignación no puede iniciar después de la baja programada.';
  end if;

  perform 1
  from rrhh.plazas as plaza
  join infraestructura.instalaciones_deportivas as instalacion
    on instalacion.id = plaza.instalacion_id
  where plaza.id = p_plaza_id
    and plaza.es_activo = true
    and instalacion.es_activo = true
  for update of plaza;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'La plaza o su instalación no están activas.';
  end if;

  if not rrhh.plaza_en_alcance(p_plaza_id) then
    raise exception using
      errcode = '42501',
      message = 'La plaza de destino está fuera de su alcance.';
  end if;

  if not exists (
    select 1 from rrhh.renglones where id = p_renglon_id
  ) then
    raise exception using
      errcode = 'P0002',
      message = 'El renglón seleccionado no existe.';
  end if;

  select asignacion.*
  into v_actual
  from rrhh.colaborador_plaza as asignacion
  where asignacion.colaborador_id = p_colaborador_id
    and asignacion.cancelada_en is null
    and asignacion.fecha_inicio <= p_fecha_inicio
    and (
      asignacion.fecha_fin is null
      or asignacion.fecha_fin >= p_fecha_inicio
    )
  order by asignacion.fecha_inicio desc
  limit 1
  for update;

  if found then
    if v_actual.plaza_id = p_plaza_id then
      raise exception using
        errcode = '22023',
        message = 'El colaborador ya tiene esa plaza en la fecha seleccionada.';
    end if;

    if v_actual.fecha_inicio >= p_fecha_inicio then
      raise exception using
        errcode = '23P01',
        message = 'La corrección coincide con el inicio de otra asignación. Ajuste la fecha efectiva.';
    end if;

    if not rrhh.plaza_en_alcance(v_actual.plaza_id) then
      raise exception using
        errcode = '42501',
        message = 'La plaza actual del colaborador está fuera de su alcance.';
    end if;

    v_reemplazo := jsonb_build_object(
      'id', v_actual.id,
      'fecha_fin', v_actual.fecha_fin,
      'finalizado_por', v_actual.finalizado_por,
      'finalizado_en', v_actual.finalizado_en,
      'motivo_retiro', v_actual.motivo_retiro
    );

    update rrhh.colaborador_plaza
    set fecha_fin = p_fecha_inicio - 1,
        motivo_retiro = 'cambio_plaza',
        finalizado_por = v_actor,
        finalizado_en = now()
    where id = v_actual.id;
  end if;

  select asignacion.*
  into v_siguiente
  from rrhh.colaborador_plaza as asignacion
  where asignacion.colaborador_id = p_colaborador_id
    and asignacion.cancelada_en is null
    and asignacion.fecha_inicio > p_fecha_inicio
  order by asignacion.fecha_inicio asc
  limit 1
  for update;

  if found then
    v_fecha_fin := v_siguiente.fecha_inicio - 1;
  end if;

  insert into rrhh.colaborador_plaza (
    plaza_id,
    colaborador_id,
    fecha_inicio,
    fecha_fin,
    renglon_id,
    asignado_por,
    reemplazo_asignacion
  )
  values (
    p_plaza_id,
    p_colaborador_id,
    p_fecha_inicio,
    v_fecha_fin,
    p_renglon_id,
    v_actor,
    v_reemplazo
  )
  returning * into v_nueva;

  return v_nueva;
exception
  when exclusion_violation then
    raise exception using
      errcode = '23P01',
      message = 'La plaza o el colaborador ya tienen otra asignación en ese rango de fechas.';
end;
$function$;

create or replace function rrhh.finalizar_plaza_colaborador(
  p_colaborador_plaza_id uuid,
  p_fecha_fin date,
  p_motivo text
)
returns rrhh.colaborador_plaza
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_asignacion rrhh.colaborador_plaza%rowtype;
  v_actualizada rrhh.colaborador_plaza%rowtype;
begin
  if v_actor is null then
    raise exception using
      errcode = '42501',
      message = 'Se requiere una sesión autenticada.';
  end if;

  if not rrhh.puede_gestionar_asignaciones_plaza() then
    raise exception using
      errcode = '42501',
      message = 'No tiene permiso para finalizar plazas.';
  end if;

  if p_fecha_fin is null or nullif(btrim(p_motivo), '') is null then
    raise exception using
      errcode = '22023',
      message = 'La fecha y el motivo de finalización son obligatorios.';
  end if;

  select *
  into v_asignacion
  from rrhh.colaborador_plaza
  where id = p_colaborador_plaza_id
  for update;

  if not found or v_asignacion.cancelada_en is not null then
    raise exception using
      errcode = 'P0002',
      message = 'La asignación no existe o está anulada.';
  end if;

  if not rrhh.plaza_en_alcance(v_asignacion.plaza_id) then
    raise exception using
      errcode = '42501',
      message = 'La asignación está fuera de su alcance.';
  end if;

  if p_fecha_fin < v_asignacion.fecha_inicio then
    raise exception using
      errcode = '22023',
      message = 'La fecha de finalización no puede ser anterior al inicio.';
  end if;

  if exists (
    select 1
    from rrhh.colaborador_plaza as siguiente
    where siguiente.colaborador_id = v_asignacion.colaborador_id
      and siguiente.id <> v_asignacion.id
      and siguiente.cancelada_en is null
      and siguiente.fecha_inicio <= p_fecha_fin
  ) then
    raise exception using
      errcode = '23P01',
      message = 'La fecha alcanza otra asignación posterior. Cancele o reprograme primero ese tramo.';
  end if;

  update rrhh.colaborador_plaza
  set fecha_fin = p_fecha_fin,
      motivo_retiro = btrim(p_motivo),
      finalizado_por = v_actor,
      finalizado_en = now()
  where id = p_colaborador_plaza_id
  returning * into v_actualizada;

  return v_actualizada;
end;
$function$;

create or replace function rrhh.cancelar_plaza_programada(
  p_colaborador_plaza_id uuid,
  p_motivo text
)
returns rrhh.colaborador_plaza
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_asignacion rrhh.colaborador_plaza%rowtype;
  v_actualizada rrhh.colaborador_plaza%rowtype;
  v_siguiente rrhh.colaborador_plaza%rowtype;
begin
  if v_actor is null then
    raise exception using
      errcode = '42501',
      message = 'Se requiere una sesión autenticada.';
  end if;

  if not rrhh.puede_gestionar_asignaciones_plaza() then
    raise exception using
      errcode = '42501',
      message = 'No tiene permiso para cancelar programaciones de plaza.';
  end if;

  select *
  into v_asignacion
  from rrhh.colaborador_plaza
  where id = p_colaborador_plaza_id
  for update;

  if not found or v_asignacion.cancelada_en is not null then
    raise exception using
      errcode = 'P0002',
      message = 'La asignación no existe o ya está anulada.';
  end if;

  if v_asignacion.fecha_inicio <= rrhh.fecha_actual() then
    raise exception using
      errcode = '22023',
      message = 'Solo se pueden cancelar asignaciones que todavía no han iniciado.';
  end if;

  if not rrhh.plaza_en_alcance(v_asignacion.plaza_id) then
    raise exception using
      errcode = '42501',
      message = 'La asignación está fuera de su alcance.';
  end if;

  update rrhh.colaborador_plaza
  set cancelada_por = v_actor,
      cancelada_en = now(),
      motivo_cancelacion = coalesce(nullif(btrim(p_motivo), ''), 'Programación cancelada')
  where id = p_colaborador_plaza_id
  returning * into v_actualizada;

  if v_asignacion.reemplazo_asignacion is not null
    and v_asignacion.reemplazo_asignacion ? 'id' then
    select asignacion.*
    into v_siguiente
    from rrhh.colaborador_plaza as asignacion
    where asignacion.colaborador_id = v_asignacion.colaborador_id
      and asignacion.id <> v_asignacion.id
      and asignacion.cancelada_en is null
      and asignacion.fecha_inicio > v_asignacion.fecha_inicio
    order by asignacion.fecha_inicio asc
    limit 1
    for update;

    if found then
      update rrhh.colaborador_plaza
      set fecha_fin = least(
            coalesce(
              nullif(
                v_asignacion.reemplazo_asignacion ->> 'fecha_fin',
                ''
              )::date,
              v_siguiente.fecha_inicio - 1
            ),
            v_siguiente.fecha_inicio - 1
          ),
          motivo_retiro = 'cambio_plaza',
          finalizado_por = v_actor,
          finalizado_en = now()
      where id = (v_asignacion.reemplazo_asignacion ->> 'id')::uuid;
    else
      update rrhh.colaborador_plaza
      set fecha_fin = nullif(
            v_asignacion.reemplazo_asignacion ->> 'fecha_fin',
            ''
          )::date,
          finalizado_por = nullif(
            v_asignacion.reemplazo_asignacion ->> 'finalizado_por',
            ''
          )::uuid,
          finalizado_en = nullif(
            v_asignacion.reemplazo_asignacion ->> 'finalizado_en',
            ''
          )::timestamptz,
          motivo_retiro = nullif(
            v_asignacion.reemplazo_asignacion ->> 'motivo_retiro',
            ''
          )
      where id = (v_asignacion.reemplazo_asignacion ->> 'id')::uuid
        and fecha_fin = v_asignacion.fecha_inicio - 1
        and motivo_retiro = 'cambio_plaza';
    end if;
  end if;

  return v_actualizada;
end;
$function$;

create or replace function rrhh.registrar_baja_colaborador(
  p_colaborador_id uuid,
  p_fecha_baja date,
  p_motivo text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_colaborador rrhh.colaboradores%rowtype;
  v_asignacion rrhh.colaborador_plaza%rowtype;
  v_asignaciones_canceladas uuid[] := array[]::uuid[];
  v_actualizar_asignacion boolean := false;
begin
  if v_actor is null then
    raise exception using
      errcode = '42501',
      message = 'Se requiere una sesión autenticada.';
  end if;

  if not rrhh.tiene_permiso_personal('colaboradores', 'eliminar') then
    raise exception using
      errcode = '42501',
      message = 'No tiene permiso para dar de baja colaboradores.';
  end if;

  if p_fecha_baja is null or nullif(btrim(p_motivo), '') is null then
    raise exception using
      errcode = '22023',
      message = 'La fecha y el motivo de baja son obligatorios.';
  end if;

  select *
  into v_colaborador
  from rrhh.colaboradores
  where id = p_colaborador_id
  for update;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'El colaborador no existe.';
  end if;

  if v_colaborador.fecha_baja_programada is not null
    and v_colaborador.fecha_baja_programada >= rrhh.fecha_actual() then
    raise exception using
      errcode = '22023',
      message = 'El colaborador ya tiene una baja programada. Cancélela antes de registrar otra.';
  end if;

  select asignacion.*
  into v_asignacion
  from rrhh.colaborador_plaza as asignacion
  where asignacion.colaborador_id = p_colaborador_id
    and asignacion.cancelada_en is null
    and asignacion.fecha_inicio <= p_fecha_baja
    and (
      asignacion.fecha_fin is null
      or asignacion.fecha_fin >= p_fecha_baja
    )
  order by asignacion.fecha_inicio desc
  limit 1
  for update;

  if found then
    if not rrhh.plaza_en_alcance(v_asignacion.plaza_id) then
      raise exception using
        errcode = '42501',
        message = 'La asignación vigente está fuera de su alcance.';
    end if;

    if v_asignacion.fecha_fin is null
      or v_asignacion.fecha_fin > p_fecha_baja then
      update rrhh.colaborador_plaza
      set fecha_fin = p_fecha_baja,
          motivo_retiro = btrim(p_motivo),
          finalizado_por = v_actor,
          finalizado_en = now()
      where id = v_asignacion.id;

      v_actualizar_asignacion := true;
    end if;
  elsif exists (
    select 1
    from rrhh.colaborador_plaza as asignacion
    where asignacion.colaborador_id = p_colaborador_id
  ) and not exists (
    select 1
    from rrhh.colaborador_plaza as asignacion
    where asignacion.colaborador_id = p_colaborador_id
      and rrhh.plaza_en_alcance(asignacion.plaza_id)
  ) then
    raise exception using
      errcode = '42501',
      message = 'El colaborador está fuera de su alcance.';
  end if;

  with canceladas as (
    update rrhh.colaborador_plaza
    set cancelada_por = v_actor,
        cancelada_en = now(),
        motivo_cancelacion = 'Baja del colaborador'
    where colaborador_id = p_colaborador_id
      and cancelada_en is null
      and fecha_inicio > p_fecha_baja
    returning id
  )
  select coalesce(array_agg(id), array[]::uuid[])
  into v_asignaciones_canceladas
  from canceladas;

  update rrhh.colaboradores
  set fecha_baja_programada = p_fecha_baja,
      baja_registrada_por = v_actor,
      baja_registrada_en = now(),
      motivo_baja = btrim(p_motivo),
      baja_asignacion_id = case
        when v_actualizar_asignacion then v_asignacion.id
        else null
      end,
      baja_fecha_fin_anterior = case
        when v_actualizar_asignacion then v_asignacion.fecha_fin
        else null
      end,
      baja_finalizado_por_anterior = case
        when v_actualizar_asignacion then v_asignacion.finalizado_por
        else null
      end,
      baja_finalizado_en_anterior = case
        when v_actualizar_asignacion then v_asignacion.finalizado_en
        else null
      end,
      baja_motivo_retiro_anterior = case
        when v_actualizar_asignacion then v_asignacion.motivo_retiro
        else null
      end,
      baja_asignaciones_canceladas = v_asignaciones_canceladas,
      es_activo = case
        when p_fecha_baja < rrhh.fecha_actual() then false
        else coalesce(es_activo, true)
      end
  where id = p_colaborador_id;
end;
$function$;

create or replace function rrhh.cancelar_baja_programada(
  p_colaborador_id uuid,
  p_motivo text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_colaborador rrhh.colaboradores%rowtype;
begin
  if v_actor is null then
    raise exception using
      errcode = '42501',
      message = 'Se requiere una sesión autenticada.';
  end if;

  if not rrhh.tiene_permiso_personal('colaboradores', 'eliminar') then
    raise exception using
      errcode = '42501',
      message = 'No tiene permiso para cancelar bajas.';
  end if;

  select *
  into v_colaborador
  from rrhh.colaboradores
  where id = p_colaborador_id
  for update;

  if not found or v_colaborador.fecha_baja_programada is null then
    raise exception using
      errcode = 'P0002',
      message = 'El colaborador no tiene una baja programada.';
  end if;

  if v_colaborador.fecha_baja_programada < rrhh.fecha_actual() then
    raise exception using
      errcode = '22023',
      message = 'La baja ya ocurrió y no puede cancelarse.';
  end if;

  if v_colaborador.baja_asignacion_id is not null then
    update rrhh.colaborador_plaza
    set fecha_fin = v_colaborador.baja_fecha_fin_anterior,
        finalizado_por = v_colaborador.baja_finalizado_por_anterior,
        finalizado_en = v_colaborador.baja_finalizado_en_anterior,
        motivo_retiro = v_colaborador.baja_motivo_retiro_anterior
    where id = v_colaborador.baja_asignacion_id;
  end if;

  if coalesce(cardinality(v_colaborador.baja_asignaciones_canceladas), 0) > 0 then
    update rrhh.colaborador_plaza
    set cancelada_por = null,
        cancelada_en = null,
        motivo_cancelacion = null
    where id = any(v_colaborador.baja_asignaciones_canceladas)
      and motivo_cancelacion = 'Baja del colaborador';
  end if;

  update rrhh.colaboradores
  set fecha_baja_programada = null,
      es_activo = true,
      baja_registrada_por = v_actor,
      baja_registrada_en = now(),
      motivo_baja = concat(
        'Baja cancelada: ',
        coalesce(nullif(btrim(p_motivo), ''), 'Sin motivo indicado')
      ),
      baja_asignacion_id = null,
      baja_fecha_fin_anterior = null,
      baja_finalizado_por_anterior = null,
      baja_finalizado_en_anterior = null,
      baja_motivo_retiro_anterior = null,
      baja_asignaciones_canceladas = null
  where id = p_colaborador_id;
end;
$function$;

-- Mantiene compatibilidad con clientes antiguos, pero ejecuta el nuevo flujo.
create or replace function rrhh.registrar_retiro_colaborador(
  p_id_colaborador_plaza uuid,
  p_fecha_fin date,
  p_motivo_retiro text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_colaborador_id uuid;
begin
  select asignacion.colaborador_id
  into v_colaborador_id
  from rrhh.colaborador_plaza as asignacion
  where asignacion.id = p_id_colaborador_plaza;

  if v_colaborador_id is null then
    raise exception using
      errcode = 'P0002',
      message = 'No se encontró la asignación indicada.';
  end if;

  perform rrhh.registrar_baja_colaborador(
    v_colaborador_id,
    p_fecha_fin,
    p_motivo_retiro
  );
end;
$function$;

create or replace function rrhh.plazas_disponibles_en_fecha(
  p_instalacion_id uuid,
  p_fecha date
)
returns table (
  id uuid,
  puesto text,
  instalacion text,
  instalacion_id uuid,
  es_regional boolean,
  es_activo boolean,
  disponible boolean,
  ocupante_id uuid,
  ocupante_nombres text,
  ocupante_apellidos text,
  ocupante_fecha_inicio date,
  proximo_ocupante_id uuid,
  proximo_ocupante_nombres text,
  proximo_ocupante_apellidos text,
  proxima_fecha_inicio date
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if (select auth.uid()) is null then
    raise exception using
      errcode = '42501',
      message = 'Se requiere una sesión autenticada.';
  end if;

  if not (
    rrhh.tiene_permiso_personal('plazas', 'ver')
    or rrhh.tiene_permiso_personal('colaboradores', 'ver')
    or rrhh.tiene_permiso_personal('colaboradores', 'editar')
    or rrhh.tiene_permiso_personal('plazas', 'editar')
  ) then
    raise exception using
      errcode = '42501',
      message = 'No tiene permiso para consultar plazas.';
  end if;

  return query
  select
    plaza.id,
    puesto_catalogo.nombre::text,
    instalacion_fisica.nombre::text,
    instalacion_fisica.id,
    plaza.es_regional,
    plaza.es_activo,
    actual.id is null,
    actual.colaborador_id,
    actual_colaborador.nombres,
    actual_colaborador.apellidos,
    actual.fecha_inicio,
    siguiente.colaborador_id,
    siguiente_colaborador.nombres,
    siguiente_colaborador.apellidos,
    siguiente.fecha_inicio
  from rrhh.plazas as plaza
  join rrhh.puestos as puesto_catalogo on puesto_catalogo.id = plaza.puesto_id
  join infraestructura.instalaciones_deportivas as instalacion_fisica
    on instalacion_fisica.id = plaza.instalacion_id
  left join lateral (
    select asignacion.*
    from rrhh.colaborador_plaza as asignacion
    where asignacion.plaza_id = plaza.id
      and asignacion.cancelada_en is null
      and asignacion.fecha_inicio <= coalesce(p_fecha, rrhh.fecha_actual())
      and (
        asignacion.fecha_fin is null
        or asignacion.fecha_fin >= coalesce(p_fecha, rrhh.fecha_actual())
      )
    order by asignacion.fecha_inicio desc
    limit 1
  ) as actual on true
  left join rrhh.colaboradores as actual_colaborador
    on actual_colaborador.id = actual.colaborador_id
  left join lateral (
    select asignacion.*
    from rrhh.colaborador_plaza as asignacion
    where asignacion.plaza_id = plaza.id
      and asignacion.cancelada_en is null
      and asignacion.fecha_inicio > coalesce(p_fecha, rrhh.fecha_actual())
    order by asignacion.fecha_inicio asc
    limit 1
  ) as siguiente on true
  left join rrhh.colaboradores as siguiente_colaborador
    on siguiente_colaborador.id = siguiente.colaborador_id
  where plaza.instalacion_id = p_instalacion_id
    and plaza.es_activo = true
    and rrhh.plaza_en_alcance(plaza.id)
  order by puesto_catalogo.nombre, plaza.id;
end;
$function$;

create or replace view public.vw_instalaciones_deportivas
with (security_invoker = false)
as
select
  instalacion.id,
  instalacion.nombre as nombre_instalacion,
  instalacion.direccion,
  instalacion.municipio,
  instalacion.departamento,
  region.nombre as region,
  tipo.nombre as tipo_instalacion,
  instalacion.administrador,
  concat_ws(' ', administrador_colaborador.nombres, administrador_colaborador.apellidos) as encargado,
  administrador_contacto.telefono_encargado,
  instalacion.areas_deportivas,
  instalacion.telefono_instalacion,
  instalacion.es_activo,
  instalacion.es_sede_regional,
  instalacion.usufructo_inicio,
  instalacion.usufructo_fin,
  instalacion.es_propiedad_cdag,
  instalacion.url_ubicacion,
  director_colaborador.id as director_colaborador_id,
  instalacion.url_imagen,
  nombre_externo.nombre_ticket
from infraestructura.instalaciones_deportivas as instalacion
left join infraestructura.regiones as region
  on region.id = instalacion.region_id
left join infraestructura.tipos_instalacion as tipo
  on tipo.id = instalacion.tipo_instalacion_id
left join lateral (
  select asignacion.colaborador_id
  from rrhh.plazas as plaza
  join rrhh.colaborador_plaza as asignacion
    on asignacion.plaza_id = plaza.id
  where plaza.id = region.responsable_plaza_id
    and asignacion.cancelada_en is null
    and asignacion.fecha_inicio <= rrhh.fecha_actual()
    and (
      asignacion.fecha_fin is null
      or asignacion.fecha_fin >= rrhh.fecha_actual()
    )
  order by asignacion.fecha_inicio desc, asignacion.id desc
  limit 1
) as director_asignacion on true
left join rrhh.colaboradores as director_colaborador
  on director_colaborador.id = director_asignacion.colaborador_id
left join lateral (
  select asignacion.colaborador_id
  from rrhh.plazas as plaza
  join rrhh.colaborador_plaza as asignacion
    on asignacion.plaza_id = plaza.id
  where plaza.id = instalacion.administrador_plaza_id
    and asignacion.cancelada_en is null
    and asignacion.fecha_inicio <= rrhh.fecha_actual()
    and (
      asignacion.fecha_fin is null
      or asignacion.fecha_fin >= rrhh.fecha_actual()
    )
  order by asignacion.fecha_inicio desc, asignacion.id desc
  limit 1
) as administrador_asignacion on true
left join rrhh.colaboradores as administrador_colaborador
  on administrador_colaborador.id = administrador_asignacion.colaborador_id
left join lateral (
  select coalesce(
    max(nullif(btrim(contacto.telefono_institucional), '')),
    max(nullif(btrim(contacto.telefono_personal), ''))
  ) as telefono_encargado
  from rrhh.contacto as contacto
  where contacto.colaborador_id = administrador_colaborador.id
) as administrador_contacto on true
left join lateral (
  select max(nombre.nombre_ticket) as nombre_ticket
  from infraestructura.nombres_externos as nombre
  where nombre.instalacion_id = instalacion.id
) as nombre_externo on true;

create or replace view public.vw_colaboradores as
select
  colaborador.id,
  colaborador.nombres,
  colaborador.apellidos,
  colaborador.fecha_nacimiento,
  colaborador.lugar_nacimiento,
  colaborador.estado_civil,
  colaborador.es_femenino,
  colaborador.dpi,
  colaborador.nit,
  (
    coalesce(colaborador.es_activo, false)
    and (
      colaborador.fecha_baja_programada is null
      or colaborador.fecha_baja_programada >= rrhh.fecha_actual()
    )
  ) as es_activo,
  plaza_actual.puesto,
  plaza_actual.instalacion,
  plaza_actual.instalacion_id,
  plaza_actual.colaborador_plaza_id,
  plaza_actual.renglon,
  (
    select row_to_json(contacto.*)
    from rrhh.contacto as contacto
    where contacto.colaborador_id = colaborador.id
    limit 1
  ) as contacto,
  (
    select coalesce(json_agg(emergencia.*), '[]'::json)
    from rrhh.contacto_emergencia as emergencia
    where emergencia.colaborador_id = colaborador.id
  ) as contactos_emergencia,
  (
    select coalesce(json_agg(academico.*), '[]'::json)
    from rrhh.informacion_academica as academico
    where academico.colaborador_id = colaborador.id
  ) as informacion_academica,
  (
    select coalesce(
      json_agg(
        json_build_object(
          'id', historial.id,
          'plaza_id', historial.plaza_id,
          'fecha_inicio', historial.fecha_inicio,
          'fecha_fin', historial.fecha_fin,
          'puesto', puesto_historial.nombre,
          'instalacion', instalacion_historial.nombre,
          'instalacion_id', instalacion_historial.id,
          'renglon', renglon_historial.renglon,
          'estado', case
            when historial.cancelada_en is not null then 'anulada'
            when historial.fecha_fin < rrhh.fecha_actual() then 'finalizada'
            when historial.fecha_inicio > rrhh.fecha_actual() then 'programada'
            else 'vigente'
          end,
          'motivo_retiro', historial.motivo_retiro,
          'motivo_cancelacion', historial.motivo_cancelacion,
          'asignado_por', historial.asignado_por,
          'asignado_por_nombre', rrhh.nombre_usuario(historial.asignado_por),
          'asignado_en', historial.created_at,
          'finalizado_por', historial.finalizado_por,
          'finalizado_por_nombre', rrhh.nombre_usuario(historial.finalizado_por),
          'finalizado_en', historial.finalizado_en,
          'cancelada_por', historial.cancelada_por,
          'cancelada_por_nombre', rrhh.nombre_usuario(historial.cancelada_por),
          'cancelada_en', historial.cancelada_en,
          'corregido_en', historial.corregido_en,
          'motivo_correccion', historial.motivo_correccion
        )
        order by historial.fecha_inicio desc, historial.created_at desc
      ),
      '[]'::json
    )
    from rrhh.colaborador_plaza as historial
    left join rrhh.plazas as plaza_historial
      on plaza_historial.id = historial.plaza_id
    left join rrhh.puestos as puesto_historial
      on puesto_historial.id = plaza_historial.puesto_id
    left join rrhh.renglones as renglon_historial
      on renglon_historial.id = historial.renglon_id
    left join infraestructura.instalaciones_deportivas as instalacion_historial
      on instalacion_historial.id = plaza_historial.instalacion_id
    where historial.colaborador_id = colaborador.id
  ) as historial_plazas,
  (
    select coalesce(json_agg(hijo.*), '[]'::json)
    from rrhh.hijos_colaborador as hijo
    where hijo.colaborador_id = colaborador.id
  ) as hijos_colaborador,
  plaza_actual.es_regional,
  colaborador.fecha_baja_programada,
  colaborador.baja_registrada_por,
  rrhh.nombre_usuario(colaborador.baja_registrada_por) as baja_registrada_por_nombre,
  colaborador.baja_registrada_en,
  colaborador.motivo_baja,
  case
    when siguiente.colaborador_plaza_id is null then null
    else json_build_object(
      'id', siguiente.colaborador_plaza_id,
      'plaza_id', siguiente.plaza_id,
      'puesto', siguiente.puesto,
      'instalacion', siguiente.instalacion,
      'instalacion_id', siguiente.instalacion_id,
      'renglon', siguiente.renglon,
      'fecha_inicio', siguiente.fecha_inicio,
      'es_regional', siguiente.es_regional
    )
  end as asignacion_programada
from rrhh.colaboradores as colaborador
left join lateral (
  select
    puesto.nombre as puesto,
    asignacion.id as colaborador_plaza_id,
    instalacion.nombre as instalacion,
    instalacion.id as instalacion_id,
    renglon.renglon,
    plaza.es_regional
  from rrhh.colaborador_plaza as asignacion
  join rrhh.plazas as plaza on plaza.id = asignacion.plaza_id
  join rrhh.renglones as renglon on renglon.id = asignacion.renglon_id
  join rrhh.puestos as puesto on puesto.id = plaza.puesto_id
  join infraestructura.instalaciones_deportivas as instalacion
    on instalacion.id = plaza.instalacion_id
  where asignacion.colaborador_id = colaborador.id
    and asignacion.cancelada_en is null
    and asignacion.fecha_inicio <= rrhh.fecha_actual()
    and (
      asignacion.fecha_fin is null
      or asignacion.fecha_fin >= rrhh.fecha_actual()
    )
    and plaza.es_activo = true
  order by asignacion.fecha_inicio desc, asignacion.created_at desc
  limit 1
) as plaza_actual on true
left join lateral (
  select
    asignacion.id as colaborador_plaza_id,
    asignacion.plaza_id,
    puesto.nombre as puesto,
    instalacion.nombre as instalacion,
    instalacion.id as instalacion_id,
    renglon.renglon,
    asignacion.fecha_inicio,
    plaza.es_regional
  from rrhh.colaborador_plaza as asignacion
  join rrhh.plazas as plaza on plaza.id = asignacion.plaza_id
  join rrhh.renglones as renglon on renglon.id = asignacion.renglon_id
  join rrhh.puestos as puesto on puesto.id = plaza.puesto_id
  join infraestructura.instalaciones_deportivas as instalacion
    on instalacion.id = plaza.instalacion_id
  where asignacion.colaborador_id = colaborador.id
    and asignacion.cancelada_en is null
    and asignacion.fecha_inicio > rrhh.fecha_actual()
    and plaza.es_activo = true
  order by asignacion.fecha_inicio asc, asignacion.created_at asc
  limit 1
) as siguiente on true;

create or replace view public.vw_plazas as
select
  plaza.id,
  actual_colaborador.nombres,
  actual_colaborador.apellidos,
  puesto.nombre as puesto,
  instalacion.nombre as instalacion,
  instalacion.id as instalacion_id,
  region.nombre as region,
  plaza.es_activo,
  plaza.puesto_id,
  plaza.plaza_jefe_id,
  plaza.es_regional,
  actual.colaborador_id,
  siguiente.colaborador_id as proximo_colaborador_id,
  siguiente_colaborador.nombres as proximo_nombres,
  siguiente_colaborador.apellidos as proximo_apellidos,
  siguiente.fecha_inicio as proxima_fecha_inicio
from rrhh.plazas as plaza
join rrhh.puestos as puesto on puesto.id = plaza.puesto_id
join infraestructura.instalaciones_deportivas as instalacion
  on instalacion.id = plaza.instalacion_id
join infraestructura.regiones as region on region.id = instalacion.region_id
left join lateral (
  select asignacion.*
  from rrhh.colaborador_plaza as asignacion
  where asignacion.plaza_id = plaza.id
    and asignacion.cancelada_en is null
    and asignacion.fecha_inicio <= rrhh.fecha_actual()
    and (
      asignacion.fecha_fin is null
      or asignacion.fecha_fin >= rrhh.fecha_actual()
    )
  order by asignacion.fecha_inicio desc
  limit 1
) as actual on true
left join rrhh.colaboradores as actual_colaborador
  on actual_colaborador.id = actual.colaborador_id
left join lateral (
  select asignacion.*
  from rrhh.colaborador_plaza as asignacion
  where asignacion.plaza_id = plaza.id
    and asignacion.cancelada_en is null
    and asignacion.fecha_inicio > rrhh.fecha_actual()
  order by asignacion.fecha_inicio asc
  limit 1
) as siguiente on true
left join rrhh.colaboradores as siguiente_colaborador
  on siguiente_colaborador.id = siguiente.colaborador_id;

revoke all on function rrhh.nombre_usuario(uuid) from public, anon;
revoke all on function rrhh.fecha_actual() from public, anon;
revoke all on function rrhh.plaza_en_alcance(uuid) from public, anon;
revoke all on function rrhh.puede_gestionar_asignaciones_plaza() from public, anon;
revoke all on function rrhh.asignar_plaza_colaborador(uuid, uuid, uuid, date) from public, anon;
revoke all on function rrhh.finalizar_plaza_colaborador(uuid, date, text) from public, anon;
revoke all on function rrhh.cancelar_plaza_programada(uuid, text) from public, anon;
revoke all on function rrhh.registrar_baja_colaborador(uuid, date, text) from public, anon;
revoke all on function rrhh.cancelar_baja_programada(uuid, text) from public, anon;
revoke all on function rrhh.plazas_disponibles_en_fecha(uuid, date) from public, anon;
revoke all on function rrhh.registrar_retiro_colaborador(uuid, date, text) from public, anon;

grant execute on function rrhh.nombre_usuario(uuid) to authenticated;
grant execute on function rrhh.fecha_actual() to authenticated;
grant execute on function rrhh.plaza_en_alcance(uuid) to authenticated;
grant execute on function rrhh.puede_gestionar_asignaciones_plaza() to authenticated;
grant execute on function rrhh.asignar_plaza_colaborador(uuid, uuid, uuid, date) to authenticated;
grant execute on function rrhh.finalizar_plaza_colaborador(uuid, date, text) to authenticated;
grant execute on function rrhh.cancelar_plaza_programada(uuid, text) to authenticated;
grant execute on function rrhh.registrar_baja_colaborador(uuid, date, text) to authenticated;
grant execute on function rrhh.cancelar_baja_programada(uuid, text) to authenticated;
grant execute on function rrhh.plazas_disponibles_en_fecha(uuid, date) to authenticated;
grant execute on function rrhh.registrar_retiro_colaborador(uuid, date, text) to authenticated;

grant select on public.vw_colaboradores, public.vw_plazas to authenticated;
grant select on rrhh.colaborador_plaza to authenticated;

revoke insert, update, delete
  on rrhh.colaborador_plaza
  from authenticated;

revoke update on rrhh.colaboradores from authenticated;
grant update (
  nombres,
  apellidos,
  es_femenino,
  fecha_nacimiento,
  lugar_nacimiento,
  dpi,
  nit,
  estado_civil
) on rrhh.colaboradores to authenticated;

commit;

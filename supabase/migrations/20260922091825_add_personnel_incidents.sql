-- Historial de permisos, vacaciones, licencias, suspensiones y faltas de
-- colaboradores. La tabla permanece en rrhh y se expone únicamente mediante
-- RPC públicas security invoker con RLS y grants explícitos.

insert into public.paginas (nombre)
values ('incidencias laborales')
on conflict (nombre) do nothing;

create table rrhh.incidencias_laborales (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  colaborador_id uuid not null references rrhh.colaboradores(id) on delete restrict,
  tipo text not null,
  fecha_inicio date not null,
  fecha_fin date not null,
  hora_inicio time without time zone,
  hora_fin time without time zone,
  detalle text not null,
  observaciones text,
  registrado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  actualizado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  anulado_at timestamptz,
  anulado_por uuid references auth.users(id) on delete restrict,
  constraint incidencias_laborales_tipo_check check (
    tipo in (
      'permiso',
      'vacaciones',
      'licencia',
      'suspension_medica',
      'suspension_laboral',
      'falta_sin_justificacion'
    )
  ),
  constraint incidencias_laborales_fechas_check check (fecha_fin >= fecha_inicio),
  constraint incidencias_laborales_horas_pareadas_check check (
    (hora_inicio is null) = (hora_fin is null)
  ),
  constraint incidencias_laborales_horas_tipo_check check (
    tipo = 'permiso' or (hora_inicio is null and hora_fin is null)
  ),
  constraint incidencias_laborales_rango_horas_check check (
    hora_inicio is null
    or (fecha_fin + hora_fin) > (fecha_inicio + hora_inicio)
  ),
  constraint incidencias_laborales_detalle_check check (
    char_length(btrim(detalle)) between 1 and 500
  ),
  constraint incidencias_laborales_observaciones_check check (
    observaciones is null or char_length(observaciones) <= 2000
  ),
  constraint incidencias_laborales_anulacion_check check (
    (anulado_at is null and anulado_por is null)
    or (anulado_at is not null and anulado_por is not null)
  )
);

create index incidencias_laborales_colaborador_fecha_idx
on rrhh.incidencias_laborales (colaborador_id, fecha_inicio desc, created_at desc);

create index incidencias_laborales_anuladas_idx
on rrhh.incidencias_laborales (colaborador_id, anulado_at)
where anulado_at is not null;

comment on table rrhh.incidencias_laborales is
  'Historial auditable de incidencias laborales de los colaboradores';

alter table rrhh.incidencias_laborales enable row level security;

create or replace function rrhh.tiene_permiso_personal(
  p_pagina text,
  p_permiso text
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(exists (
    select 1
    from public.vw_perfil as perfil
    where perfil.user_id = (select auth.uid())
      and (
        lower(coalesce(perfil.rol, '')) = 'heroe'
        or exists (
          select 1
          from public.vw_acceso_paginas as acceso
          where acceso.rol = perfil.rol
            and acceso.area is not distinct from perfil.area
            and acceso.pagina = p_pagina
            and case p_permiso
              when 'ver' then acceso.permiso_ver
              when 'editar' then acceso.permiso_editar
              when 'eliminar' then acceso.permiso_eliminar
              else false
            end
        )
      )
  ), false);
$$;

create or replace function rrhh.colaborador_en_alcance(
  p_colaborador_id uuid
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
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
        and asignacion.fecha_fin is null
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
$$;

create or replace function rrhh.puede_gestionar_incidencias(
  p_colaborador_id uuid,
  p_permiso text
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    rrhh.tiene_permiso_personal('colaborador', 'ver')
    and rrhh.tiene_permiso_personal('incidencias laborales', p_permiso)
    and rrhh.colaborador_en_alcance(p_colaborador_id);
$$;

create policy incidencias_laborales_select
on rrhh.incidencias_laborales
for select
to authenticated
using (
  (
    anulado_at is null
    and exists (
      select 1
      from public.vw_perfil as perfil
      where perfil.user_id = (select auth.uid())
        and perfil.colaborador_id = colaborador_id
    )
  )
  or rrhh.puede_gestionar_incidencias(colaborador_id, 'ver')
);

create policy incidencias_laborales_insert
on rrhh.incidencias_laborales
for insert
to authenticated
with check (
  registrado_por = (select auth.uid())
  and actualizado_por = (select auth.uid())
  and anulado_at is null
  and anulado_por is null
  and rrhh.puede_gestionar_incidencias(colaborador_id, 'editar')
);

create policy incidencias_laborales_update
on rrhh.incidencias_laborales
for update
to authenticated
using (
  rrhh.puede_gestionar_incidencias(colaborador_id, 'editar')
  or rrhh.puede_gestionar_incidencias(colaborador_id, 'eliminar')
)
with check (
  rrhh.puede_gestionar_incidencias(colaborador_id, 'editar')
  or rrhh.puede_gestionar_incidencias(colaborador_id, 'eliminar')
);

create or replace function rrhh.auditar_incidencia_laboral()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.anulado_at is not null then
    raise exception using
      errcode = 'P0001',
      message = 'Una incidencia anulada no puede modificarse';
  end if;

  if new.id is distinct from old.id
    or new.colaborador_id is distinct from old.colaborador_id
    or new.created_at is distinct from old.created_at
    or new.registrado_por is distinct from old.registrado_por
  then
    raise exception using
      errcode = 'P0001',
      message = 'Los datos de identidad y auditoría de la incidencia son inmutables';
  end if;

  if new.anulado_at is distinct from old.anulado_at
    or new.anulado_por is distinct from old.anulado_por
  then
    if new.anulado_at is null
      or not rrhh.puede_gestionar_incidencias(old.colaborador_id, 'eliminar')
    then
      raise exception using
        errcode = '42501',
        message = 'No tiene permiso para anular la incidencia';
    end if;

    if row(
      new.tipo,
      new.fecha_inicio,
      new.fecha_fin,
      new.hora_inicio,
      new.hora_fin,
      new.detalle,
      new.observaciones
    ) is distinct from row(
      old.tipo,
      old.fecha_inicio,
      old.fecha_fin,
      old.hora_inicio,
      old.hora_fin,
      old.detalle,
      old.observaciones
    ) then
      raise exception using
        errcode = 'P0001',
        message = 'La anulación no puede modificar el contenido de la incidencia';
    end if;

    new.anulado_at := statement_timestamp();
    new.anulado_por := (select auth.uid());
  else
    if not rrhh.puede_gestionar_incidencias(old.colaborador_id, 'editar') then
      raise exception using
        errcode = '42501',
        message = 'No tiene permiso para editar la incidencia';
    end if;
  end if;

  new.updated_at := statement_timestamp();
  new.actualizado_por := (select auth.uid());
  return new;
end;
$$;

create trigger incidencias_laborales_auditoria
before update on rrhh.incidencias_laborales
for each row execute function rrhh.auditar_incidencia_laboral();

create or replace function public.personal_listar_incidencias(
  p_colaborador_id uuid,
  p_incluir_anuladas boolean default false
)
returns table (
  id uuid,
  colaborador_id uuid,
  tipo text,
  fecha_inicio date,
  fecha_fin date,
  hora_inicio time without time zone,
  hora_fin time without time zone,
  detalle text,
  observaciones text,
  created_at timestamptz,
  updated_at timestamptz,
  registrado_por uuid,
  registrado_por_nombre text,
  actualizado_por uuid,
  actualizado_por_nombre text,
  anulado_at timestamptz,
  anulado_por uuid,
  anulado_por_nombre text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    incidencia.id,
    incidencia.colaborador_id,
    incidencia.tipo,
    incidencia.fecha_inicio,
    incidencia.fecha_fin,
    incidencia.hora_inicio,
    incidencia.hora_fin,
    incidencia.detalle,
    incidencia.observaciones,
    incidencia.created_at,
    incidencia.updated_at,
    incidencia.registrado_por,
    nullif(concat_ws(' ', creador.nombres, creador.apellidos), ''),
    incidencia.actualizado_por,
    nullif(concat_ws(' ', editor.nombres, editor.apellidos), ''),
    incidencia.anulado_at,
    incidencia.anulado_por,
    nullif(concat_ws(' ', anulador.nombres, anulador.apellidos), '')
  from rrhh.incidencias_laborales as incidencia
  left join public.vw_perfil as creador
    on creador.user_id = incidencia.registrado_por
  left join public.vw_perfil as editor
    on editor.user_id = incidencia.actualizado_por
  left join public.vw_perfil as anulador
    on anulador.user_id = incidencia.anulado_por
  where incidencia.colaborador_id = p_colaborador_id
    and (p_incluir_anuladas or incidencia.anulado_at is null)
  order by incidencia.fecha_inicio desc, incidencia.created_at desc;
$$;

create or replace function public.personal_crear_incidencia(
  p_colaborador_id uuid,
  p_tipo text,
  p_fecha_inicio date,
  p_fecha_fin date,
  p_hora_inicio time without time zone,
  p_hora_fin time without time zone,
  p_detalle text,
  p_observaciones text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into rrhh.incidencias_laborales (
    colaborador_id,
    tipo,
    fecha_inicio,
    fecha_fin,
    hora_inicio,
    hora_fin,
    detalle,
    observaciones
  )
  values (
    p_colaborador_id,
    p_tipo,
    p_fecha_inicio,
    p_fecha_fin,
    p_hora_inicio,
    p_hora_fin,
    btrim(p_detalle),
    nullif(btrim(p_observaciones), '')
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.personal_actualizar_incidencia(
  p_id uuid,
  p_tipo text,
  p_fecha_inicio date,
  p_fecha_fin date,
  p_hora_inicio time without time zone,
  p_hora_fin time without time zone,
  p_detalle text,
  p_observaciones text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update rrhh.incidencias_laborales
  set tipo = p_tipo,
      fecha_inicio = p_fecha_inicio,
      fecha_fin = p_fecha_fin,
      hora_inicio = p_hora_inicio,
      hora_fin = p_hora_fin,
      detalle = btrim(p_detalle),
      observaciones = nullif(btrim(p_observaciones), '')
  where id = p_id
    and anulado_at is null;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'No se encontró una incidencia editable';
  end if;
end;
$$;

create or replace function public.personal_anular_incidencia(
  p_id uuid
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update rrhh.incidencias_laborales
  set anulado_at = statement_timestamp(),
      anulado_por = (select auth.uid())
  where id = p_id
    and anulado_at is null;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'No se encontró una incidencia para anular';
  end if;
end;
$$;

revoke all on table rrhh.incidencias_laborales from anon, authenticated;
grant select, insert, update on table rrhh.incidencias_laborales to authenticated;
grant usage on schema rrhh to authenticated;

revoke all on function rrhh.tiene_permiso_personal(text, text) from public, anon;
revoke all on function rrhh.colaborador_en_alcance(uuid) from public, anon;
revoke all on function rrhh.puede_gestionar_incidencias(uuid, text) from public, anon;
revoke all on function rrhh.auditar_incidencia_laboral() from public, anon;
grant execute on function rrhh.tiene_permiso_personal(text, text) to authenticated;
grant execute on function rrhh.colaborador_en_alcance(uuid) to authenticated;
grant execute on function rrhh.puede_gestionar_incidencias(uuid, text) to authenticated;

revoke all on function public.personal_listar_incidencias(uuid, boolean) from public, anon;
revoke all on function public.personal_crear_incidencia(uuid, text, date, date, time without time zone, time without time zone, text, text) from public, anon;
revoke all on function public.personal_actualizar_incidencia(uuid, text, date, date, time without time zone, time without time zone, text, text) from public, anon;
revoke all on function public.personal_anular_incidencia(uuid) from public, anon;
grant execute on function public.personal_listar_incidencias(uuid, boolean) to authenticated;
grant execute on function public.personal_crear_incidencia(uuid, text, date, date, time without time zone, time without time zone, text, text) to authenticated;
grant execute on function public.personal_actualizar_incidencia(uuid, text, date, date, time without time zone, time without time zone, text, text) to authenticated;
grant execute on function public.personal_anular_incidencia(uuid) to authenticated;

notify pgrst, 'reload schema';

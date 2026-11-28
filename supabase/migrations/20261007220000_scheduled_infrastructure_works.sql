begin;

insert into public.paginas (nombre)
values ('trabajos programados de infraestructura')
on conflict (nombre) do nothing;

create schema if not exists trabajos_privado;
revoke all on schema trabajos_privado from public, anon;
grant usage on schema trabajos_privado to authenticated;

create or replace function trabajos_privado.tiene_permiso(p_permiso text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(exists (
    select 1
    from autorizacion.perfil as perfil
    join autorizacion.roles as rol on rol.id = perfil.rol_id
    where perfil.user_id = (select auth.uid())
      and (
        lower(btrim(rol.rol)) = 'heroe'
        or exists (
          select 1
          from autorizacion.acceso_paginas as permiso
          join public.paginas as pagina_permiso on pagina_permiso.id = permiso.pagina_id
          where permiso.rol_id = perfil.rol_id
            and permiso.area_id is not distinct from perfil.area_id
            and pagina_permiso.nombre = 'trabajos programados de infraestructura'
            and case p_permiso
              when 'ver' then permiso.permiso_ver
              when 'editar' then permiso.permiso_editar
              when 'eliminar' then permiso.permiso_eliminar
              else false
            end
        )
      )
  ), false);
$$;

create table public.trabajos_supervisores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) between 1 and 160),
  es_activo boolean not null default true,
  creado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp()
);

create unique index trabajos_supervisores_nombre_ci_uidx
  on public.trabajos_supervisores (lower(btrim(nombre)));

create table public.trabajos_programados (
  id uuid primary key default gen_random_uuid(),
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  region text not null,
  fecha_inicio date not null,
  fecha_fin date not null,
  descripcion text not null check (length(btrim(descripcion)) between 1 and 3000),
  area_responsable text not null check (area_responsable in (
    'Subgerencia de Gestión Nacional',
    'Subgerencia de Mantenimiento de Proyectos de Infraestructura',
    'Subgerencia de Planificación de Proyectos de Infraestructura'
  )),
  supervisor_id uuid references public.trabajos_supervisores(id) on delete restrict,
  tipo_referencia text not null check (tipo_referencia in ('requisicion', 'vale', 'texto')),
  numero_referencia text not null check (length(btrim(numero_referencia)) between 1 and 180),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'ejecucion_confirmada', 'finalizado')),
  fecha_real_inicio date,
  fecha_real_fin date,
  registrado_por uuid not null references auth.users(id) on delete restrict,
  registrado_nombre text not null,
  actualizado_por uuid not null references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp(),
  actualizado_at timestamptz not null default statement_timestamp(),
  traslape_confirmado boolean not null default false,
  constraint trabajos_programados_fechas_validas check (fecha_fin >= fecha_inicio),
  constraint trabajos_programados_fechas_reales_validas check (
    fecha_real_fin is null or (
      fecha_real_inicio is not null and fecha_real_fin >= fecha_real_inicio
    )
  ),
  constraint trabajos_programados_referencia_por_area check (
    (area_responsable = 'Subgerencia de Gestión Nacional' and tipo_referencia in ('requisicion', 'vale'))
    or
    (area_responsable <> 'Subgerencia de Gestión Nacional' and tipo_referencia = 'texto')
  )
);

create index trabajos_programados_instalacion_fechas_idx
  on public.trabajos_programados (instalacion_id, fecha_inicio, fecha_fin);
create index trabajos_programados_region_idx
  on public.trabajos_programados (region);
create index trabajos_programados_estado_idx
  on public.trabajos_programados (estado);

create table trabajos_privado.trabajos_programados_auditoria (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null,
  registro jsonb not null,
  eliminado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  eliminado_at timestamptz not null default statement_timestamp()
);

create table trabajos_privado.fechas_reales_auditoria (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null,
  fecha_real_inicio_anterior date,
  fecha_real_inicio_nueva date,
  fecha_real_fin_anterior date,
  fecha_real_fin_nueva date,
  estado_anterior text not null,
  estado_nuevo text not null,
  actualizado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  actualizado_at timestamptz not null default statement_timestamp()
);

alter table public.trabajos_programados enable row level security;
alter table public.trabajos_supervisores enable row level security;
alter table trabajos_privado.trabajos_programados_auditoria enable row level security;
alter table trabajos_privado.fechas_reales_auditoria enable row level security;

revoke all on table public.trabajos_programados, public.trabajos_supervisores
  from public, anon, authenticated;
grant select, delete on table public.trabajos_programados to authenticated;
grant select, insert on table public.trabajos_supervisores to authenticated;
revoke all on table trabajos_privado.trabajos_programados_auditoria,
  trabajos_privado.fechas_reales_auditoria from public, anon, authenticated;

create policy trabajos_programados_select on public.trabajos_programados
  for select to authenticated
  using (
    trabajos_privado.tiene_permiso('ver')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  );

create policy trabajos_programados_delete on public.trabajos_programados
  for delete to authenticated
  using (
    trabajos_privado.tiene_permiso('eliminar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  );

create policy trabajos_supervisores_select on public.trabajos_supervisores
  for select to authenticated
  using (
    trabajos_privado.tiene_permiso('ver')
    or trabajos_privado.tiene_permiso('editar')
  );

create policy trabajos_supervisores_insert on public.trabajos_supervisores
  for insert to authenticated
  with check (
    trabajos_privado.tiene_permiso('editar')
    and creado_por = (select auth.uid())
  );

create or replace function trabajos_privado.actualizar_metadatos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.registrado_por := old.registrado_por;
    new.registrado_nombre := old.registrado_nombre;
    new.creado_at := old.creado_at;
  else
    new.registrado_por := auth.uid();
    select coalesce(
      nullif(btrim(concat_ws(' ', perfil.nombres, perfil.apellidos)), ''),
      usuario.email,
      'Usuario'
    ) into new.registrado_nombre
    from auth.users as usuario
    left join public.vw_perfil as perfil on perfil.user_id = usuario.id
    where usuario.id = (select auth.uid());
  end if;

  new.actualizado_por := auth.uid();
  new.actualizado_at := statement_timestamp();
  return new;
end;
$$;

create or replace function trabajos_privado.auditar_eliminacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into trabajos_privado.trabajos_programados_auditoria (registro_id, registro)
  values (old.id, to_jsonb(old));
  return old;
end;
$$;

create trigger trabajos_programados_actualizar_metadatos
before insert or update on public.trabajos_programados
for each row execute function trabajos_privado.actualizar_metadatos();

create trigger trabajos_programados_auditar_eliminacion
before delete on public.trabajos_programados
for each row execute function trabajos_privado.auditar_eliminacion();

create or replace function public.trabajos_traslapes(
  p_instalacion_id uuid,
  p_fecha_inicio date,
  p_fecha_fin date,
  p_excluir_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trabajos jsonb;
  v_eventos jsonb;
begin
  if (select auth.uid()) is null
    or not trabajos_privado.tiene_permiso('ver')
    or not eventos_privado.instalacion_en_alcance(p_instalacion_id) then
    raise exception using errcode = '42501', message = 'No tienes permiso para consultar coincidencias en esta instalación.';
  end if;

  if p_fecha_fin < p_fecha_inicio then
    raise exception using errcode = '22023', message = 'La fecha final debe ser igual o posterior a la fecha inicial.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', trabajo.id,
    'descripcion', trabajo.descripcion,
    'fecha_inicio', trabajo.fecha_inicio,
    'fecha_fin', trabajo.fecha_fin,
    'area_responsable', trabajo.area_responsable
  ) order by trabajo.fecha_inicio), '[]'::jsonb)
  into v_trabajos
  from public.trabajos_programados as trabajo
  where trabajo.instalacion_id = p_instalacion_id
    and trabajo.id is distinct from p_excluir_id
    and trabajo.fecha_inicio <= p_fecha_fin
    and trabajo.fecha_fin >= p_fecha_inicio;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', evento.id,
    'nombre_evento', evento.nombre_evento,
    'fecha_inicio', evento.fecha_inicio,
    'fecha_fin', evento.fecha_fin
  ) order by evento.fecha_inicio), '[]'::jsonb)
  into v_eventos
  from eventos.registros as evento
  where evento.instalacion_id = p_instalacion_id
    and evento.fecha_inicio <= p_fecha_fin
    and evento.fecha_fin >= p_fecha_inicio;

  return jsonb_build_object('trabajos', v_trabajos, 'eventos', v_eventos);
end;
$$;

create or replace function public.trabajos_guardar(
  p_id uuid,
  p_region text,
  p_instalacion_id uuid,
  p_fecha_inicio date,
  p_fecha_fin date,
  p_descripcion text,
  p_area_responsable text,
  p_supervisor_id uuid,
  p_tipo_referencia text,
  p_numero_referencia text,
  p_estado text,
  p_forzar_traslape boolean default false
)
returns setof public.trabajos_programados
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anterior public.trabajos_programados%rowtype;
  v_guardado public.trabajos_programados%rowtype;
  v_region text;
  v_hay_traslape boolean;
  v_estado text;
begin
  if (select auth.uid()) is null
    or not trabajos_privado.tiene_permiso('editar')
    or not eventos_privado.instalacion_en_alcance(p_instalacion_id) then
    raise exception using errcode = '42501', message = 'No tienes permiso para registrar trabajos en esta instalación.';
  end if;

  if p_fecha_fin < p_fecha_inicio then
    raise exception using errcode = '22023', message = 'La fecha final debe ser igual o posterior a la fecha inicial.';
  end if;

  if length(btrim(coalesce(p_descripcion, ''))) = 0
    or length(btrim(p_descripcion)) > 3000
    or length(btrim(coalesce(p_numero_referencia, ''))) = 0
    or length(btrim(p_numero_referencia)) > 180 then
    raise exception using errcode = '22023', message = 'La descripción y la referencia son obligatorias.';
  end if;

  if p_area_responsable not in (
    'Subgerencia de Gestión Nacional',
    'Subgerencia de Mantenimiento de Proyectos de Infraestructura',
    'Subgerencia de Planificación de Proyectos de Infraestructura'
  ) then
    raise exception using errcode = '22023', message = 'El área responsable no es válida.';
  end if;

  if (p_area_responsable = 'Subgerencia de Gestión Nacional' and p_tipo_referencia not in ('requisicion', 'vale'))
    or (p_area_responsable <> 'Subgerencia de Gestión Nacional' and p_tipo_referencia <> 'texto') then
    raise exception using errcode = '22023', message = 'El tipo de referencia no corresponde al área responsable.';
  end if;

  if p_estado not in ('pendiente', 'ejecucion_confirmada', 'finalizado') then
    raise exception using errcode = '22023', message = 'El estado no es válido.';
  end if;

  select coalesce(nullif(btrim(instalacion.region), ''), 'Sin región') into v_region
  from public.vw_instalaciones_deportivas as instalacion
  where instalacion.id = p_instalacion_id;

  if not found or v_region is distinct from p_region then
    raise exception using errcode = '22023', message = 'La región seleccionada no corresponde a la instalación.';
  end if;

  if p_supervisor_id is not null and not exists (
    select 1 from public.trabajos_supervisores as supervisor
    where supervisor.id = p_supervisor_id and supervisor.es_activo
  ) then
    raise exception using errcode = '22023', message = 'El supervisor seleccionado no está disponible.';
  end if;

  if p_id is not null then
    select * into v_anterior
    from public.trabajos_programados as trabajo
    where trabajo.id = p_id;

    if not found or not eventos_privado.instalacion_en_alcance(v_anterior.instalacion_id) then
      raise exception using errcode = '42501', message = 'No tienes permiso para modificar este trabajo.';
    end if;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_instalacion_id::text, 0));

  select exists (
    select 1 from public.trabajos_programados as existente
    where existente.instalacion_id = p_instalacion_id
      and existente.id is distinct from p_id
      and existente.fecha_inicio <= p_fecha_fin
      and existente.fecha_fin >= p_fecha_inicio
    union all
    select 1 from eventos.registros as evento
    where evento.instalacion_id = p_instalacion_id
      and evento.fecha_inicio <= p_fecha_fin
      and evento.fecha_fin >= p_fecha_inicio
  ) into v_hay_traslape;

  if v_hay_traslape and not coalesce(p_forzar_traslape, false) then
    raise exception using errcode = '23P01', message = 'Hay trabajos o eventos programados en las fechas seleccionadas.';
  end if;

  v_estado := case
    when v_anterior.fecha_real_fin is not null then 'finalizado'
    when v_anterior.fecha_real_inicio is not null then 'ejecucion_confirmada'
    else p_estado
  end;

  if p_id is null then
    insert into public.trabajos_programados (
      instalacion_id, region, fecha_inicio, fecha_fin, descripcion,
      area_responsable, supervisor_id, tipo_referencia, numero_referencia,
      estado, traslape_confirmado
    ) values (
      p_instalacion_id, v_region, p_fecha_inicio, p_fecha_fin, btrim(p_descripcion),
      p_area_responsable, p_supervisor_id, p_tipo_referencia, btrim(p_numero_referencia),
      p_estado, v_hay_traslape
    ) returning * into v_guardado;
  else
    update public.trabajos_programados as trabajo
    set instalacion_id = p_instalacion_id,
        region = v_region,
        fecha_inicio = p_fecha_inicio,
        fecha_fin = p_fecha_fin,
        descripcion = btrim(p_descripcion),
        area_responsable = p_area_responsable,
        supervisor_id = p_supervisor_id,
        tipo_referencia = p_tipo_referencia,
        numero_referencia = btrim(p_numero_referencia),
        estado = v_estado,
        traslape_confirmado = v_hay_traslape
    where trabajo.id = p_id
    returning * into v_guardado;
  end if;

  return next v_guardado;
  return;
end;
$$;

create or replace function public.trabajos_actualizar_fechas_reales(
  p_id uuid,
  p_fecha_real_inicio date,
  p_fecha_real_fin date
)
returns setof public.trabajos_programados
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anterior public.trabajos_programados%rowtype;
  v_guardado public.trabajos_programados%rowtype;
  v_estado text;
begin
  if (select auth.uid()) is null or not trabajos_privado.tiene_permiso('ver') then
    raise exception using errcode = '42501', message = 'Se requiere permiso para consultar este trabajo.';
  end if;

  select * into v_anterior
  from public.trabajos_programados as trabajo
  where trabajo.id = p_id;

  if not found or not eventos_privado.instalacion_en_alcance(v_anterior.instalacion_id) then
    raise exception using errcode = '42501', message = 'No tienes acceso a este trabajo.';
  end if;

  if p_fecha_real_fin is not null and p_fecha_real_inicio is null then
    raise exception using errcode = '22023', message = 'Registra la fecha real de inicio antes de la fecha real de fin.';
  end if;

  if p_fecha_real_fin is not null and p_fecha_real_fin < p_fecha_real_inicio then
    raise exception using errcode = '22023', message = 'La fecha real de fin debe ser igual o posterior al inicio real.';
  end if;

  v_estado := case
    when p_fecha_real_fin is not null then 'finalizado'
    when p_fecha_real_inicio is not null then 'ejecucion_confirmada'
    else 'pendiente'
  end;

  insert into trabajos_privado.fechas_reales_auditoria (
    registro_id, fecha_real_inicio_anterior, fecha_real_inicio_nueva,
    fecha_real_fin_anterior, fecha_real_fin_nueva, estado_anterior, estado_nuevo
  ) values (
    v_anterior.id, v_anterior.fecha_real_inicio, p_fecha_real_inicio,
    v_anterior.fecha_real_fin, p_fecha_real_fin, v_anterior.estado, v_estado
  );

  update public.trabajos_programados as trabajo
  set fecha_real_inicio = p_fecha_real_inicio,
      fecha_real_fin = p_fecha_real_fin,
      estado = v_estado
  where trabajo.id = p_id
  returning * into v_guardado;

  return next v_guardado;
  return;
end;
$$;

revoke all on function trabajos_privado.tiene_permiso(text) from public, anon;
grant execute on function trabajos_privado.tiene_permiso(text) to authenticated;
revoke all on function trabajos_privado.actualizar_metadatos() from public, anon, authenticated;
revoke all on function trabajos_privado.auditar_eliminacion() from public, anon, authenticated;

revoke all on function public.trabajos_traslapes(uuid, date, date, uuid) from public, anon;
revoke all on function public.trabajos_guardar(uuid, text, uuid, date, date, text, text, uuid, text, text, text, boolean) from public, anon;
revoke all on function public.trabajos_actualizar_fechas_reales(uuid, date, date) from public, anon;
grant execute on function public.trabajos_traslapes(uuid, date, date, uuid) to authenticated;
grant execute on function public.trabajos_guardar(uuid, text, uuid, date, date, text, text, uuid, text, text, text, boolean) to authenticated;
grant execute on function public.trabajos_actualizar_fechas_reales(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';

commit;

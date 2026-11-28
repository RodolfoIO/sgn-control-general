begin;

insert into public.paginas (nombre)
values ('control diario de ingresos')
on conflict (nombre) do nothing;

create schema if not exists control_ingresos;
revoke all on schema control_ingresos from public, anon;
grant usage on schema control_ingresos to authenticated;

create table public.ingresos_diarios (
  id uuid primary key default gen_random_uuid(),
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  fecha date not null,
  hombres integer not null default 0 check (hombres >= 0),
  mujeres integer not null default 0 check (mujeres >= 0),
  registrado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  actualizado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp(),
  actualizado_at timestamptz not null default statement_timestamp(),
  constraint ingresos_diarios_instalacion_fecha_unique unique (instalacion_id, fecha)
);

create index ingresos_diarios_instalacion_fecha_idx
  on public.ingresos_diarios (instalacion_id, fecha desc);

create table public.ingresos_diarios_auditoria (
  id uuid primary key default gen_random_uuid(),
  ingreso_id uuid not null,
  instalacion_id uuid not null,
  fecha date not null,
  hombres integer not null,
  mujeres integer not null,
  registrado_por uuid not null,
  actualizado_por uuid not null,
  creado_at timestamptz not null,
  actualizado_at timestamptz not null,
  eliminado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  eliminado_at timestamptz not null default statement_timestamp()
);

comment on table public.ingresos_diarios is
  'Registro diario de ingresos de hombres y mujeres por instalación deportiva';
comment on table public.ingresos_diarios_auditoria is
  'Copia interna e inmutable de los reportes diarios de ingresos eliminados';

create or replace function control_ingresos.tiene_permiso(p_permiso text)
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
            and pagina_permiso.nombre = 'control diario de ingresos'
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

create or replace function control_ingresos.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_instalacion_id is not null
    and exists (
      select 1 from infraestructura.instalaciones_deportivas as destino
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
        and asignacion.fecha_fin is null
      join rrhh.plazas as plaza
        on plaza.id = asignacion.plaza_id
        and plaza.es_activo
      join infraestructura.instalaciones_deportivas as origen
        on origen.id = plaza.instalacion_id
        and origen.es_activo
      join infraestructura.instalaciones_deportivas as destino
        on destino.id = p_instalacion_id
        and destino.es_activo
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
$$;

create or replace function control_ingresos.instalaciones_disponibles()
returns table (id uuid, nombre_instalacion text, region text)
language sql
stable
security definer
set search_path = ''
as $$
  select instalacion.id, instalacion.nombre, region.nombre
  from infraestructura.instalaciones_deportivas as instalacion
  left join infraestructura.regiones as region on region.id = instalacion.region_id
  where instalacion.es_activo
    and control_ingresos.tiene_permiso('ver')
    and control_ingresos.instalacion_en_alcance(instalacion.id)
  order by region.nombre nulls last, instalacion.nombre;
$$;

create or replace function control_ingresos.validar_reporte()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fecha > (statement_timestamp() at time zone 'America/Guatemala')::date then
    raise exception 'No se permiten reportes con fecha futura';
  end if;

  if tg_op = 'UPDATE' then
    if new.instalacion_id <> old.instalacion_id or new.fecha <> old.fecha then
      raise exception 'La instalación y la fecha de un reporte no se pueden cambiar';
    end if;
    new.registrado_por := old.registrado_por;
    new.creado_at := old.creado_at;
  else
    new.registrado_por := auth.uid();
  end if;

  new.actualizado_por := auth.uid();
  new.actualizado_at := statement_timestamp();
  return new;
end;
$$;

create or replace function public.control_ingresos_instalaciones_disponibles()
returns table (id uuid, nombre_instalacion text, region text)
language sql
stable
set search_path = ''
as $$
  select disponibles.id, disponibles.nombre_instalacion, disponibles.region
  from control_ingresos.instalaciones_disponibles() as disponibles;
$$;

create trigger ingresos_diarios_validar_reporte
before insert or update on public.ingresos_diarios
for each row execute function control_ingresos.validar_reporte();

create or replace function control_ingresos.auditar_eliminacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.ingresos_diarios_auditoria (
    ingreso_id, instalacion_id, fecha, hombres, mujeres,
    registrado_por, actualizado_por, creado_at, actualizado_at, eliminado_por
  ) values (
    old.id, old.instalacion_id, old.fecha, old.hombres, old.mujeres,
    old.registrado_por, old.actualizado_por, old.creado_at, old.actualizado_at, auth.uid()
  );
  return old;
end;
$$;

create trigger ingresos_diarios_auditar_eliminacion
before delete on public.ingresos_diarios
for each row execute function control_ingresos.auditar_eliminacion();

alter table public.ingresos_diarios enable row level security;
alter table public.ingresos_diarios_auditoria enable row level security;

revoke all on table public.ingresos_diarios, public.ingresos_diarios_auditoria from public, anon, authenticated;
grant select, insert, update, delete on table public.ingresos_diarios to authenticated;
grant all on table public.ingresos_diarios_auditoria to service_role;

create policy ingresos_diarios_select on public.ingresos_diarios
  for select to authenticated
  using (
    (select control_ingresos.tiene_permiso('ver'))
    and control_ingresos.instalacion_en_alcance(instalacion_id)
  );

create policy ingresos_diarios_insert on public.ingresos_diarios
  for insert to authenticated
  with check (
    (select control_ingresos.tiene_permiso('editar'))
    and control_ingresos.instalacion_en_alcance(instalacion_id)
    and registrado_por = (select auth.uid())
    and actualizado_por = (select auth.uid())
  );

create policy ingresos_diarios_update on public.ingresos_diarios
  for update to authenticated
  using (
    (select control_ingresos.tiene_permiso('editar'))
    and control_ingresos.instalacion_en_alcance(instalacion_id)
  )
  with check (
    (select control_ingresos.tiene_permiso('editar'))
    and control_ingresos.instalacion_en_alcance(instalacion_id)
  );

create policy ingresos_diarios_delete on public.ingresos_diarios
  for delete to authenticated
  using (
    (select control_ingresos.tiene_permiso('eliminar'))
    and control_ingresos.instalacion_en_alcance(instalacion_id)
  );

revoke all on function control_ingresos.tiene_permiso(text) from public, anon;
revoke all on function control_ingresos.instalacion_en_alcance(uuid) from public, anon;
revoke all on function control_ingresos.instalaciones_disponibles() from public, anon;
revoke all on function control_ingresos.validar_reporte() from public, anon, authenticated;
revoke all on function control_ingresos.auditar_eliminacion() from public, anon, authenticated;
grant execute on function control_ingresos.tiene_permiso(text) to authenticated;
grant execute on function control_ingresos.instalacion_en_alcance(uuid) to authenticated;
grant execute on function control_ingresos.instalaciones_disponibles() to authenticated;

revoke all on function public.control_ingresos_instalaciones_disponibles() from public, anon;
grant execute on function public.control_ingresos_instalaciones_disponibles() to authenticated;

commit;

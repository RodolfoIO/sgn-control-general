begin;

insert into public.paginas (nombre)
values ('gestión de instalaciones')
on conflict (nombre) do nothing;

create schema if not exists infraestructura_privado;
revoke all on schema infraestructura_privado from public, anon;
grant usage on schema infraestructura_privado to authenticated;

create or replace function infraestructura_privado.tiene_permiso(p_permiso text)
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
          from autorizacion.acceso_paginas as acceso
          join public.paginas as pagina on pagina.id = acceso.pagina_id
          where acceso.rol_id = perfil.rol_id
            and acceso.area_id is not distinct from perfil.area_id
            and pagina.nombre = 'gestión de instalaciones'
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

create or replace function infraestructura_privado.instalacion_activa(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_instalacion_id is not null
    and exists (
      select 1
      from infraestructura.instalaciones_deportivas as instalacion
      where instalacion.id = p_instalacion_id
        and coalesce(instalacion.es_activo, true)
    );
$$;

revoke all on function infraestructura_privado.tiene_permiso(text) from public, anon;
revoke all on function infraestructura_privado.instalacion_activa(uuid) from public, anon;
grant execute on function infraestructura_privado.tiene_permiso(text) to authenticated;
grant execute on function infraestructura_privado.instalacion_activa(uuid) to authenticated;

alter table infraestructura.instalaciones_deportivas
  add column if not exists actualizado_por uuid,
  add column if not exists actualizado_at timestamptz;

create table if not exists infraestructura_privado.instalaciones_deportivas_auditoria (
  id uuid primary key default gen_random_uuid(),
  instalacion_id uuid not null,
  operacion text not null check (operacion in ('crear', 'editar', 'activar', 'desactivar')),
  datos_anteriores jsonb,
  datos_nuevos jsonb not null,
  cambiado_por uuid,
  cambiado_at timestamptz not null default statement_timestamp()
);

create index if not exists instalaciones_deportivas_auditoria_instalacion_idx
  on infraestructura_privado.instalaciones_deportivas_auditoria (instalacion_id, cambiado_at desc);

alter table infraestructura_privado.instalaciones_deportivas_auditoria enable row level security;
revoke all on table infraestructura_privado.instalaciones_deportivas_auditoria from public, anon, authenticated;

create or replace function infraestructura_privado.registrar_cambio_instalacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_operacion text;
begin
  new.actualizado_por := (select auth.uid());
  new.actualizado_at := statement_timestamp();

  if tg_op = 'INSERT' then
    v_operacion := 'crear';
  elsif (new.es_activo is distinct from old.es_activo) then
    v_operacion := case when coalesce(new.es_activo, false) then 'activar' else 'desactivar' end;
  else
    v_operacion := 'editar';
  end if;

  insert into infraestructura_privado.instalaciones_deportivas_auditoria (
    instalacion_id,
    operacion,
    datos_anteriores,
    datos_nuevos,
    cambiado_por,
    cambiado_at
  ) values (
    new.id,
    v_operacion,
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new),
    new.actualizado_por,
    new.actualizado_at
  );

  return new;
end;
$$;

revoke all on function infraestructura_privado.registrar_cambio_instalacion() from public, anon, authenticated;

drop trigger if exists instalaciones_deportivas_auditar_cambio on infraestructura.instalaciones_deportivas;
create trigger instalaciones_deportivas_auditar_cambio
before insert or update on infraestructura.instalaciones_deportivas
for each row execute function infraestructura_privado.registrar_cambio_instalacion();

create or replace view public.vw_instalaciones_gestion
with (security_invoker = false)
as
select
  instalacion.id,
  instalacion.nombre as nombre_instalacion,
  instalacion.direccion,
  instalacion.municipio,
  instalacion.departamento,
  instalacion.region_id,
  region.nombre as region,
  instalacion.tipo_instalacion_id,
  tipo.nombre as tipo_instalacion,
  instalacion.administrador,
  concat_ws(' ', administrador_colaborador.nombres, administrador_colaborador.apellidos) as encargado,
  administrador_contacto.telefono_encargado,
  coalesce(instalacion.areas_deportivas, '{}'::text[]) as areas_deportivas,
  instalacion.telefono_instalacion,
  coalesce(instalacion.es_activo, true) as es_activo,
  coalesce(instalacion.es_sede_regional, false) as es_sede_regional,
  instalacion.usufructo_inicio,
  instalacion.usufructo_fin,
  coalesce(instalacion.es_propiedad_cdag, false) as es_propiedad_cdag,
  instalacion.url_ubicacion,
  instalacion.url_imagen,
  instalacion.created_at,
  instalacion.actualizado_por,
  coalesce(
    nullif(concat_ws(' ', actualizador.nombres, actualizador.apellidos), ''),
    actualizador.correo_institucional
  ) as actualizado_por_nombre,
  instalacion.actualizado_at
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
  where plaza.id = instalacion.administrador_plaza_id
    and asignacion.fecha_fin is null
  order by asignacion.fecha_inicio desc nulls last, asignacion.id desc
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
left join public.vw_perfil as actualizador
  on actualizador.user_id = instalacion.actualizado_por
where infraestructura_privado.tiene_permiso('ver');

revoke all on public.vw_instalaciones_deportivas from public, anon, authenticated;
grant select on public.vw_instalaciones_deportivas to anon, authenticated;

revoke all on public.vw_instalaciones_gestion from public, anon, authenticated;
grant select on public.vw_instalaciones_gestion to authenticated;

alter table infraestructura.instalaciones_deportivas enable row level security;
revoke all on table infraestructura.instalaciones_deportivas from public, anon, authenticated;

drop policy if exists "Authenticated read access" on infraestructura.instalaciones_deportivas;
drop policy if exists "Public read access" on infraestructura.instalaciones_deportivas;
drop policy if exists "everyone can read" on infraestructura.instalaciones_deportivas;
drop policy if exists instalaciones_deny_anon_direct_access on infraestructura.instalaciones_deportivas;
drop policy if exists instalaciones_deny_authenticated_direct_access on infraestructura.instalaciones_deportivas;

create policy instalaciones_deny_anon_direct_access
on infraestructura.instalaciones_deportivas
for all
to anon
using (false)
with check (false);

create policy instalaciones_deny_authenticated_direct_access
on infraestructura.instalaciones_deportivas
for all
to authenticated
using (false)
with check (false);

create or replace function public.instalaciones_catalogos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not infraestructura_privado.tiene_permiso('ver') then
    raise exception using errcode = '42501', message = 'No tienes permiso para consultar las instalaciones.';
  end if;

  return jsonb_build_object(
    'regiones', coalesce((
      select jsonb_agg(jsonb_build_object('id', region.id, 'nombre', region.nombre) order by region.nombre)
      from infraestructura.regiones as region
    ), '[]'::jsonb),
    'tipos_instalacion', coalesce((
      select jsonb_agg(jsonb_build_object('id', tipo.id, 'nombre', tipo.nombre) order by tipo.nombre)
      from infraestructura.tipos_instalacion as tipo
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.instalaciones_guardar(
  p_id uuid,
  p_nombre text,
  p_direccion text,
  p_municipio text,
  p_departamento text,
  p_region_id uuid,
  p_tipo_instalacion_id uuid,
  p_administrador text,
  p_telefono_instalacion text,
  p_areas_deportivas text[],
  p_es_sede_regional boolean,
  p_usufructo_inicio date,
  p_usufructo_fin date,
  p_es_propiedad_cdag boolean,
  p_url_ubicacion text,
  p_url_imagen text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_nombre text;
  v_direccion text;
  v_municipio text;
  v_departamento text;
  v_administrador text;
  v_telefono_instalacion text;
  v_url_ubicacion text;
  v_url_imagen text;
  v_area text;
  v_areas text[] := '{}'::text[];
  v_guardado jsonb;
begin
  if not infraestructura_privado.tiene_permiso('editar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para guardar instalaciones.';
  end if;

  v_nombre := btrim(coalesce(p_nombre, ''));
  v_direccion := nullif(btrim(coalesce(p_direccion, '')), '');
  v_municipio := nullif(btrim(coalesce(p_municipio, '')), '');
  v_departamento := nullif(btrim(coalesce(p_departamento, '')), '');
  v_administrador := nullif(btrim(coalesce(p_administrador, '')), '');
  v_telefono_instalacion := nullif(btrim(coalesce(p_telefono_instalacion, '')), '');
  v_url_ubicacion := nullif(btrim(coalesce(p_url_ubicacion, '')), '');
  v_url_imagen := nullif(btrim(coalesce(p_url_imagen, '')), '');

  if length(v_nombre) < 2 or length(v_nombre) > 160 then
    raise exception using errcode = '22023', message = 'El nombre debe tener entre 2 y 160 caracteres.';
  end if;
  if length(coalesce(v_direccion, '')) > 500
    or length(coalesce(v_municipio, '')) > 120
    or length(coalesce(v_departamento, '')) > 120
    or length(coalesce(v_administrador, '')) > 200
    or length(coalesce(v_telefono_instalacion, '')) > 50 then
    raise exception using errcode = '22023', message = 'Uno de los campos excede la longitud permitida.';
  end if;
  if p_region_id is null or not exists (
    select 1 from infraestructura.regiones as region where region.id = p_region_id
  ) then
    raise exception using errcode = '22023', message = 'La región seleccionada no existe.';
  end if;
  if p_tipo_instalacion_id is null or not exists (
    select 1 from infraestructura.tipos_instalacion as tipo where tipo.id = p_tipo_instalacion_id
  ) then
    raise exception using errcode = '22023', message = 'El tipo de instalación seleccionado no existe.';
  end if;
  if p_usufructo_inicio is not null and p_usufructo_fin is not null
    and p_usufructo_fin < p_usufructo_inicio then
    raise exception using errcode = '22023', message = 'La fecha final de usufructo debe ser posterior a la inicial.';
  end if;
  if v_url_ubicacion is not null and v_url_ubicacion !~* '^https://[^[:space:]]+$' then
    raise exception using errcode = '22023', message = 'El enlace de ubicación debe ser una URL HTTPS válida.';
  end if;
  if v_url_imagen is not null and v_url_imagen !~* '^https://[^[:space:]]+$' then
    raise exception using errcode = '22023', message = 'El enlace de imagen debe ser una URL HTTPS válida.';
  end if;
  if length(coalesce(v_url_ubicacion, '')) > 2048 or length(coalesce(v_url_imagen, '')) > 2048 then
    raise exception using errcode = '22023', message = 'Los enlaces no pueden exceder 2048 caracteres.';
  end if;

  foreach v_area in array coalesce(p_areas_deportivas, '{}'::text[]) loop
    v_area := regexp_replace(btrim(coalesce(v_area, '')), '\s+', ' ', 'g');
    if v_area = '' then
      continue;
    end if;
    if length(v_area) > 80 then
      raise exception using errcode = '22023', message = 'Cada área deportiva puede tener máximo 80 caracteres.';
    end if;
    if not exists (
      select 1 from unnest(v_areas) as area_existente(valor)
      where lower(area_existente.valor) = lower(v_area)
    ) then
      v_areas := array_append(v_areas, v_area);
    end if;
  end loop;

  if cardinality(v_areas) > 50 then
    raise exception using errcode = '22023', message = 'No se pueden registrar más de 50 áreas deportivas.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'instalaciones:' || regexp_replace(lower(v_nombre), '\s+', ' ', 'g'),
      0
    )
  );

  if exists (
    select 1
    from infraestructura.instalaciones_deportivas as existente
    where regexp_replace(lower(btrim(existente.nombre)), '\s+', ' ', 'g')
      = regexp_replace(lower(v_nombre), '\s+', ' ', 'g')
      and existente.id is distinct from p_id
  ) then
    raise exception using errcode = '23505', message = 'Ya existe una instalación con ese nombre.';
  end if;

  if p_id is null then
    insert into infraestructura.instalaciones_deportivas (
      nombre,
      direccion,
      municipio,
      departamento,
      region_id,
      tipo_instalacion_id,
      administrador,
      telefono_instalacion,
      areas_deportivas,
      es_activo,
      es_sede_regional,
      usufructo_inicio,
      usufructo_fin,
      es_propiedad_cdag,
      url_ubicacion,
      url_imagen
    ) values (
      v_nombre,
      v_direccion,
      v_municipio,
      v_departamento,
      p_region_id,
      p_tipo_instalacion_id,
      v_administrador,
      v_telefono_instalacion,
      v_areas,
      true,
      coalesce(p_es_sede_regional, false),
      p_usufructo_inicio,
      p_usufructo_fin,
      coalesce(p_es_propiedad_cdag, false),
      v_url_ubicacion,
      v_url_imagen
    )
    returning id into v_id;
  else
    update infraestructura.instalaciones_deportivas
    set
      nombre = v_nombre,
      direccion = v_direccion,
      municipio = v_municipio,
      departamento = v_departamento,
      region_id = p_region_id,
      tipo_instalacion_id = p_tipo_instalacion_id,
      administrador = v_administrador,
      telefono_instalacion = v_telefono_instalacion,
      areas_deportivas = v_areas,
      es_sede_regional = coalesce(p_es_sede_regional, false),
      usufructo_inicio = p_usufructo_inicio,
      usufructo_fin = p_usufructo_fin,
      es_propiedad_cdag = coalesce(p_es_propiedad_cdag, false),
      url_ubicacion = v_url_ubicacion,
      url_imagen = v_url_imagen
    where id = p_id;

    if not found then
      raise exception using errcode = 'P0002', message = 'La instalación no existe.';
    end if;
  end if;

  select to_jsonb(instalacion) into v_guardado
  from infraestructura.instalaciones_deportivas as instalacion
  where instalacion.id = v_id;

  return v_guardado;
end;
$$;

create or replace function public.instalaciones_cambiar_estado(
  p_id uuid,
  p_es_activo boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_estado_anterior boolean;
  v_guardado jsonb;
begin
  if not infraestructura_privado.tiene_permiso('eliminar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para cambiar el estado de las instalaciones.';
  end if;
  if p_id is null or p_es_activo is null then
    raise exception using errcode = '22023', message = 'La instalación y el estado son obligatorios.';
  end if;

  select coalesce(instalacion.es_activo, true) into v_estado_anterior
  from infraestructura.instalaciones_deportivas as instalacion
  where instalacion.id = p_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'La instalación no existe.';
  end if;

  if v_estado_anterior is distinct from p_es_activo then
    update infraestructura.instalaciones_deportivas
    set es_activo = p_es_activo
    where id = p_id;
  end if;

  select to_jsonb(instalacion) into v_guardado
  from infraestructura.instalaciones_deportivas as instalacion
  where instalacion.id = p_id;

  return v_guardado;
end;
$$;

create or replace function infraestructura_privado.validar_instalacion_activa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
    or (tg_op = 'UPDATE' and new.instalacion_id is distinct from old.instalacion_id) then
    if not infraestructura_privado.instalacion_activa(new.instalacion_id) then
      raise exception using errcode = '23514', message = 'La instalación seleccionada está inactiva.';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function infraestructura_privado.validar_instalacion_activa() from public, anon, authenticated;

drop trigger if exists trabajos_programados_require_active_facility on public.trabajos_programados;
create trigger trabajos_programados_require_active_facility
before insert or update of instalacion_id on public.trabajos_programados
for each row execute function infraestructura_privado.validar_instalacion_activa();

drop trigger if exists informe_instalaciones_require_active_facility on visitas.informe_instalaciones;
create trigger informe_instalaciones_require_active_facility
before insert or update of instalacion_id on visitas.informe_instalaciones
for each row execute function infraestructura_privado.validar_instalacion_activa();

drop trigger if exists plazas_require_active_facility on rrhh.plazas;
create trigger plazas_require_active_facility
before insert or update of instalacion_id on rrhh.plazas
for each row execute function infraestructura_privado.validar_instalacion_activa();

revoke all on function public.instalaciones_catalogos() from public, anon;
revoke all on function public.instalaciones_guardar(uuid, text, text, text, text, uuid, uuid, text, text, text[], boolean, date, date, boolean, text, text) from public, anon;
revoke all on function public.instalaciones_cambiar_estado(uuid, boolean) from public, anon;

grant execute on function public.instalaciones_catalogos() to authenticated;
grant execute on function public.instalaciones_guardar(uuid, text, text, text, text, uuid, uuid, text, text, text[], boolean, date, date, boolean, text, text) to authenticated;
grant execute on function public.instalaciones_cambiar_estado(uuid, boolean) to authenticated;

comment on table infraestructura_privado.instalaciones_deportivas_auditoria is
  'Historial interno de altas, ediciones y cambios de estado de instalaciones deportivas.';
comment on function public.instalaciones_guardar is
  'Crea o actualiza la ficha administrativa de una instalación deportiva.';
comment on function public.instalaciones_cambiar_estado is
  'Activa o desactiva una instalación conservando sus datos e historial.';

notify pgrst, 'reload schema';

commit;

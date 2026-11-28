begin;

alter table public.trabajos_programados
  alter column fecha_inicio drop not null,
  alter column fecha_fin drop not null;

alter table public.trabajos_programados
  drop constraint trabajos_programados_fechas_validas,
  add constraint trabajos_programados_fechas_validas check (
    (fecha_inicio is null and fecha_fin is null)
    or (fecha_inicio is not null and fecha_fin is not null and fecha_fin >= fecha_inicio)
  );

drop index if exists public.trabajos_programados_estado_idx;
alter table public.trabajos_programados drop column estado;
alter table trabajos_privado.fechas_reales_auditoria
  drop column estado_anterior,
  drop column estado_nuevo;

drop function public.trabajos_guardar(uuid, text, uuid, date, date, text, text, uuid, text, text, text, boolean);

create or replace function public.trabajos_guardar(
  p_id uuid,
  p_region text,
  p_instalacion_id uuid,
  p_descripcion text,
  p_area_responsable text,
  p_supervisor_id uuid,
  p_tipo_referencia text,
  p_numero_referencia text,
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
  v_hay_traslape boolean := false;
begin
  if (select auth.uid()) is null
    or not trabajos_privado.tiene_permiso('editar')
    or not eventos_privado.instalacion_en_alcance(p_instalacion_id) then
    raise exception using errcode = '42501', message = 'No tienes permiso para registrar trabajos en esta instalación.';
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

    if v_anterior.fecha_inicio is not null and v_anterior.instalacion_id is distinct from p_instalacion_id then
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_instalacion_id::text, 0));
      select exists (
        select 1 from public.trabajos_programados as existente
        where existente.instalacion_id = p_instalacion_id
          and existente.id is distinct from p_id
          and existente.fecha_inicio <= v_anterior.fecha_fin
          and existente.fecha_fin >= v_anterior.fecha_inicio
        union all
        select 1 from eventos.registros as evento
        where evento.instalacion_id = p_instalacion_id
          and evento.fecha_inicio <= v_anterior.fecha_fin
          and evento.fecha_fin >= v_anterior.fecha_inicio
      ) into v_hay_traslape;
      if v_hay_traslape and not coalesce(p_forzar_traslape, false) then
        raise exception using errcode = '23P01', message = 'Hay trabajos o eventos programados en las fechas seleccionadas.';
      end if;
    end if;

    update public.trabajos_programados as trabajo
    set instalacion_id = p_instalacion_id,
        region = v_region,
        descripcion = btrim(p_descripcion),
        area_responsable = p_area_responsable,
        supervisor_id = p_supervisor_id,
        tipo_referencia = p_tipo_referencia,
        numero_referencia = btrim(p_numero_referencia),
        traslape_confirmado = case
          when v_anterior.instalacion_id is distinct from p_instalacion_id then v_hay_traslape
          else trabajo.traslape_confirmado
        end
    where trabajo.id = p_id
    returning * into v_guardado;
  else
    insert into public.trabajos_programados (
      instalacion_id, region, descripcion, area_responsable,
      supervisor_id, tipo_referencia, numero_referencia, traslape_confirmado
    ) values (
      p_instalacion_id, v_region, btrim(p_descripcion), p_area_responsable,
      p_supervisor_id, p_tipo_referencia, btrim(p_numero_referencia), false
    ) returning * into v_guardado;
  end if;

  return next v_guardado;
  return;
end;
$$;

create or replace function public.trabajos_actualizar_fechas_programadas(
  p_id uuid,
  p_fecha_inicio date,
  p_fecha_fin date,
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
  v_hay_traslape boolean;
begin
  if (select auth.uid()) is null
    or not trabajos_privado.tiene_permiso('editar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para programar fechas de este trabajo.';
  end if;

  if p_fecha_inicio is null or p_fecha_fin is null or p_fecha_fin < p_fecha_inicio then
    raise exception using errcode = '22023', message = 'Ingrese un rango de fechas válido.';
  end if;

  select * into v_anterior
  from public.trabajos_programados as trabajo
  where trabajo.id = p_id;

  if not found or not eventos_privado.instalacion_en_alcance(v_anterior.instalacion_id) then
    raise exception using errcode = '42501', message = 'No tienes acceso a este trabajo.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_anterior.instalacion_id::text, 0));

  select exists (
    select 1 from public.trabajos_programados as existente
    where existente.instalacion_id = v_anterior.instalacion_id
      and existente.id is distinct from p_id
      and existente.fecha_inicio <= p_fecha_fin
      and existente.fecha_fin >= p_fecha_inicio
    union all
    select 1 from eventos.registros as evento
    where evento.instalacion_id = v_anterior.instalacion_id
      and evento.fecha_inicio <= p_fecha_fin
      and evento.fecha_fin >= p_fecha_inicio
  ) into v_hay_traslape;

  if v_hay_traslape and not coalesce(p_forzar_traslape, false) then
    raise exception using errcode = '23P01', message = 'Hay trabajos o eventos programados en las fechas seleccionadas.';
  end if;

  update public.trabajos_programados as trabajo
  set fecha_inicio = p_fecha_inicio,
      fecha_fin = p_fecha_fin,
      traslape_confirmado = v_hay_traslape
  where trabajo.id = p_id
  returning * into v_guardado;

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

  insert into trabajos_privado.fechas_reales_auditoria (
    registro_id, fecha_real_inicio_anterior, fecha_real_inicio_nueva,
    fecha_real_fin_anterior, fecha_real_fin_nueva
  ) values (
    v_anterior.id, v_anterior.fecha_real_inicio, p_fecha_real_inicio,
    v_anterior.fecha_real_fin, p_fecha_real_fin
  );

  update public.trabajos_programados as trabajo
  set fecha_real_inicio = p_fecha_real_inicio,
      fecha_real_fin = p_fecha_real_fin
  where trabajo.id = p_id
  returning * into v_guardado;

  return next v_guardado;
  return;
end;
$$;

revoke all on function public.trabajos_guardar(uuid, text, uuid, text, text, uuid, text, text, boolean) from public, anon;
revoke all on function public.trabajos_actualizar_fechas_programadas(uuid, date, date, boolean) from public, anon;
revoke all on function public.trabajos_actualizar_fechas_reales(uuid, date, date) from public, anon;
grant execute on function public.trabajos_guardar(uuid, text, uuid, text, text, uuid, text, text, boolean) to authenticated;
grant execute on function public.trabajos_actualizar_fechas_programadas(uuid, date, date, boolean) to authenticated;
grant execute on function public.trabajos_actualizar_fechas_reales(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';

commit;

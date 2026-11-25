begin;

create or replace function trabajos_privado.tiene_alcance_global()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from autorizacion.perfil as perfil
    join autorizacion.roles as rol on rol.id = perfil.rol_id
    where perfil.user_id = (select auth.uid())
      and lower(btrim(rol.rol)) = 'heroe'
  )
  or exists (
    select 1
    from public.vw_perfil as perfil
    where perfil.user_id = (select auth.uid())
      and translate(
        lower(btrim(coalesce(perfil.region, ''))),
        'áéíóúüñ',
        'aeiouun'
      ) = 'oficinas centrales'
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
    join infraestructura.instalaciones_deportivas as instalacion
      on instalacion.id = plaza.instalacion_id
    join infraestructura.regiones as region
      on region.id = instalacion.region_id
    where perfil.user_id = (select auth.uid())
      and (
        translate(
          lower(btrim(coalesce(region.nombre, ''))),
          'áéíóúüñ',
          'aeiouun'
        ) = 'oficinas centrales'
        or translate(
          lower(btrim(coalesce(instalacion.nombre, ''))),
          'áéíóúüñ',
          'aeiouun'
        ) = 'palacio de los deportes'
      )
  );
$$;

create or replace function trabajos_privado.instalacion_en_alcance(
  p_instalacion_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_instalacion_id is not null
    and exists (
      select 1
      from infraestructura.instalaciones_deportivas as destino
      where destino.id = p_instalacion_id and destino.es_activo
    )
    and (
      trabajos_privado.tiene_alcance_global()
      or eventos_privado.instalacion_en_alcance(p_instalacion_id)
    );
$$;

drop policy if exists trabajos_programados_select on public.trabajos_programados;
create policy trabajos_programados_select on public.trabajos_programados
  for select to authenticated
  using (
    trabajos_privado.tiene_permiso('ver')
    and trabajos_privado.instalacion_en_alcance(instalacion_id)
  );

drop policy if exists trabajos_programados_delete on public.trabajos_programados;
create policy trabajos_programados_delete on public.trabajos_programados
  for delete to authenticated
  using (
    trabajos_privado.tiene_permiso('eliminar')
    and trabajos_privado.instalacion_en_alcance(instalacion_id)
  );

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
    or not trabajos_privado.instalacion_en_alcance(p_instalacion_id) then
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
    or not trabajos_privado.instalacion_en_alcance(p_instalacion_id) then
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

    if not found or not trabajos_privado.instalacion_en_alcance(v_anterior.instalacion_id) then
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

  if not found or not trabajos_privado.instalacion_en_alcance(v_anterior.instalacion_id) then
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

  if not found or not trabajos_privado.instalacion_en_alcance(v_anterior.instalacion_id) then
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

revoke all on function trabajos_privado.tiene_alcance_global() from public, anon;
revoke all on function trabajos_privado.instalacion_en_alcance(uuid) from public, anon;
grant execute on function trabajos_privado.tiene_alcance_global() to authenticated;
grant execute on function trabajos_privado.instalacion_en_alcance(uuid) to authenticated;

revoke all on function public.trabajos_traslapes(uuid, date, date, uuid) from public, anon;
revoke all on function public.trabajos_guardar(uuid, text, uuid, text, text, uuid, text, text, boolean) from public, anon;
revoke all on function public.trabajos_actualizar_fechas_programadas(uuid, date, date, boolean) from public, anon;
revoke all on function public.trabajos_actualizar_fechas_reales(uuid, date, date) from public, anon;
grant execute on function public.trabajos_traslapes(uuid, date, date, uuid) to authenticated;
grant execute on function public.trabajos_guardar(uuid, text, uuid, text, text, uuid, text, text, boolean) to authenticated;
grant execute on function public.trabajos_actualizar_fechas_programadas(uuid, date, date, boolean) to authenticated;
grant execute on function public.trabajos_actualizar_fechas_reales(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';

commit;

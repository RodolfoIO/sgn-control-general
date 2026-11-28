-- Corrige dos advertencias de tipado detectadas por Supabase db lint en las
-- funciones temporales de plazas.

begin;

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

commit;

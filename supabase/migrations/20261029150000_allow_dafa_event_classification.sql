begin;

alter table eventos.registros
  drop constraint if exists eventos_registros_medio_solicitud_check;

alter table eventos.registros
  add constraint eventos_registros_medio_solicitud_check check (
    medio_solicitud is null or medio_solicitud in (
      'Gerencia',
      'Localmente',
      'Solicitud por escrito',
      'Sistema de la DAFA'
    )
  );

create or replace function public.eventos_guardar_registro(
  p_id uuid,
  p_instalacion_id uuid,
  p_fecha_inicio date,
  p_fecha_fin date,
  p_hora_inicio time without time zone,
  p_hora_fin time without time zone,
  p_cantidad_personas integer,
  p_deporte_id smallint,
  p_tipo_evento_id smallint,
  p_tipo_entidad_id smallint,
  p_es_internacional boolean,
  p_nombre_evento text,
  p_medio_solicitud text default null,
  p_solicitud_dafa_id bigint default null,
  p_forzar_traslape boolean default false
)
returns setof eventos.registros
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anterior eventos.registros%rowtype;
  v_guardado eventos.registros%rowtype;
  v_hay_traslape boolean;
  v_solicitud_dafa eventos.solicitudes_dafa%rowtype;
begin
  if (select auth.uid()) is null
    or not eventos_privado.tiene_permiso('editar')
    or not eventos_privado.instalacion_en_alcance(p_instalacion_id) then
    raise exception using errcode = '42501', message = 'No tienes permiso para registrar eventos en esta instalación.';
  end if;

  if p_solicitud_dafa_id is null then
    if p_tipo_evento_id is null or p_tipo_entidad_id is null then
      raise exception using errcode = '22023', message = 'Selecciona el tipo de evento y el tipo de entidad.';
    end if;
    if p_medio_solicitud is null
      or p_medio_solicitud not in ('Gerencia', 'Localmente', 'Solicitud por escrito', 'Sistema de la DAFA') then
      raise exception using errcode = '22023', message = 'Selecciona el medio por el que se recibió la solicitud.';
    end if;
  else
    select * into v_solicitud_dafa
    from eventos.solicitudes_dafa
    where id = p_solicitud_dafa_id;

    if not found
      or v_solicitud_dafa."Estado" not in ('ATENDIDA TOTALMENTE', 'ATENDIDA PARCIALMENTE')
      or v_solicitud_dafa.instalacion_id <> p_instalacion_id
      or v_solicitud_dafa.fecha_inicio <> p_fecha_inicio
      or v_solicitud_dafa.fecha_fin <> p_fecha_fin then
      raise exception using errcode = '22023', message = 'La solicitud DAFA debe estar atendida y coincidir con la instalación y fechas vinculadas.';
    end if;
  end if;

  if p_id is not null then
    select * into v_anterior from eventos.registros where id = p_id;
    if not found or not eventos_privado.instalacion_en_alcance(v_anterior.instalacion_id) then
      raise exception using errcode = '42501', message = 'No tienes permiso para modificar este evento.';
    end if;

    if v_anterior.instalacion_id::text < p_instalacion_id::text then
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_anterior.instalacion_id::text, 0));
      if v_anterior.instalacion_id <> p_instalacion_id then
        perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_instalacion_id::text, 0));
      end if;
    else
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_instalacion_id::text, 0));
      if v_anterior.instalacion_id <> p_instalacion_id then
        perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_anterior.instalacion_id::text, 0));
      end if;
    end if;
  else
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_instalacion_id::text, 0));
  end if;

  select exists (
    select 1
    from eventos.registros as existente
    where existente.instalacion_id = p_instalacion_id
      and existente.id is distinct from p_id
      and pg_catalog.tsrange(
        existente.fecha_inicio + existente.hora_inicio,
        existente.fecha_fin + existente.hora_fin,
        '[)'
      ) && pg_catalog.tsrange(
        p_fecha_inicio + p_hora_inicio,
        p_fecha_fin + p_hora_fin,
        '[)'
      )
  ) into v_hay_traslape;

  if v_hay_traslape and not coalesce(p_forzar_traslape, false) then
    raise exception using errcode = '23P01', message = 'La instalación ya tiene un evento en ese horario.';
  end if;

  if p_id is null then
    insert into eventos.registros (
      instalacion_id, fecha_inicio, fecha_fin, hora_inicio, hora_fin,
      cantidad_personas, deporte_id, tipo_evento_id, tipo_entidad_id,
      es_internacional, nombre_evento, traslape_forzado, medio_solicitud, solicitud_dafa_id
    ) values (
      p_instalacion_id, p_fecha_inicio, p_fecha_fin, p_hora_inicio, p_hora_fin,
      p_cantidad_personas, p_deporte_id, p_tipo_evento_id, p_tipo_entidad_id,
      p_es_internacional, btrim(p_nombre_evento), v_hay_traslape, p_medio_solicitud, p_solicitud_dafa_id
    ) returning * into v_guardado;
  else
    update eventos.registros
    set instalacion_id = p_instalacion_id,
        fecha_inicio = p_fecha_inicio,
        fecha_fin = p_fecha_fin,
        hora_inicio = p_hora_inicio,
        hora_fin = p_hora_fin,
        cantidad_personas = p_cantidad_personas,
        deporte_id = p_deporte_id,
        tipo_evento_id = p_tipo_evento_id,
        tipo_entidad_id = p_tipo_entidad_id,
        es_internacional = p_es_internacional,
        nombre_evento = btrim(p_nombre_evento),
        traslape_forzado = v_hay_traslape,
        medio_solicitud = p_medio_solicitud,
        solicitud_dafa_id = p_solicitud_dafa_id
    where id = p_id
    returning * into v_guardado;
  end if;

  return next v_guardado;
  return;
end;
$$;

notify pgrst, 'reload schema';

commit;

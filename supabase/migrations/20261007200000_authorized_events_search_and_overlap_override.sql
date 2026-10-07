begin;

alter table eventos.registros
  drop constraint eventos_registros_sin_solapamiento,
  add column traslape_forzado boolean not null default false;

alter table eventos.registros_auditoria
  add column traslape_forzado boolean not null default false;

create or replace function eventos_privado.auditar_eliminacion_evento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into eventos.registros_auditoria (
    registro_id, instalacion_id, fecha_inicio, fecha_fin, hora_inicio, hora_fin,
    cantidad_personas, deporte_id, tipo_entidad, nombre_evento,
    registrado_por, actualizado_por, creado_at, actualizado_at,
    tipo_evento_id, es_internacional, tipo_entidad_id, traslape_forzado
  ) values (
    old.id, old.instalacion_id, old.fecha_inicio, old.fecha_fin, old.hora_inicio, old.hora_fin,
    old.cantidad_personas, old.deporte_id,
    (select entidad.nombre from eventos.tipos_entidad as entidad where entidad.id = old.tipo_entidad_id),
    old.nombre_evento, old.registrado_por, old.actualizado_por, old.creado_at, old.actualizado_at,
    old.tipo_evento_id, old.es_internacional, old.tipo_entidad_id, old.traslape_forzado
  );
  return old;
end;
$$;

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
begin
  if (select auth.uid()) is null
    or not eventos_privado.tiene_permiso('editar')
    or not eventos_privado.instalacion_en_alcance(p_instalacion_id) then
    raise exception using errcode = '42501', message = 'No tienes permiso para registrar eventos en esta instalación.';
  end if;

  if p_id is not null then
    select * into v_anterior
    from eventos.registros
    where id = p_id;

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
      es_internacional, nombre_evento, traslape_forzado
    ) values (
      p_instalacion_id, p_fecha_inicio, p_fecha_fin, p_hora_inicio, p_hora_fin,
      p_cantidad_personas, p_deporte_id, p_tipo_evento_id, p_tipo_entidad_id,
      p_es_internacional, btrim(p_nombre_evento), v_hay_traslape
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
        traslape_forzado = v_hay_traslape
    where id = p_id
    returning * into v_guardado;
  end if;

  return next v_guardado;
  return;
end;
$$;

revoke insert, update on table eventos.registros from authenticated;
revoke all on function public.eventos_guardar_registro(
  uuid, uuid, date, date, time without time zone, time without time zone,
  integer, smallint, smallint, smallint, boolean, text, boolean
) from public, anon;
grant execute on function public.eventos_guardar_registro(
  uuid, uuid, date, date, time without time zone, time without time zone,
  integer, smallint, smallint, smallint, boolean, text, boolean
) to authenticated;

notify pgrst, 'reload schema';

commit;

begin;

insert into eventos.tipos_entidad (nombre)
values ('Comité')
on conflict (lower(btrim(nombre))) do update set es_activo = true;

create table eventos.solicitudes_dafa (
  id bigint primary key,
  solicitud text not null,
  "Servicio" text,
  "Unidad Administrativa" text,
  "FADN" text not null,
  "Solicitante" text,
  "Estado" text not null check ("Estado" in (
    'ATENDIDA TOTALMENTE',
    'NO FACTIBLE DE ATENDER',
    'ATENDIDA PARCIALMENTE',
    'EN PROCESO'
  )),
  "Motivo NFA" text,
  "Observaciones" text,
  "Fecha ingreso UA" text,
  "Fecha proceso" text,
  "Fecha estado actual" text,
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  fecha_inicio date not null,
  fecha_fin date not null,
  registrado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  actualizado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp(),
  actualizado_at timestamptz not null default statement_timestamp(),
  constraint solicitudes_dafa_fechas_validas check (fecha_fin >= fecha_inicio)
);

create index solicitudes_dafa_instalacion_fechas_idx
  on eventos.solicitudes_dafa (instalacion_id, fecha_inicio, fecha_fin);
create index solicitudes_dafa_estado_idx
  on eventos.solicitudes_dafa ("Estado");

alter table eventos.registros
  add column medio_solicitud text,
  add column solicitud_dafa_id bigint references eventos.solicitudes_dafa(id) on delete restrict,
  add constraint eventos_registros_medio_solicitud_check check (
    medio_solicitud is null or medio_solicitud in ('Gerencia', 'Localmente', 'Solicitud por escrito')
  );

alter table eventos.registros_auditoria
  add column medio_solicitud text,
  add column solicitud_dafa_id bigint;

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
    tipo_evento_id, es_internacional, tipo_entidad_id, traslape_forzado,
    medio_solicitud, solicitud_dafa_id
  ) values (
    old.id, old.instalacion_id, old.fecha_inicio, old.fecha_fin, old.hora_inicio, old.hora_fin,
    old.cantidad_personas, old.deporte_id,
    (select entidad.nombre from eventos.tipos_entidad as entidad where entidad.id = old.tipo_entidad_id),
    old.nombre_evento, old.registrado_por, old.actualizado_por, old.creado_at, old.actualizado_at,
    old.tipo_evento_id, old.es_internacional, old.tipo_entidad_id, old.traslape_forzado,
    old.medio_solicitud, old.solicitud_dafa_id
  );
  return old;
end;
$$;

create unique index eventos_registros_solicitud_dafa_uidx
  on eventos.registros (solicitud_dafa_id)
  where solicitud_dafa_id is not null;

alter table eventos.solicitudes_dafa enable row level security;
revoke all on table eventos.solicitudes_dafa from public, anon, authenticated;
grant select, insert, update on table eventos.solicitudes_dafa to authenticated;

create policy solicitudes_dafa_select on eventos.solicitudes_dafa
  for select to authenticated
  using (
    eventos_privado.tiene_permiso('ver')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  );

create policy solicitudes_dafa_insert on eventos.solicitudes_dafa
  for insert to authenticated
  with check (
    eventos_privado.tiene_permiso('editar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
    and registrado_por = (select auth.uid())
    and actualizado_por = (select auth.uid())
  );

create policy solicitudes_dafa_update on eventos.solicitudes_dafa
  for update to authenticated
  using (
    eventos_privado.tiene_permiso('editar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  )
  with check (
    eventos_privado.tiene_permiso('editar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
    and actualizado_por = (select auth.uid())
  );

create or replace function eventos_privado.actualizar_solicitud_dafa()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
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

create trigger solicitudes_dafa_actualizar
before insert or update on eventos.solicitudes_dafa
for each row execute function eventos_privado.actualizar_solicitud_dafa();

revoke all on function eventos_privado.actualizar_solicitud_dafa() from public, anon, authenticated;

drop function public.eventos_guardar_registro(
  uuid, uuid, date, date, time without time zone, time without time zone,
  integer, smallint, smallint, smallint, boolean, text, boolean
);

create function public.eventos_guardar_registro(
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

  if p_solicitud_dafa_id is null and (
    p_medio_solicitud is null
    or p_medio_solicitud not in ('Gerencia', 'Localmente', 'Solicitud por escrito')
  ) then
    raise exception using errcode = '22023', message = 'Selecciona el medio por el que se recibió la solicitud.';
  end if;

  if p_solicitud_dafa_id is not null then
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

revoke all on function public.eventos_guardar_registro(
  uuid, uuid, date, date, time without time zone, time without time zone,
  integer, smallint, smallint, smallint, boolean, text, text, bigint, boolean
) from public, anon;
grant execute on function public.eventos_guardar_registro(
  uuid, uuid, date, date, time without time zone, time without time zone,
  integer, smallint, smallint, smallint, boolean, text, text, bigint, boolean
) to authenticated;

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
    or not (trabajos_privado.tiene_permiso('ver') or eventos_privado.tiene_permiso('ver'))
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

notify pgrst, 'reload schema';

commit;

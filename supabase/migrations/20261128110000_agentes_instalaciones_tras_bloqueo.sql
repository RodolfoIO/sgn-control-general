-- La migración 20261110130000 (gestión de instalaciones) revocó el acceso directo de
-- `authenticated` a `infraestructura.instalaciones_deportivas`. Las vistas `agentes.*` son
-- `security_invoker` y la leían directamente, así que toda consulta del asistente fallaba.
--
-- No se reabre la tabla: una vista privada, con permisos de su dueño, publica solo las
-- columnas que el asistente ya usaba (datos que `public.vw_instalaciones_deportivas` ya muestra
-- incluso a `anon`). El esquema no se expone en PostgREST y la RPC solo acepta `agentes.*`.
-- La RLS de inventario, ingresos y eventos sigue aplicando con la identidad de quien pregunta.

begin;

create schema if not exists agentes_privado;
revoke all on schema agentes_privado from public, anon;
grant usage on schema agentes_privado to authenticated;

create view agentes_privado.instalaciones
with (security_invoker = false) as
select
  id,
  nombre,
  region_id,
  tipo_instalacion_id,
  municipio,
  departamento,
  es_activo,
  es_sede_regional
from infraestructura.instalaciones_deportivas;

revoke all on table agentes_privado.instalaciones from public, anon, authenticated;
grant select on table agentes_privado.instalaciones to authenticated;

comment on view agentes_privado.instalaciones is
  'Columnas no sensibles de instalaciones para las vistas del asistente (D-027).';

create or replace view agentes.instalaciones
with (security_invoker = true) as
select
  i.nombre::text as instalacion,
  r.nombre::text as region,
  t.nombre::text as tipo_instalacion,
  i.municipio::text as municipio,
  i.departamento::text as departamento,
  i.es_activo as es_activa,
  i.es_sede_regional as es_sede_regional
from agentes_privado.instalaciones as i
left join infraestructura.regiones as r on r.id = i.region_id
left join infraestructura.tipos_instalacion as t on t.id = i.tipo_instalacion_id;

create or replace view agentes.inventario_bienes
with (security_invoker = true) as
select
  b.numero_inventario::text as numero_inventario,
  tb.nombre::text as tipo_bien,
  left(b.descripcion, 200)::text as descripcion,
  b.marca::text as marca,
  b.modelo::text as modelo,
  b.serie::text as serie,
  b.valor::numeric(14, 2) as valor,
  b.es_fungible as es_fungible,
  b.metodo_compra::text as metodo_compra,
  i.nombre::text as instalacion,
  r.nombre::text as region,
  (b.created_at at time zone 'America/Guatemala')::date as fecha_ingreso
from inventario.bienes as b
left join inventario.tipos_bien as tb on tb.id = b.tipo_bien_id
left join agentes_privado.instalaciones as i on i.id = b.instalacion_id
left join infraestructura.regiones as r on r.id = i.region_id;

create or replace view agentes.inventario_vales
with (security_invoker = true) as
select
  v.correlativo::text as correlativo,
  v.anio::integer as anio,
  v.estado::text as estado,
  v.fecha_traslado as fecha_traslado,
  v.fecha_recepcion_fisica as fecha_recepcion_fisica,
  v.fecha_entrega_inventario as fecha_entrega_inventario,
  (
    v.fecha_traslado is not null
    and v.fecha_recepcion_fisica is not null
    and v.fecha_entrega_inventario is not null
  ) as documentacion_completa,
  io.nombre::text as instalacion_origen,
  ro.nombre::text as region_origen,
  idest.nombre::text as instalacion_destino,
  rd.nombre::text as region_destino,
  (
    select count(*)::integer
    from inventario.vales_bienes as vb
    where vb.vale_id = v.id
  ) as cantidad_bienes
from inventario.vales_traslado as v
left join agentes_privado.instalaciones as io on io.id = v.origen_instalacion_id
left join infraestructura.regiones as ro on ro.id = io.region_id
left join agentes_privado.instalaciones as idest on idest.id = v.destino_instalacion_id
left join infraestructura.regiones as rd on rd.id = idest.region_id;

create or replace view agentes.inventario_mantenimientos
with (security_invoker = true) as
select
  b.numero_inventario::text as numero_inventario,
  tb.nombre::text as tipo_bien,
  i.nombre::text as instalacion,
  r.nombre::text as region,
  m.tipo::text as tipo,
  m.fecha_realizada as fecha_realizada,
  m.costo::numeric(14, 2) as costo,
  m.proveedor_taller::text as proveedor_taller,
  left(m.descripcion, 200)::text as descripcion
from inventario.mantenimientos_bien as m
join inventario.bienes as b on b.id = m.bien_id
left join inventario.tipos_bien as tb on tb.id = b.tipo_bien_id
left join agentes_privado.instalaciones as i on i.id = b.instalacion_id
left join infraestructura.regiones as r on r.id = i.region_id;

create or replace view agentes.ingresos_diarios
with (security_invoker = true) as
select
  d.fecha as fecha,
  i.nombre::text as instalacion,
  r.nombre::text as region,
  t.nombre::text as tipo_instalacion,
  d.hombres::integer as hombres,
  d.mujeres::integer as mujeres,
  (d.hombres + d.mujeres)::integer as total
from ingresos.ingresos_diarios as d
join agentes_privado.instalaciones as i on i.id = d.instalacion_id
left join infraestructura.regiones as r on r.id = i.region_id
left join infraestructura.tipos_instalacion as t on t.id = i.tipo_instalacion_id;

create or replace view agentes.ingresos_mensuales
with (security_invoker = true) as
select
  extract(year from d.fecha)::integer as anio,
  extract(month from d.fecha)::integer as mes,
  i.nombre::text as instalacion,
  r.nombre::text as region,
  sum(d.hombres)::bigint as hombres,
  sum(d.mujeres)::bigint as mujeres,
  sum(d.hombres + d.mujeres)::bigint as total,
  count(*)::integer as dias_con_registro
from ingresos.ingresos_diarios as d
join agentes_privado.instalaciones as i on i.id = d.instalacion_id
left join infraestructura.regiones as r on r.id = i.region_id
group by
  extract(year from d.fecha),
  extract(month from d.fecha),
  i.id,
  i.nombre,
  r.nombre;

create or replace view agentes.eventos_registros
with (security_invoker = true) as
select
  e.nombre_evento::text as nombre_evento,
  i.nombre::text as instalacion,
  r.nombre::text as region,
  e.fecha_inicio as fecha_inicio,
  e.fecha_fin as fecha_fin,
  e.hora_inicio as hora_inicio,
  e.hora_fin as hora_fin,
  e.cantidad_personas::integer as cantidad_personas,
  d.nombre::text as deporte,
  te.nombre::text as tipo_evento,
  ten.nombre::text as tipo_entidad,
  e.es_internacional as es_internacional,
  e.medio_solicitud::text as medio_solicitud,
  s.solicitud::text as solicitud_dafa
from eventos.registros as e
join agentes_privado.instalaciones as i on i.id = e.instalacion_id
left join infraestructura.regiones as r on r.id = i.region_id
left join eventos.deportes as d on d.id = e.deporte_id
left join eventos.tipos_evento as te on te.id = e.tipo_evento_id
left join eventos.tipos_entidad as ten on ten.id = e.tipo_entidad_id
left join eventos.solicitudes_dafa as s on s.id = e.solicitud_dafa_id;

create or replace view agentes.eventos_solicitudes_dafa
with (security_invoker = true) as
select
  s.solicitud::text as solicitud,
  s."Servicio"::text as servicio,
  s."FADN"::text as entidad,
  s."Estado"::text as estado,
  s."Motivo NFA"::text as motivo_no_factible,
  case
    when s."Fecha ingreso UA" ~ '^\d{4}-\d{2}-\d{2}$' then s."Fecha ingreso UA"::date
    when s."Fecha ingreso UA" ~ '^\d{2}/\d{2}/\d{4}$' then to_date(s."Fecha ingreso UA", 'DD/MM/YYYY')
  end as fecha_ingreso,
  case
    when s."Fecha estado actual" ~ '^\d{4}-\d{2}-\d{2}$' then s."Fecha estado actual"::date
    when s."Fecha estado actual" ~ '^\d{2}/\d{2}/\d{4}$' then to_date(s."Fecha estado actual", 'DD/MM/YYYY')
  end as fecha_estado_actual,
  i.nombre::text as instalacion,
  r.nombre::text as region,
  s.fecha_inicio as fecha_inicio,
  s.fecha_fin as fecha_fin,
  exists (
    select 1
    from eventos.registros as e
    where e.solicitud_dafa_id = s.id
  ) as tiene_evento
from eventos.solicitudes_dafa as s
left join agentes_privado.instalaciones as i on i.id = s.instalacion_id
left join infraestructura.regiones as r on r.id = i.region_id;

commit;

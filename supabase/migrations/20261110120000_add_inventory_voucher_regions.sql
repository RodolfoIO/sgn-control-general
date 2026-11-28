begin;

create or replace view public.vw_inventario_vales
with (security_invoker = true)
as
select
  vale.id,
  vale.anio,
  vale.numero,
  vale.correlativo,
  vale.origen_responsable_id,
  concat_ws(' ', responsable_origen.nombres, responsable_origen.apellidos) as origen_responsable,
  responsable_origen.puesto as origen_puesto,
  vale.origen_instalacion_id,
  instalacion_origen.nombre_instalacion as origen_instalacion,
  vale.destino_responsable_id,
  concat_ws(' ', responsable_destino.nombres, responsable_destino.apellidos) as destino_responsable,
  responsable_destino.puesto as destino_puesto,
  vale.destino_instalacion_id,
  instalacion_destino.nombre_instalacion as destino_instalacion,
  vale.fecha_traslado,
  vale.fecha_recepcion_fisica,
  vale.fecha_entrega_inventario,
  vale.enlace_onedrive,
  vale.observaciones,
  vale.estado,
  vale.creado_por,
  count(detalle.bien_id)::integer as cantidad_bienes,
  vale.created_at,
  vale.updated_at,
  string_agg(bien.numero_inventario, ' ' order by bien.numero_inventario) as numeros_inventario,
  vale.anulada_at as anulado_at,
  vale.anulada_por as anulado_por,
  vale.anulacion_motivo,
  nullif(concat_ws(' ', anulador.nombres, anulador.apellidos), '') as anulador_nombre,
  instalacion_origen.region as origen_region,
  instalacion_destino.region as destino_region
from inventario.vales_traslado as vale
left join inventario.vales_bienes as detalle on detalle.vale_id = vale.id
left join inventario.bienes as bien on bien.id = detalle.bien_id
left join public.vw_colaboradores as responsable_origen on responsable_origen.id = vale.origen_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_origen on instalacion_origen.id = vale.origen_instalacion_id
left join public.vw_colaboradores as responsable_destino on responsable_destino.id = vale.destino_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_destino on instalacion_destino.id = vale.destino_instalacion_id
left join public.vw_perfil as anulador on anulador.user_id = vale.anulada_por
where inventario.tiene_permiso('vales de inventario', 'ver')
group by
  vale.id,
  responsable_origen.nombres,
  responsable_origen.apellidos,
  responsable_origen.puesto,
  instalacion_origen.nombre_instalacion,
  instalacion_origen.region,
  responsable_destino.nombres,
  responsable_destino.apellidos,
  responsable_destino.puesto,
  instalacion_destino.nombre_instalacion,
  instalacion_destino.region,
  anulador.nombres,
  anulador.apellidos;

revoke all on public.vw_inventario_vales from anon;
grant select on public.vw_inventario_vales to authenticated;

notify pgrst, 'reload schema';

commit;

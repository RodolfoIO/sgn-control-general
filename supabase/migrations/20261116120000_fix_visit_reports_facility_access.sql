begin;

create or replace view public.vw_informe_instalacion_reporte
with (security_invoker = true)
as
select
  informe.id,
  informe.created_at as fecha_elaboracion,
  informe.viatico_id,
  informe.colaborador_id,
  colaborador.nombres,
  colaborador.apellidos,
  informe.justificacion,
  informe.anio,
  informe.fecha_inicio,
  informe.fecha_fin,
  informe.destino,
  coalesce((
    select json_agg(
      json_build_object(
        'id', informe_instalacion.id,
        'informe_id', informe_instalacion.informe_id,
        'instalacion_id', informe_instalacion.instalacion_id,
        'instalacion_nombre', instalacion.nombre_instalacion,
        'fecha_inicio', informe_instalacion.fecha_inicio,
        'fecha_fin', informe_instalacion.fecha_fin,
        'reportes', coalesce((
          select json_agg(
            json_build_object(
              'id', reporte.id,
              'informe_instalacion_id', reporte.informe_instalacion_id,
              'tipo_reporte', reporte.tipo_reporte,
              'prioridad', reporte.prioridad,
              'descripcion', reporte.descripcion,
              'estado', reporte.estado,
              'estado_actual', case
                when reporte.estado = 'finalizada' then 'finalizada'
                when coalesce(
                  reporte.fecha_fin,
                  informe_instalacion.fecha_fin,
                  informe.fecha_fin
                ) < (now() at time zone 'America/Guatemala')::date
                  then 'fuera de tiempo'
                else reporte.estado
              end,
              'observacion', reporte.observacion,
              'fecha_inicio', reporte.fecha_inicio,
              'fecha_fin', reporte.fecha_fin,
              'url_imagen', reporte.url_imagen,
              'url_imagen_despues', reporte.url_imagen_despues,
              'observacion_finalizado', reporte.observacion_finalizado,
              'updated_at', reporte.updated_at
            ) order by reporte.created_at
          )
          from visitas.reportes as reporte
          where reporte.informe_instalacion_id = informe_instalacion.id
        ), '[]'::json)
      ) order by informe_instalacion.created_at
    )
    from visitas.informe_instalaciones as informe_instalacion
    join public.vw_instalaciones_deportivas as instalacion
      on instalacion.id = informe_instalacion.instalacion_id
    where informe_instalacion.informe_id = informe.id
  ), '[]'::json) as informe_instalacion,
  coalesce((
    select round(
      count(*) filter (where reporte.estado = 'finalizada')::numeric
        / nullif(count(*), 0)::numeric,
      2
    ) * 100
    from visitas.reportes as reporte
    join visitas.informe_instalaciones as informe_instalacion
      on informe_instalacion.id = reporte.informe_instalacion_id
    where informe_instalacion.informe_id = informe.id
  ), 0::numeric) as porcentaje_avance,
  informe.es_confirmado
from visitas.informes as informe
left join rrhh.colaboradores as colaborador
  on colaborador.id = informe.colaborador_id;

create or replace view visitas.vw_informe_instalacion_reporte
with (security_invoker = true)
as
select
  informe.id,
  informe.created_at as fecha_elaboracion,
  informe.viatico_id,
  informe.colaborador_id,
  colaborador.nombres,
  colaborador.apellidos,
  informe.justificacion,
  informe.anio,
  informe.fecha_inicio,
  informe.fecha_fin,
  informe.destino,
  coalesce((
    select json_agg(
      json_build_object(
        'id', informe_instalacion.id,
        'informe_id', informe_instalacion.informe_id,
        'instalacion_id', informe_instalacion.instalacion_id,
        'instalacion_nombre', instalacion.nombre_instalacion,
        'fecha_inicio', informe_instalacion.fecha_inicio,
        'fecha_fin', informe_instalacion.fecha_fin,
        'reportes', coalesce((
          select json_agg(
            json_build_object(
              'id', reporte.id,
              'informe_instalacion_id', reporte.informe_instalacion_id,
              'tipo_reporte', reporte.tipo_reporte,
              'prioridad', reporte.prioridad,
              'descripcion', reporte.descripcion,
              'estado', reporte.estado,
              'estado_actual', case
                when reporte.estado = 'finalizada' then 'finalizada'
                when coalesce(
                  reporte.fecha_fin,
                  informe_instalacion.fecha_fin,
                  informe.fecha_fin
                ) < (now() at time zone 'America/Guatemala')::date
                  then 'fuera de tiempo'
                else reporte.estado
              end,
              'observacion', reporte.observacion,
              'fecha_inicio', reporte.fecha_inicio,
              'fecha_fin', reporte.fecha_fin,
              'url_imagen', reporte.url_imagen,
              'url_imagen_despues', reporte.url_imagen_despues,
              'observacion_finalizado', reporte.observacion_finalizado,
              'updated_at', reporte.updated_at
            ) order by reporte.created_at
          )
          from visitas.reportes as reporte
          where reporte.informe_instalacion_id = informe_instalacion.id
        ), '[]'::json)
      ) order by informe_instalacion.created_at
    )
    from visitas.informe_instalaciones as informe_instalacion
    join public.vw_instalaciones_deportivas as instalacion
      on instalacion.id = informe_instalacion.instalacion_id
    where informe_instalacion.informe_id = informe.id
  ), '[]'::json) as informe_instalacion
from visitas.informes as informe
left join rrhh.colaboradores as colaborador
  on colaborador.id = informe.colaborador_id;

revoke all privileges
  on table public.vw_informe_instalacion_reporte
  from public, anon, authenticated;

grant select
  on table public.vw_informe_instalacion_reporte
  to authenticated;

notify pgrst, 'reload schema';

commit;

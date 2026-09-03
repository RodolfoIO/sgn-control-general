-- Baseline histórico requerido por las migraciones de visitas posteriores.
-- Es idempotente para permitir reconstruir el entorno local sin alterar
-- instalaciones existentes que ya contienen estas relaciones.

create schema if not exists visitas;

create table if not exists visitas.informes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  viatico_id text,
  colaborador_id uuid references rrhh.colaboradores(id),
  anio text,
  fecha_inicio date,
  fecha_fin date,
  destino text[],
  justificacion text,
  es_confirmado boolean default false
);

create table if not exists visitas.informe_instalaciones (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  informe_id uuid not null references visitas.informes(id) on delete cascade,
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id),
  fecha_inicio date,
  fecha_fin date
);

create table if not exists visitas.reportes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  tipo_reporte text,
  descripcion text,
  fecha_inicio date,
  fecha_fin date,
  estado text default '',
  informe_instalacion_id uuid references visitas.informe_instalaciones(id) on delete cascade,
  observacion text,
  prioridad text,
  url_imagen text,
  url_imagen_despues text,
  updated_at timestamptz,
  observacion_finalizado text
);

create or replace view public.vw_informe_instalacion as
select
  informe_instalacion.id,
  informe_instalacion.informe_id,
  informe_instalacion.fecha_inicio,
  informe_instalacion.fecha_fin,
  informe_instalacion.instalacion_id,
  instalacion.nombre as instalacion_nombre
from visitas.informe_instalaciones as informe_instalacion
left join infraestructura.instalaciones_deportivas as instalacion
  on instalacion.id = informe_instalacion.instalacion_id;

create or replace view public.vw_informe_instalacion_reporte as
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
        'instalacion_nombre', instalacion.nombre,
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
              'observacion', reporte.observacion,
              'fecha_inicio', reporte.fecha_inicio,
              'fecha_fin', reporte.fecha_fin,
              'url_imagen', reporte.url_imagen
            ) order by reporte.created_at
          )
          from visitas.reportes as reporte
          where reporte.informe_instalacion_id = informe_instalacion.id
        ), '[]'::json)
      ) order by informe_instalacion.created_at
    )
    from visitas.informe_instalaciones as informe_instalacion
    join infraestructura.instalaciones_deportivas as instalacion
      on instalacion.id = informe_instalacion.instalacion_id
    where informe_instalacion.informe_id = informe.id
  ), '[]'::json) as informe_instalacion,
  coalesce((
    select round(
      count(*) filter (where reporte.estado = 'finalizada')::numeric
        / nullif(count(*), 0)::numeric,
      4
    )
    from visitas.reportes as reporte
    join visitas.informe_instalaciones as informe_instalacion
      on informe_instalacion.id = reporte.informe_instalacion_id
    where informe_instalacion.informe_id = informe.id
  ), 0::numeric) as porcentaje_avance,
  informe.es_confirmado
from visitas.informes as informe
left join rrhh.colaboradores as colaborador on colaborador.id = informe.colaborador_id;

create or replace view public.vw_informe_visitas as
select
  informe.id,
  informe.created_at as fecha_elaboracion,
  informe.viatico_id,
  informe.anio,
  informe.colaborador_id,
  informe.fecha_inicio,
  informe.fecha_fin,
  informe.destino,
  colaborador.nombres,
  colaborador.apellidos,
  informe.justificacion
from visitas.informes as informe
left join rrhh.colaboradores as colaborador on colaborador.id = informe.colaborador_id;

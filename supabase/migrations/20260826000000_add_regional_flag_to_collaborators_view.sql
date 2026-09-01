-- Expone la condición regional de la plaza activa en la vista de colaboradores.
-- La columna se agrega al final para conservar el orden de las columnas existentes.
create or replace view public.vw_colaboradores as
select
    c.id,
    c.nombres,
    c.apellidos,
    c.fecha_nacimiento,
    c.lugar_nacimiento,
    c.estado_civil,
    c.es_femenino,
    c.dpi,
    c.nit,
    c.es_activo,
    plaza_actual.puesto,
    plaza_actual.instalacion,
    plaza_actual.instalacion_id,
    plaza_actual.colaborador_plaza_id,
    plaza_actual.renglon,
    (
        select row_to_json(ct.*)
        from rrhh.contacto as ct
        where ct.colaborador_id = c.id
        limit 1
    ) as contacto,
    (
        select coalesce(json_agg(ce.*), '[]'::json)
        from rrhh.contacto_emergencia as ce
        where ce.colaborador_id = c.id
    ) as contactos_emergencia,
    (
        select coalesce(json_agg(ia.*), '[]'::json)
        from rrhh.informacion_academica as ia
        where ia.colaborador_id = c.id
    ) as informacion_academica,
    (
        select coalesce(
            json_agg(
                json_build_object(
                    'id', cp_hist.id,
                    'plaza_id', cp_hist.plaza_id,
                    'fecha_inicio', cp_hist.fecha_inicio,
                    'fecha_fin', cp_hist.fecha_fin,
                    'puesto', puesto_hist.nombre,
                    'instalacion', inst_hist.nombre,
                    'instalacion_id', inst_hist.id
                )
                order by cp_hist.fecha_inicio desc
            ),
            '[]'::json
        )
        from rrhh.colaborador_plaza as cp_hist
        left join rrhh.plazas as p_hist on p_hist.id = cp_hist.plaza_id
        left join rrhh.puestos as puesto_hist on puesto_hist.id = p_hist.puesto_id
        left join infraestructura.instalaciones_deportivas as inst_hist
            on inst_hist.id = p_hist.instalacion_id
        where cp_hist.colaborador_id = c.id
    ) as historial_plazas,
    (
        select coalesce(json_agg(hc.*), '[]'::json)
        from rrhh.hijos_colaborador as hc
        where hc.colaborador_id = c.id
    ) as hijos_colaborador,
    plaza_actual.es_regional
from rrhh.colaboradores as c
left join lateral (
    select
        pu.nombre as puesto,
        cp.id as colaborador_plaza_id,
        inst.nombre as instalacion,
        inst.id as instalacion_id,
        r.renglon,
        p.es_regional
    from rrhh.colaborador_plaza as cp
    join rrhh.plazas as p on p.id = cp.plaza_id
    join rrhh.renglones as r on r.id = cp.renglon_id
    join rrhh.puestos as pu on pu.id = p.puesto_id
    join infraestructura.instalaciones_deportivas as inst
        on inst.id = p.instalacion_id
    where cp.colaborador_id = c.id
      and cp.fecha_fin is null
      and p.es_activo = true
    order by cp.fecha_inicio desc
    limit 1
) as plaza_actual on true;

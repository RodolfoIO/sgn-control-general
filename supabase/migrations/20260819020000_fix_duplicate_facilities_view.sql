-- Garantiza una fila por instalación. Las relaciones de asignaciones,
-- contactos y nombres externos pueden contener más de una fila y, con joins
-- directos, multiplicaban los resultados de la vista.

create or replace view public.vw_instalaciones_deportivas
with (security_invoker = false)
as
select
    i.id as id,
    i.nombre as nombre_instalacion,
    i.direccion as direccion,
    i.municipio as municipio,
    i.departamento as departamento,
    r.nombre as region,
    it.nombre as tipo_instalacion,
    i.administrador as administrador,
    concat_ws(
        ' ',
        admin_col.nombres,
        admin_col.apellidos
    ) as encargado,
    admin_contacto.telefono_encargado,
    i.areas_deportivas as areas_deportivas,
    i.telefono_instalacion as telefono_instalacion,
    i.es_activo as es_activo,
    i.es_sede_regional as es_sede_regional,
    i.usufructo_inicio as usufructo_inicio,
    i.usufructo_fin as usufructo_fin,
    i.es_propiedad_cdag as es_propiedad_cdag,
    i.url_ubicacion as url_ubicacion,
    director_col.id as director_colaborador_id,
    i.url_imagen,
    nombre_ext.nombre_ticket
from infraestructura.instalaciones_deportivas as i
left join infraestructura.regiones as r
    on r.id = i.region_id
left join infraestructura.tipos_instalacion as it
    on it.id = i.tipo_instalacion_id

-- Si por inconsistencias existen varias asignaciones activas, se utiliza la
-- más reciente sin multiplicar la instalación.
left join lateral (
    select cp.colaborador_id
    from rrhh.plazas as p
    join rrhh.colaborador_plaza as cp
        on cp.plaza_id = p.id
    where p.id = r.responsable_plaza_id
      and cp.fecha_fin is null
    order by cp.fecha_inicio desc nulls last, cp.id desc
    limit 1
) as director_asignacion on true
left join rrhh.colaboradores as director_col
    on director_col.id = director_asignacion.colaborador_id

left join lateral (
    select admin_cp.colaborador_id
    from rrhh.plazas as admin_plaza
    join rrhh.colaborador_plaza as admin_cp
        on admin_cp.plaza_id = admin_plaza.id
    where admin_plaza.id = i.administrador_plaza_id
      and admin_cp.fecha_fin is null
    order by admin_cp.fecha_inicio desc nulls last, admin_cp.id desc
    limit 1
) as admin_asignacion on true
left join rrhh.colaboradores as admin_col
    on admin_col.id = admin_asignacion.colaborador_id

-- Contacto y nombres externos se consolidan a un único valor para impedir
-- relaciones uno-a-muchos en el resultado final.
left join lateral (
    select coalesce(
        max(nullif(trim(contacto.telefono_institucional), '')),
        max(nullif(trim(contacto.telefono_personal), ''))
    ) as telefono_encargado
    from rrhh.contacto as contacto
    where contacto.colaborador_id = admin_col.id
) as admin_contacto on true
left join lateral (
    select max(nombre.nombre_ticket) as nombre_ticket
    from infraestructura.nombres_externos as nombre
    where nombre.instalacion_id = i.id
) as nombre_ext on true;

grant select on public.vw_instalaciones_deportivas to authenticated;

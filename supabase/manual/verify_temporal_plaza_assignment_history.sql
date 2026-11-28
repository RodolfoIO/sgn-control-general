-- Consultas de solo lectura para validar el historial temporal de plazas
-- después de aplicar la migración 20261123120000.

-- 1. Rangos inválidos.
select id, colaborador_id, plaza_id, fecha_inicio, fecha_fin
from rrhh.colaborador_plaza
where fecha_fin is not null
  and fecha_fin < fecha_inicio;

-- 2. Colaboradores con más de una plaza vigente en la fecha actual.
select
  colaborador_id,
  count(*) as asignaciones_vigentes,
  array_agg(id order by fecha_inicio) as asignaciones
from rrhh.colaborador_plaza
where cancelada_en is null
  and fecha_inicio <= rrhh.fecha_actual()
  and (fecha_fin is null or fecha_fin >= rrhh.fecha_actual())
group by colaborador_id
having count(*) > 1;

-- 3. Plazas con más de un ocupante vigente en la fecha actual.
select
  plaza_id,
  count(*) as ocupantes_vigentes,
  array_agg(id order by fecha_inicio) as asignaciones
from rrhh.colaborador_plaza
where cancelada_en is null
  and fecha_inicio <= rrhh.fecha_actual()
  and (fecha_fin is null or fecha_fin >= rrhh.fecha_actual())
group by plaza_id
having count(*) > 1;


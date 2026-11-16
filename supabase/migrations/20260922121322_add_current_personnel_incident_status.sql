-- Estado de ausencia vigente para el listado, perfil y reportes de Personal.
-- La función es security invoker: la política RLS existente conserva el alcance
-- territorial y el permiso de incidencias laborales para cada fila devuelta.

create or replace function public.personal_listar_incidencias_vigentes(
  p_fecha_consulta date default current_date,
  p_hora_consulta time without time zone default localtime
)
returns table (
  colaborador_id uuid,
  tipo text,
  fecha_inicio date,
  fecha_fin date,
  hora_inicio time without time zone,
  hora_fin time without time zone,
  detalle text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with vigentes as (
    select
      incidencia.*,
      row_number() over (
        partition by incidencia.colaborador_id
        order by
          case incidencia.tipo
            when 'suspension_laboral' then 1
            when 'suspension_medica' then 2
            when 'licencia' then 3
            when 'vacaciones' then 4
            when 'permiso' then 5
            when 'falta_sin_justificacion' then 6
          end,
          incidencia.fecha_inicio desc,
          incidencia.created_at desc
      ) as prioridad
    from rrhh.incidencias_laborales as incidencia
    where incidencia.anulado_at is null
      and (
        case
          when incidencia.tipo = 'permiso'
            and incidencia.hora_inicio is not null
            and incidencia.hora_fin is not null
          then
            (incidencia.fecha_inicio + incidencia.hora_inicio)
              <= (p_fecha_consulta + p_hora_consulta)
            and (incidencia.fecha_fin + incidencia.hora_fin)
              >= (p_fecha_consulta + p_hora_consulta)
          else
            incidencia.fecha_inicio <= p_fecha_consulta
            and incidencia.fecha_fin >= p_fecha_consulta
        end
      )
  )
  select
    colaborador_id,
    tipo,
    fecha_inicio,
    fecha_fin,
    hora_inicio,
    hora_fin,
    detalle
  from vigentes
  where prioridad = 1
  order by fecha_inicio, colaborador_id;
$$;

revoke all on function public.personal_listar_incidencias_vigentes(
  date,
  time without time zone
) from public, anon;

grant execute on function public.personal_listar_incidencias_vigentes(
  date,
  time without time zone
) to authenticated;

notify pgrst, 'reload schema';

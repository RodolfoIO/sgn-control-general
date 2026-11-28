begin;

create or replace function public.control_ingresos_reportes_mes(
  p_instalacion_id uuid,
  p_desde date,
  p_hasta date
)
returns table (
  id uuid,
  instalacion_id uuid,
  fecha date,
  hombres integer,
  mujeres integer,
  registrado_por uuid,
  actualizado_por uuid,
  creado_at timestamptz,
  actualizado_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    reporte.id,
    reporte.instalacion_id,
    reporte.fecha,
    reporte.hombres,
    reporte.mujeres,
    reporte.registrado_por,
    reporte.actualizado_por,
    reporte.creado_at,
    reporte.actualizado_at
  from ingresos.ingresos_diarios as reporte
  where reporte.instalacion_id = p_instalacion_id
    and reporte.fecha between p_desde and p_hasta
  order by reporte.fecha;
$$;

create or replace function public.control_ingresos_crear_reporte(
  p_instalacion_id uuid,
  p_fecha date,
  p_hombres integer,
  p_mujeres integer
)
returns table (
  id uuid,
  instalacion_id uuid,
  fecha date,
  hombres integer,
  mujeres integer,
  registrado_por uuid,
  actualizado_por uuid,
  creado_at timestamptz,
  actualizado_at timestamptz
)
language sql
security invoker
set search_path = ''
as $$
  insert into ingresos.ingresos_diarios (instalacion_id, fecha, hombres, mujeres)
  values (p_instalacion_id, p_fecha, p_hombres, p_mujeres)
  returning id, instalacion_id, fecha, hombres, mujeres,
    registrado_por, actualizado_por, creado_at, actualizado_at;
$$;

create or replace function public.control_ingresos_actualizar_reporte(
  p_id uuid,
  p_hombres integer,
  p_mujeres integer
)
returns table (
  id uuid,
  instalacion_id uuid,
  fecha date,
  hombres integer,
  mujeres integer,
  registrado_por uuid,
  actualizado_por uuid,
  creado_at timestamptz,
  actualizado_at timestamptz
)
language sql
security invoker
set search_path = ''
as $$
  update ingresos.ingresos_diarios as reporte
  set hombres = p_hombres, mujeres = p_mujeres
  where reporte.id = p_id
  returning reporte.id, reporte.instalacion_id, reporte.fecha,
    reporte.hombres, reporte.mujeres, reporte.registrado_por,
    reporte.actualizado_por, reporte.creado_at, reporte.actualizado_at;
$$;

create or replace function public.control_ingresos_eliminar_reporte(p_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  filas_eliminadas integer;
begin
  delete from ingresos.ingresos_diarios where id = p_id;
  get diagnostics filas_eliminadas = row_count;
  return filas_eliminadas = 1;
end;
$$;

revoke all on function public.control_ingresos_reportes_mes(uuid, date, date) from public, anon;
revoke all on function public.control_ingresos_crear_reporte(uuid, date, integer, integer) from public, anon;
revoke all on function public.control_ingresos_actualizar_reporte(uuid, integer, integer) from public, anon;
revoke all on function public.control_ingresos_eliminar_reporte(uuid) from public, anon;
grant execute on function public.control_ingresos_reportes_mes(uuid, date, date) to authenticated;
grant execute on function public.control_ingresos_crear_reporte(uuid, date, integer, integer) to authenticated;
grant execute on function public.control_ingresos_actualizar_reporte(uuid, integer, integer) to authenticated;
grant execute on function public.control_ingresos_eliminar_reporte(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;

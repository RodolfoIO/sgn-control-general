-- Permite a anon consultar vw_instalaciones_deportivas en la página pública.
-- La vista recreada en 20261123120000 usa rrhh.fecha_actual() para resolver
-- asignaciones vigentes; esa migración revocó EXECUTE a anon/public.
begin;

grant execute on function rrhh.fecha_actual() to anon;

commit;

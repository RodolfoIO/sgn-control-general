begin;

create schema if not exists ingresos;
revoke all on schema ingresos from public, anon;
grant usage on schema ingresos to authenticated, service_role;

alter table public.ingresos_diarios set schema ingresos;
alter table public.ingresos_diarios_auditoria set schema ingresos;

grant select, insert, update, delete on table ingresos.ingresos_diarios to authenticated;
grant all on table ingresos.ingresos_diarios_auditoria to service_role;

create or replace function control_ingresos.auditar_eliminacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into ingresos.ingresos_diarios_auditoria (
    ingreso_id, instalacion_id, fecha, hombres, mujeres,
    registrado_por, actualizado_por, creado_at, actualizado_at, eliminado_por
  ) values (
    old.id, old.instalacion_id, old.fecha, old.hombres, old.mujeres,
    old.registrado_por, old.actualizado_por, old.creado_at, old.actualizado_at, auth.uid()
  );
  return old;
end;
$$;

notify pgrst, 'reload schema';

commit;

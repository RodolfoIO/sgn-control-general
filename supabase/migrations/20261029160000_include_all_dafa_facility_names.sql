begin;

create or replace view public.vw_instalaciones_dafa_names as
select
  nombre.instalacion_id,
  nombre.nombre_dafa
from infraestructura.nombres_externos as nombre
where nullif(btrim(nombre.nombre_dafa), '') is not null;

revoke all on public.vw_instalaciones_dafa_names from public, anon;
grant select on public.vw_instalaciones_dafa_names to authenticated;

comment on view public.vw_instalaciones_dafa_names is
  'Nombres DAFA externos vinculados a instalaciones deportivas, activos o inactivos.';

notify pgrst, 'reload schema';

commit;

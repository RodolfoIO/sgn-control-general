begin;

alter table infraestructura.nombres_externos
  add column if not exists nombre_dafa text;

create or replace view public.vw_instalaciones_dafa_names as
select
  nombre.instalacion_id,
  nombre.nombre_dafa
from infraestructura.nombres_externos as nombre
join infraestructura.instalaciones_deportivas as instalacion
  on instalacion.id = nombre.instalacion_id
  and instalacion.es_activo
where nullif(btrim(nombre.nombre_dafa), '') is not null;

revoke all on public.vw_instalaciones_dafa_names from public, anon;
grant select on public.vw_instalaciones_dafa_names to authenticated;

comment on view public.vw_instalaciones_dafa_names is
  'Nombres DAFA externos vinculados a instalaciones deportivas activas.';

notify pgrst, 'reload schema';

commit;

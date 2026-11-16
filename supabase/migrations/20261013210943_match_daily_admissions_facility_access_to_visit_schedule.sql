begin;

create or replace function control_ingresos.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_instalacion_id is not null
    and exists (
      select 1
      from infraestructura.instalaciones_deportivas as instalacion
      where instalacion.id = p_instalacion_id
        and instalacion.es_activo
    )
    and eventos_privado.instalacion_en_alcance(p_instalacion_id);
$$;

notify pgrst, 'reload schema';

commit;

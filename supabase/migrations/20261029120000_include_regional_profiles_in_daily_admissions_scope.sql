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
      from infraestructura.instalaciones_deportivas as destino
      where destino.id = p_instalacion_id
        and destino.es_activo
    )
    and (
      eventos_privado.instalacion_en_alcance(p_instalacion_id)
      or exists (
        select 1
        from public.vw_perfil as perfil
        join infraestructura.regiones as region
          on region.nombre = perfil.region
        join infraestructura.instalaciones_deportivas as destino
          on destino.id = p_instalacion_id
          and destino.region_id = region.id
        where perfil.user_id = (select auth.uid())
          and coalesce(perfil.es_regional, false)
      )
    );
$$;

notify pgrst, 'reload schema';

commit;

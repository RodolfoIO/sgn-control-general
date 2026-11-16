begin;

create or replace function eventos_privado.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_perfil record;
  v_rol text;
  v_instalacion text;
  v_nombre_completo text;
  v_nombre_inverso text;
  v_es_regional boolean;
begin
  if p_instalacion_id is null then
    return false;
  end if;

  select perfil.* into v_perfil
  from public.vw_perfil as perfil
  where perfil.user_id = (select auth.uid());

  if not found then
    return false;
  end if;

  v_rol := translate(lower(btrim(coalesce(v_perfil.rol, ''))), 'áéíóúüñ', 'aeiouun');
  v_instalacion := translate(lower(btrim(coalesce(v_perfil.instalacion, ''))), 'áéíóúüñ', 'aeiouun');
  v_nombre_completo := translate(lower(btrim(concat_ws(' ', v_perfil.nombres, v_perfil.apellidos))), 'áéíóúüñ', 'aeiouun');
  v_nombre_inverso := translate(lower(btrim(concat_ws(' ', v_perfil.apellidos, v_perfil.nombres))), 'áéíóúüñ', 'aeiouun');
  v_es_regional := coalesce(v_perfil.es_regional, false) or position('director regional' in v_rol) > 0;

  if v_rol = 'heroe'
    or position('coordinador' in v_rol) > 0
    or v_instalacion = 'palacio de los deportes'
    or exists (
      select 1
      from public.vw_instalaciones_deportivas as asignada
      where (asignada.id::text = v_perfil.instalacion
          or translate(lower(btrim(coalesce(asignada.nombre_instalacion, ''))), 'áéíóúüñ', 'aeiouun') = v_instalacion)
        and translate(lower(btrim(coalesce(asignada.nombre_instalacion, ''))), 'áéíóúüñ', 'aeiouun') = 'palacio de los deportes'
    ) then
    return exists (
      select 1 from public.vw_instalaciones_deportivas as instalacion
      where instalacion.id = p_instalacion_id
    );
  end if;

  if exists (
    select 1
    from public.vw_instalaciones_deportivas as instalacion
    where instalacion.id = p_instalacion_id
      and (
        instalacion.director_colaborador_id = v_perfil.colaborador_id
        or instalacion.id::text = v_perfil.instalacion
        or translate(lower(btrim(coalesce(instalacion.nombre_instalacion, ''))), 'áéíóúüñ', 'aeiouun') = v_instalacion
        or translate(lower(btrim(coalesce(instalacion.administrador, ''))), 'áéíóúüñ', 'aeiouun') in (v_nombre_completo, v_nombre_inverso)
      )
  ) then
    return true;
  end if;

  if v_es_regional then
    return exists (
      select 1
      from public.vw_instalaciones_deportivas as destino
      where destino.id = p_instalacion_id
        and destino.region is not null
        and exists (
          select 1
          from public.vw_instalaciones_deportivas as asignada
          where asignada.region = destino.region
            and (
              asignada.director_colaborador_id = v_perfil.colaborador_id
              or asignada.id::text = v_perfil.instalacion
              or translate(lower(btrim(coalesce(asignada.nombre_instalacion, ''))), 'áéíóúüñ', 'aeiouun') = v_instalacion
              or translate(lower(btrim(coalesce(asignada.administrador, ''))), 'áéíóúüñ', 'aeiouun') in (v_nombre_completo, v_nombre_inverso)
            )
        )
    );
  end if;

  return false;
end;
$$;

create or replace function eventos_privado.instalaciones_disponibles()
returns table (id uuid, nombre_instalacion text, region text)
language sql
stable
security definer
set search_path = ''
as $$
  select instalacion.id, instalacion.nombre_instalacion, instalacion.region
  from public.vw_instalaciones_deportivas as instalacion
  where eventos_privado.tiene_permiso('ver')
    and eventos_privado.instalacion_en_alcance(instalacion.id)
  order by instalacion.region nulls last, instalacion.nombre_instalacion;
$$;

notify pgrst, 'reload schema';

commit;

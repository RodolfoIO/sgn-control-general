begin;

create or replace function infraestructura_privado.instalacion_en_alcance_areas(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_instalacion_id is not null and coalesce(exists (
    select 1
    from autorizacion.perfil as perfil
    join autorizacion.roles as rol on rol.id = perfil.rol_id
    join infraestructura.instalaciones_deportivas as objetivo on objetivo.id = p_instalacion_id
    where perfil.user_id = (select auth.uid())
      and (
        lower(btrim(rol.rol)) = 'heroe'
        or exists (
          select 1
          from rrhh.colaborador_plaza as asignacion
          join rrhh.plazas as plaza
            on plaza.id = asignacion.plaza_id and plaza.es_activo
          join infraestructura.instalaciones_deportivas as instalacion_asignada
            on instalacion_asignada.id = plaza.instalacion_id
          where asignacion.colaborador_id = perfil.colaborador_id
            and asignacion.fecha_fin is null
            and (
              translate(lower(btrim(coalesce(instalacion_asignada.nombre, ''))), 'áéíóúüñ', 'aeiouun') = 'palacio de los deportes'
              or instalacion_asignada.id = p_instalacion_id
              or (
                (
                  coalesce(plaza.es_regional, false)
                  or position('director regional' in translate(lower(btrim(coalesce(rol.rol, ''))), 'áéíóúüñ', 'aeiouun')) > 0
                )
                and instalacion_asignada.region_id is not null
                and instalacion_asignada.region_id = objetivo.region_id
              )
            )
        )
      )
  ), false);
$$;

revoke all on function infraestructura_privado.instalacion_en_alcance_areas(uuid) from public, anon;
grant execute on function infraestructura_privado.instalacion_en_alcance_areas(uuid) to authenticated;

create or replace function infraestructura_privado.validar_alcance_area()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select auth.role()), '') = 'service_role' then
    return new;
  end if;
  if not infraestructura_privado.instalacion_en_alcance_areas(new.instalacion_id) then
    raise exception using errcode = '42501', message = 'No tienes acceso a la instalación seleccionada.';
  end if;
  return new;
end;
$$;

revoke all on function infraestructura_privado.validar_alcance_area() from public, anon, authenticated;

drop trigger if exists a00_areas_instalacion_validar_alcance on infraestructura.areas_instalacion;
create trigger a00_areas_instalacion_validar_alcance
before insert or update on infraestructura.areas_instalacion
for each row execute function infraestructura_privado.validar_alcance_area();

create or replace function infraestructura_privado.validar_alcance_area_elemento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_instalacion_id uuid;
begin
  if coalesce((select auth.role()), '') = 'service_role' then
    return new;
  end if;

  select area.instalacion_id into v_instalacion_id
  from infraestructura.areas_instalacion as area
  where area.id = new.area_id;

  if not infraestructura_privado.instalacion_en_alcance_areas(v_instalacion_id) then
    raise exception using errcode = '42501', message = 'No tienes acceso a la instalación del elemento.';
  end if;
  return new;
end;
$$;

revoke all on function infraestructura_privado.validar_alcance_area_elemento() from public, anon, authenticated;

drop trigger if exists a00_area_elementos_validar_alcance on infraestructura.area_elementos;
create trigger a00_area_elementos_validar_alcance
before insert or update on infraestructura.area_elementos
for each row execute function infraestructura_privado.validar_alcance_area_elemento();

create or replace function public.areas_catalogos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not infraestructura_privado.tiene_permiso_areas('ver') then
    raise exception using errcode = '42501', message = 'No tienes permiso para consultar las áreas de instalaciones.';
  end if;

  return jsonb_build_object(
    'instalaciones', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', instalacion.id,
          'nombre', instalacion.nombre,
          'es_activo', coalesce(instalacion.es_activo, true),
          'region', region.nombre
        )
        order by coalesce(instalacion.es_activo, true) desc, instalacion.nombre
      )
      from infraestructura.instalaciones_deportivas as instalacion
      left join infraestructura.regiones as region on region.id = instalacion.region_id
      where infraestructura_privado.instalacion_en_alcance_areas(instalacion.id)
    ), '[]'::jsonb),
    'deportes', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', deporte.id, 'nombre', deporte.nombre, 'es_activo', deporte.es_activo)
        order by deporte.orden, deporte.nombre
      )
      from eventos.deportes as deporte
    ), '[]'::jsonb),
    'tipos_area', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', tipo.id, 'nombre', tipo.nombre, 'es_activo', tipo.es_activo)
        order by tipo.es_activo desc, tipo.nombre
      )
      from infraestructura.tipos_area as tipo
    ), '[]'::jsonb),
    'categorias_elemento', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', categoria.id, 'codigo', categoria.codigo, 'nombre', categoria.nombre, 'orden', categoria.orden)
        order by categoria.orden
      )
      from infraestructura.categorias_elemento as categoria
    ), '[]'::jsonb),
    'subcategorias_elemento', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', subcategoria.id,
          'categoria_id', subcategoria.categoria_id,
          'codigo', subcategoria.codigo,
          'nombre', subcategoria.nombre,
          'orden', subcategoria.orden
        )
        order by subcategoria.orden, subcategoria.nombre
      )
      from infraestructura.subcategorias_elemento as subcategoria
    ), '[]'::jsonb),
    'tipos_elemento', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', tipo.id,
          'subcategoria_id', tipo.subcategoria_id,
          'categoria_id', subcategoria.categoria_id,
          'nombre', tipo.nombre,
          'es_activo', tipo.es_activo,
          'aplicacion_arquitectonica', tipo.aplicacion_arquitectonica
        )
        order by subcategoria.orden, tipo.nombre
      )
      from infraestructura.tipos_elemento as tipo
      join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo.subcategoria_id
    ), '[]'::jsonb)
  );
end;
$$;

alter view public.vw_areas_gestion rename to vw_areas_gestion_sin_alcance;

revoke all on public.vw_areas_gestion_sin_alcance from public, anon, authenticated;

create view public.vw_areas_gestion
with (security_invoker = false)
as
select area.*
from public.vw_areas_gestion_sin_alcance as area
where infraestructura_privado.instalacion_en_alcance_areas(area.instalacion_id);

revoke all on public.vw_areas_gestion from public, anon, authenticated;
grant select on public.vw_areas_gestion to authenticated;

notify pgrst, 'reload schema';

commit;

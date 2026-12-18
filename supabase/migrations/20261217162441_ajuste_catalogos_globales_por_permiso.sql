begin;

-- Ajuste por decisión 4: catálogos globales por permiso no se limitan por alcance territorial.
-- Se mantiene el alcance canónico para módulos operativos (ingresos, eventos, trabajos,
-- inventario, programación/ejecución de mantenimiento, visitas, etc.).

create or replace function public.areas_catalogos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not infraestructura_privado.tiene_permiso_areas('ver') then
    raise exception using errcode = '42501', message = 'No tienes permiso para consultar las ǭreas de instalaciones.';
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
      where coalesce(instalacion.es_activo, true) = true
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

create or replace function public.mantenimiento_catalogos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_puede_programar boolean := mantenimiento_privado.tiene_permiso_programacion('ver');
  v_puede_catalogo boolean := mantenimiento_privado.tiene_permiso_catalogo('ver');
begin
  if not v_puede_programar and not v_puede_catalogo then
    raise exception using
      errcode = '42501',
      message = 'No tienes permiso para consultar el m��dulo de mantenimiento.';
  end if;

  return jsonb_build_object(
    'instalaciones', case
      when v_puede_programar then coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', instalacion.id,
            'nombre', instalacion.nombre,
            'es_activo', coalesce(instalacion.es_activo, true),
            'region', region.nombre,
            'administrador_id', mantenimiento_privado.administrador_instalacion(instalacion.id),
            'administrador_nombre', mantenimiento_privado.nombre_colaborador(
              mantenimiento_privado.administrador_instalacion(instalacion.id)
            )
          )
          order by coalesce(instalacion.es_activo, true) desc, instalacion.nombre
        )
        from infraestructura.instalaciones_deportivas as instalacion
        left join infraestructura.regiones as region on region.id = instalacion.region_id
        where coalesce(instalacion.es_activo, true) = true
      ), '[]'::jsonb)
      else '[]'::jsonb
    end,
    'trabajos', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', trabajo.id,
          'nombre', trabajo.nombre,
          'descripcion', trabajo.descripcion,
          'tipo_elemento_id', trabajo.tipo_elemento_id,
          'tipo_elemento', tipo.nombre,
          'categoria_id', categoria.id,
          'categoria', categoria.nombre,
          'categoria_codigo', categoria.codigo,
          'subcategoria_id', subcategoria.id,
          'subcategoria', subcategoria.nombre,
          'es_activo', trabajo.es_activo,
          'created_at', trabajo.created_at,
          'actualizado_at', trabajo.actualizado_at
        )
        order by trabajo.es_activo desc, trabajo.nombre
      )
      from infraestructura.trabajos_mantenimiento as trabajo
      join infraestructura.tipos_elemento as tipo on tipo.id = trabajo.tipo_elemento_id
      join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo.subcategoria_id
      join infraestructura.categorias_elemento as categoria on categoria.id = subcategoria.categoria_id
    ), '[]'::jsonb),
    'categorias', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', categoria.id,
          'codigo', categoria.codigo,
          'nombre', categoria.nombre,
          'orden', categoria.orden
        )
        order by categoria.orden
      )
      from infraestructura.categorias_elemento as categoria
    ), '[]'::jsonb),
    'tipos_elemento', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', tipo.id,
          'subcategoria_id', tipo.subcategoria_id,
          'categoria_id', subcategoria.categoria_id,
          'nombre', tipo.nombre,
          'es_activo', tipo.es_activo
        )
        order by categoria.orden, subcategoria.orden, tipo.nombre
      )
      from infraestructura.tipos_elemento as tipo
      join infraestructura.subcategorias_elemento as subcategoria on subcategoria.id = tipo.subcategoria_id
      join infraestructura.categorias_elemento as categoria on categoria.id = subcategoria.categoria_id
      where tipo.es_activo = true
    ), '[]'::jsonb),
    'responsables', case
      when v_puede_programar then coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', colaborador.id,
            'nombre', btrim(concat_ws(' ', colaborador.nombres, colaborador.apellidos))
          )
          order by btrim(concat_ws(' ', colaborador.nombres, colaborador.apellidos))
        )
        from public.vw_colaboradores as colaborador
        where colaborador.id is not null
          and colaborador.es_activo = true
      ), '[]'::jsonb)
      else '[]'::jsonb
    end
  );
end;
$$;

revoke all on function public.areas_catalogos() from public, anon;
grant execute on function public.areas_catalogos() to authenticated;
revoke all on function public.mantenimiento_catalogos() from public, anon;
grant execute on function public.mantenimiento_catalogos() to authenticated;

notify pgrst, 'reload schema';

commit;

-- Catálogos de consulta para documentos por acción presupuestaria.
-- Se mantienen separados de presupuesto_obtener para no exponer el estado de
-- cuenta a usuarios que solo pueden consultar documentos.

begin;

create or replace function presupuesto_privado.tiene_permiso_documentos()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(exists (
    select 1
    from autorizacion.perfil as perfil
    join autorizacion.roles as rol on rol.id = perfil.rol_id
    where perfil.user_id = (select auth.uid())
      and (
        lower(btrim(rol.rol)) = 'heroe'
        or exists (
          select 1
          from autorizacion.acceso_paginas as acceso
          join public.paginas as pagina on pagina.id = acceso.pagina_id
          where acceso.rol_id = perfil.rol_id
            and acceso.area_id is not distinct from perfil.area_id
            and pagina.nombre = 'documentos por acción presupuestaria'
            and acceso.permiso_ver
        )
      )
  ), false);
$$;

create or replace function public.presupuesto_documentos_catalogos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
    or not presupuesto_privado.tiene_permiso_documentos() then
    raise exception using errcode = '42501',
      message = 'No tienes permiso para consultar los catálogos de documentos.';
  end if;

  return jsonb_build_object(
    'estadoRequisiciones', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', item.id,
        'estado_pedido', item.estado_pedido,
        'estado_general', item.estado_general,
        'codificado', item.codificado
      ) order by item.estado_pedido)
      from presupuesto_privado.estados_requisiciones as item
    ), '[]'::jsonb),
    'estadoVales', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', item.id,
        'estado_vale', item.estado_vale,
        'estado_general', item.estado_general
      ) order by item.estado_vale)
      from presupuesto_privado.estados_vales as item
    ), '[]'::jsonb),
    'estadoViaticos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', item.id,
        'estado_viatico', item.estado_viatico,
        'estado_general', item.estado_general
      ) order by item.estado_viatico)
      from presupuesto_privado.estados_viaticos as item
    ), '[]'::jsonb),
    'categoriaGastos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', item.id,
        'numero_gasto', item.numero_gasto,
        'tipo_gasto', item.tipo_gasto
      ) order by item.numero_gasto)
      from presupuesto_privado.categorias_gasto as item
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function presupuesto_privado.tiene_permiso_documentos()
  from public, anon, authenticated;
revoke all on function public.presupuesto_documentos_catalogos()
  from public, anon;

grant execute on function public.presupuesto_documentos_catalogos()
  to authenticated;

comment on function public.presupuesto_documentos_catalogos is
  'Obtiene los catálogos usados por la consulta de documentos por acción presupuestaria.';

notify pgrst, 'reload schema';

commit;

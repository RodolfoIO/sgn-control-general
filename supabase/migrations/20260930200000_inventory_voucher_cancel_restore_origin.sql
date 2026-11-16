begin;

create or replace function public.inventario_anular_vale(p_vale_id uuid, p_motivo text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_vale inventario.vales_traslado%rowtype;
  v_fecha_anulacion timestamptz := statement_timestamp();
begin
  if not inventario.tiene_permiso('vales de inventario', 'eliminar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para anular vales';
  end if;

  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada';
  end if;

  if nullif(btrim(p_motivo), '') is null or char_length(p_motivo) > 2000 then
    raise exception using errcode = '22023', message = 'El motivo de anulación es obligatorio y debe tener hasta 2000 caracteres';
  end if;

  select * into v_vale
  from inventario.vales_traslado
  where id = p_vale_id
  for update;

  if v_vale.id is null then
    raise exception using errcode = 'P0002', message = 'Vale no encontrado';
  end if;

  if v_vale.estado = 'anulado' then
    raise exception using errcode = 'P0001', message = 'El vale ya está anulado';
  end if;

  if v_vale.estado in ('trasladado', 'cerrado') then
    perform bien.id
    from inventario.bienes as bien
    join inventario.vales_bienes as detalle on detalle.bien_id = bien.id
    where detalle.vale_id = p_vale_id
    order by bien.id
    for update of bien;

    perform pg_catalog.set_config('inventario.confirmando_vale', '1', true);

    update inventario.bienes as bien
    set responsable_id = coalesce(traslado_posterior.destino_responsable_id, v_vale.origen_responsable_id),
        instalacion_id = coalesce(traslado_posterior.destino_instalacion_id, v_vale.origen_instalacion_id)
    from inventario.vales_bienes as detalle
    left join lateral (
      select vale_posterior.destino_responsable_id, vale_posterior.destino_instalacion_id
      from inventario.vales_bienes as detalle_posterior
      join inventario.vales_traslado as vale_posterior
        on vale_posterior.id = detalle_posterior.vale_id
      where detalle_posterior.bien_id = detalle.bien_id
        and vale_posterior.id <> p_vale_id
        and vale_posterior.estado in ('trasladado', 'cerrado')
        and row(vale_posterior.fecha_traslado, vale_posterior.created_at)
          > row(v_vale.fecha_traslado, v_vale.created_at)
      order by vale_posterior.fecha_traslado desc, vale_posterior.created_at desc, vale_posterior.id desc
      limit 1
    ) as traslado_posterior on true
    where detalle.vale_id = p_vale_id
      and detalle.bien_id = bien.id;
  end if;

  perform pg_catalog.set_config('inventario.anulando_vale', '1', true);

  update inventario.vales_traslado
  set estado = 'anulado',
      anulada_at = v_fecha_anulacion,
      anulada_por = (select auth.uid()),
      anulacion_motivo = btrim(p_motivo)
  where id = p_vale_id;

  return jsonb_build_object(
    'id', p_vale_id,
    'correlativo', v_vale.correlativo,
    'estado', 'anulado',
    'anulada_at', v_fecha_anulacion,
    'anulada_por', (select auth.uid()),
    'anulacion_motivo', btrim(p_motivo)
  );
end;
$$;

revoke all on function public.inventario_anular_vale(uuid, text) from public, anon;
grant execute on function public.inventario_anular_vale(uuid, text) to authenticated;

drop policy if exists bienes_update_autorizado on inventario.bienes;
create policy bienes_update_autorizado
on inventario.bienes for update to authenticated
using (
  (inventario.tiene_permiso('bienes inventariables', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'eliminar'))
  and inventario.instalacion_en_alcance(instalacion_id)
)
with check (
  (inventario.tiene_permiso('bienes inventariables', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'eliminar'))
  and inventario.instalacion_en_alcance(instalacion_id)
);

-- Corrige los bienes de vales anulados anteriormente cuando la anulación aún
-- no restituía su ubicación. La ubicación final sigue el último traslado vigente;
-- si no quedan traslados vigentes, vuelve al origen del primer vale registrado.
select pg_catalog.set_config('inventario.confirmando_vale', '1', true);

with bienes_afectados as (
  select distinct detalle.bien_id
  from inventario.vales_bienes as detalle
  join inventario.vales_traslado as vale on vale.id = detalle.vale_id
  where vale.estado = 'anulado'
    and vale.fecha_traslado is not null
), ultimo_traslado_vigente as (
  select distinct on (detalle.bien_id)
    detalle.bien_id,
    vale.destino_responsable_id,
    vale.destino_instalacion_id
  from inventario.vales_bienes as detalle
  join inventario.vales_traslado as vale on vale.id = detalle.vale_id
  join bienes_afectados as afectado on afectado.bien_id = detalle.bien_id
  where vale.estado in ('trasladado', 'cerrado')
  order by detalle.bien_id, vale.fecha_traslado desc, vale.created_at desc, vale.id desc
), origen_inicial as (
  select distinct on (detalle.bien_id)
    detalle.bien_id,
    vale.origen_responsable_id,
    vale.origen_instalacion_id
  from inventario.vales_bienes as detalle
  join inventario.vales_traslado as vale on vale.id = detalle.vale_id
  join bienes_afectados as afectado on afectado.bien_id = detalle.bien_id
  where vale.fecha_traslado is not null
  order by detalle.bien_id, vale.fecha_traslado, vale.created_at, vale.id
)
update inventario.bienes as bien
set responsable_id = coalesce(vigente.destino_responsable_id, origen.origen_responsable_id),
    instalacion_id = coalesce(vigente.destino_instalacion_id, origen.origen_instalacion_id)
from bienes_afectados as afectado
left join ultimo_traslado_vigente as vigente on vigente.bien_id = afectado.bien_id
left join origen_inicial as origen on origen.bien_id = afectado.bien_id
where bien.id = afectado.bien_id;

commit;

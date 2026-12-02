-- Reactivación de colaboradores dados de baja. Hasta ahora `es_activo = false`
-- no tenía vuelta atrás: `cancelar_baja_programada` solo aplica a bajas
-- futuras. La reactivación deja al colaborador disponible para una nueva
-- asignación de plaza; no restaura automáticamente la asignación cerrada por la
-- baja (se registra una nueva con el flujo normal).
--
-- Requiere el mismo permiso que la baja (`colaboradores/eliminar`) para que
-- quien puede dar de baja también pueda revertir el error.

begin;

create or replace function rrhh.reactivar_colaborador(
  p_colaborador_id uuid,
  p_motivo text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_colaborador rrhh.colaboradores%rowtype;
begin
  if v_actor is null then
    raise exception using
      errcode = '42501',
      message = 'Se requiere una sesión autenticada.';
  end if;

  if not rrhh.tiene_permiso_personal('colaboradores', 'eliminar') then
    raise exception using
      errcode = '42501',
      message = 'No tiene permiso para reactivar colaboradores.';
  end if;

  if nullif(btrim(p_motivo), '') is null then
    raise exception using
      errcode = '22023',
      message = 'El motivo de reactivación es obligatorio.';
  end if;

  select *
  into v_colaborador
  from rrhh.colaboradores
  where id = p_colaborador_id
  for update;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'El colaborador no existe.';
  end if;

  -- Misma condición efectiva que `vw_colaboradores.es_activo`.
  if coalesce(v_colaborador.es_activo, false)
    and (
      v_colaborador.fecha_baja_programada is null
      or v_colaborador.fecha_baja_programada >= rrhh.fecha_actual()
    ) then
    raise exception using
      errcode = '22023',
      message = 'El colaborador ya está activo.';
  end if;

  update rrhh.colaboradores
  set es_activo = true,
      fecha_baja_programada = null,
      baja_registrada_por = v_actor,
      baja_registrada_en = now(),
      motivo_baja = concat(
        'Reactivado: ',
        coalesce(nullif(btrim(p_motivo), ''), 'Sin motivo indicado')
      ),
      baja_asignacion_id = null,
      baja_fecha_fin_anterior = null,
      baja_finalizado_por_anterior = null,
      baja_finalizado_en_anterior = null,
      baja_motivo_retiro_anterior = null,
      baja_asignaciones_canceladas = null
  where id = p_colaborador_id;
end;
$function$;

comment on function rrhh.reactivar_colaborador(uuid, text) is
  'Reactiva un colaborador inactivo o con baja ya efectiva; no restaura la asignación cerrada.';

revoke all on function rrhh.reactivar_colaborador(uuid, text) from public, anon;
grant execute on function rrhh.reactivar_colaborador(uuid, text) to authenticated;

commit;

begin;

create or replace function public.inventario_obtener_contactos_vale(p_vale_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_vale inventario.vales_traslado%rowtype;
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'ver') then raise exception using errcode = '42501', message = 'No tiene permiso para consultar destinatarios de vales'; end if;
  select * into v_vale from inventario.vales_traslado where id = p_vale_id;
  if v_vale.id is null then raise exception using errcode = 'P0002', message = 'Vale no encontrado'; end if;
  if v_vale.estado not in ('borrador', 'trasladado') then raise exception using errcode = 'P0001', message = 'El vale no está disponible para envío'; end if;
  return jsonb_build_object('destino_responsable_id', v_vale.destino_responsable_id, 'contactos', coalesce((select jsonb_agg(jsonb_build_object('colaborador_id', c.id, 'nombre', concat_ws(' ', c.nombres, c.apellidos), 'correo', coalesce(nullif(btrim(ct.correo_institucional), ''), nullif(btrim(ct.correo_personal), '')), 'tipo_correo', case when nullif(btrim(ct.correo_institucional), '') is not null then 'institucional' when nullif(btrim(ct.correo_personal), '') is not null then 'personal' else null end, 'es_destino', c.id = v_vale.destino_responsable_id) order by (c.id = v_vale.destino_responsable_id) desc, c.nombres, c.apellidos) from rrhh.colaboradores c left join rrhh.contacto ct on ct.colaborador_id = c.id where c.id in (v_vale.origen_responsable_id, v_vale.destino_responsable_id)), '[]'::jsonb));
end;
$$;

create or replace function public.inventario_reservar_entrega_vale(p_vale_id uuid, p_clave_idempotencia uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_vale inventario.vales_traslado%rowtype; v_intento inventario.vales_entregas_correo%rowtype;
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'editar') then raise exception using errcode = '42501', message = 'No tiene permiso para enviar vales'; end if;
  select * into v_vale from inventario.vales_traslado where id = p_vale_id for update;
  if v_vale.id is null or v_vale.estado not in ('borrador', 'trasladado') then raise exception using errcode = 'P0001', message = 'El vale no está disponible para envío'; end if;
  select * into v_intento from inventario.vales_entregas_correo where vale_id = p_vale_id and clave_idempotencia = p_clave_idempotencia for update;
  if v_intento.id is not null then return jsonb_build_object('intento_id', v_intento.id, 'estado', v_intento.estado, 'fecha_traslado', v_vale.fecha_traslado); end if;
  if exists (select 1 from inventario.vales_entregas_correo where vale_id = p_vale_id and estado = 'reservado') then raise exception using errcode = '55P03', message = 'El vale ya tiene un envío en curso'; end if;
  if v_vale.estado = 'borrador' and not exists (select 1 from inventario.vales_bienes where vale_id = p_vale_id) then raise exception using errcode = '22023', message = 'El vale no contiene bienes'; end if;
  insert into inventario.vales_entregas_correo (vale_id, clave_idempotencia, solicitado_por, estado) values (p_vale_id, p_clave_idempotencia, auth.uid(), 'reservado') returning * into v_intento;
  return jsonb_build_object('intento_id', v_intento.id, 'estado', v_intento.estado, 'fecha_traslado', v_vale.fecha_traslado);
end;
$$;

create or replace function public.inventario_finalizar_entrega_vale(p_intento_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_intento inventario.vales_entregas_correo%rowtype; v_vale inventario.vales_traslado%rowtype; v_fecha date := timezone('America/Guatemala', statement_timestamp())::date;
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'editar') then raise exception using errcode = '42501', message = 'No tiene permiso para completar entregas'; end if;
  select * into v_intento from inventario.vales_entregas_correo where id = p_intento_id for update;
  if v_intento.id is null or v_intento.solicitado_por <> auth.uid() then raise exception using errcode = '42501', message = 'Intento de envío no disponible'; end if;
  select * into v_vale from inventario.vales_traslado where id = v_intento.vale_id for update;
  if v_intento.estado = 'enviado' then return jsonb_build_object('id', v_vale.id, 'estado', v_vale.estado, 'fecha_traslado', v_vale.fecha_traslado); end if;
  if v_intento.estado <> 'reservado' then raise exception using errcode = 'P0001', message = 'El intento no está activo'; end if;
  if v_vale.estado = 'trasladado' then update inventario.vales_entregas_correo set estado = 'enviado', enviado_at = statement_timestamp(), error = null where id = v_intento.id; return jsonb_build_object('id', v_vale.id, 'estado', v_vale.estado, 'fecha_traslado', v_vale.fecha_traslado); end if;
  if v_vale.estado <> 'borrador' then raise exception using errcode = 'P0001', message = 'El vale no está disponible para envío'; end if;
  perform bien.id from inventario.bienes bien join inventario.vales_bienes detalle on detalle.bien_id = bien.id where detalle.vale_id = v_vale.id order by bien.id for update of bien;
  if exists (select 1 from inventario.vales_bienes detalle join inventario.bienes bien on bien.id = detalle.bien_id where detalle.vale_id = v_vale.id and (bien.responsable_id is distinct from v_vale.origen_responsable_id or bien.instalacion_id is distinct from v_vale.origen_instalacion_id)) then raise exception using errcode = '40001', message = 'El origen de uno o más bienes cambió; actualice el borrador'; end if;
  perform pg_catalog.set_config('inventario.confirmando_vale', '1', true);
  update inventario.bienes bien set responsable_id = v_vale.destino_responsable_id, instalacion_id = v_vale.destino_instalacion_id from inventario.vales_bienes detalle where detalle.vale_id = v_vale.id and detalle.bien_id = bien.id;
  update inventario.vales_traslado set fecha_traslado = v_fecha, estado = 'trasladado' where id = v_vale.id;
  update inventario.vales_entregas_correo set estado = 'enviado', enviado_at = statement_timestamp(), error = null where id = v_intento.id;
  return jsonb_build_object('id', v_vale.id, 'estado', 'trasladado', 'fecha_traslado', v_fecha);
end;
$$;

commit;

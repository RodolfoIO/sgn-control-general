begin;

alter table inventario.bienes
  add column metodo_compra text not null default 'requisition'
    check (metodo_compra in ('requisition', 'voucher')),
  add column vale_compra_anio integer,
  add column vale_compra_numero integer,
  add column vale_compra_accion text;

alter table inventario.bienes
  alter column requisicion_clave drop not null,
  alter column requisicion_anio drop not null,
  alter column requisicion_numero_global drop not null,
  alter column requisicion_accion drop not null,
  add constraint bienes_referencia_compra_check check (
    (metodo_compra = 'requisition'
      and vale_compra_anio is null and vale_compra_numero is null and vale_compra_accion is null)
    or
    (metodo_compra = 'voucher'
      and requisicion_clave is null and requisicion_anio is null
      and requisicion_numero_global is null and requisicion_correlativo is null
      and requisicion_accion is null
      and vale_compra_anio between 2000 and 9999 and vale_compra_numero > 0
      and vale_compra_accion is not null and btrim(vale_compra_accion) <> '')
  );

create or replace function inventario.proteger_bien()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if coalesce(current_setting('inventario.editando_bien', true), '') = '1' then return new; end if;
  if (new.grupo_ingreso_id, new.numero_inventario, new.tipo_bien_id, new.descripcion,
      new.marca, new.modelo, new.serie, new.valor, new.operador_id,
      new.requisicion_clave, new.requisicion_anio, new.requisicion_numero_global,
      new.requisicion_correlativo, new.requisicion_accion, new.metodo_compra,
      new.vale_compra_anio, new.vale_compra_numero, new.vale_compra_accion, new.created_at)
     is distinct from
     (old.grupo_ingreso_id, old.numero_inventario, old.tipo_bien_id, old.descripcion,
      old.marca, old.modelo, old.serie, old.valor, old.operador_id,
      old.requisicion_clave, old.requisicion_anio, old.requisicion_numero_global,
      old.requisicion_correlativo, old.requisicion_accion, old.metodo_compra,
      old.vale_compra_anio, old.vale_compra_numero, old.vale_compra_accion, old.created_at) then
    raise exception using errcode = 'P0001', message = 'El bien solo puede corregirse mediante la operación autorizada';
  end if;
  if (new.responsable_id, new.instalacion_id) is distinct from (old.responsable_id, old.instalacion_id)
    and coalesce(current_setting('inventario.confirmando_vale', true), '') <> '1' then
    raise exception using errcode = 'P0001', message = 'La situación vigente solo cambia al confirmar un vale';
  end if;
  return new;
end;
$$;

create or replace view public.vw_inventario_bienes
with (security_invoker = true) as
select bien.id, bien.grupo_ingreso_id, bien.numero_inventario, bien.tipo_bien_id,
  tipo.nombre as tipo_bien, bien.descripcion, bien.serie, bien.valor, bien.operador_id,
  bien.responsable_id, concat_ws(' ', responsable.nombres, responsable.apellidos) as responsable,
  bien.instalacion_id, instalacion.nombre_instalacion as instalacion,
  bien.requisicion_clave, bien.requisicion_anio, bien.requisicion_numero_global,
  bien.requisicion_correlativo, bien.requisicion_accion,
  ultimo_traslado.fecha_traslado as ultima_fecha_traslado, bien.created_at, bien.updated_at,
  bien.marca, bien.modelo, bien.es_fungible, bien.metodo_compra,
  bien.vale_compra_anio, bien.vale_compra_numero, bien.vale_compra_accion
from inventario.bienes as bien
join inventario.tipos_bien as tipo on tipo.id = bien.tipo_bien_id
left join public.vw_colaboradores as responsable on responsable.id = bien.responsable_id
left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = bien.instalacion_id
left join lateral (
  select max(vale.fecha_traslado) as fecha_traslado
  from inventario.vales_bienes as detalle
  join inventario.vales_traslado as vale on vale.id = detalle.vale_id
  where detalle.bien_id = bien.id and vale.estado in ('trasladado', 'cerrado')
) as ultimo_traslado on true
where inventario.tiene_permiso('bienes inventariables', 'ver');

create or replace function public.inventario_crear_lote_bienes(
  p_tipo_bien_id uuid, p_descripcion text, p_marca text, p_modelo text,
  p_es_fungible boolean, p_requisicion jsonb, p_bienes jsonb
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_grupo uuid := extensions.gen_random_uuid();
  v_operador uuid := auth.uid();
  v_cantidad integer;
  v_metodo text := coalesce(p_requisicion ->> 'metodo_compra', 'requisition');
  v_requisicion jsonb := coalesce(p_requisicion -> 'requisicion', p_requisicion);
  v_vale jsonb := p_requisicion -> 'vale_compra';
begin
  if not inventario.tiene_permiso('bienes inventariables', 'editar') or v_operador is null then
    raise exception using errcode = '42501', message = 'No tiene permiso para registrar bienes';
  end if;
  if nullif(btrim(p_descripcion), '') is null then raise exception using errcode = '22023', message = 'La descripción es obligatoria'; end if;
  if v_metodo not in ('requisition', 'voucher') then raise exception using errcode = '22023', message = 'El método de compra no es válido'; end if;
  if v_metodo = 'requisition' and (v_requisicion is null or jsonb_typeof(v_requisicion) <> 'object'
    or nullif(btrim(v_requisicion ->> 'clave'), '') is null
    or nullif(btrim(v_requisicion ->> 'anio'), '') is null
    or nullif(btrim(v_requisicion ->> 'numero_global'), '') is null
    or nullif(btrim(v_requisicion ->> 'accion'), '') is null) then
    raise exception using errcode = '22023', message = 'Seleccione una requisición válida';
  end if;
  if v_metodo = 'voucher' and (v_vale is null or jsonb_typeof(v_vale) <> 'object'
    or nullif(btrim(v_vale ->> 'anio'), '') is null
    or nullif(btrim(v_vale ->> 'numero'), '') is null
    or nullif(btrim(v_vale ->> 'accion'), '') is null) then
    raise exception using errcode = '22023', message = 'Seleccione un vale de compra válido';
  end if;
  if p_bienes is null or jsonb_typeof(p_bienes) <> 'array' or jsonb_array_length(p_bienes) = 0 or jsonb_array_length(p_bienes) > 100 then
    raise exception using errcode = '22023', message = 'El lote debe contener entre 1 y 100 bienes';
  end if;
  if not exists (select 1 from inventario.tipos_bien where id = p_tipo_bien_id and es_activo) then
    raise exception using errcode = '22023', message = 'El tipo de bien no existe o está inactivo';
  end if;
  if exists (select 1 from jsonb_array_elements(p_bienes) fila where
    nullif(btrim(fila ->> 'numero_inventario'), '') is null or nullif(btrim(fila ->> 'valor'), '') is null
    or nullif(btrim(fila ->> 'responsable_id'), '') is null or nullif(btrim(fila ->> 'instalacion_id'), '') is null) then
    raise exception using errcode = '22023', message = 'Todas las filas requieren inventario, valor, responsable e instalación';
  end if;
  if exists (select 1 from jsonb_array_elements(p_bienes) fila where (fila ->> 'valor')::numeric < 0 or scale((fila ->> 'valor')::numeric) > 2) then
    raise exception using errcode = '22023', message = 'Los valores deben ser no negativos y tener máximo dos decimales';
  end if;
  if jsonb_array_length(p_bienes) <> (select count(distinct inventario.normalizar_inventario(fila ->> 'numero_inventario')) from jsonb_array_elements(p_bienes) fila) then
    raise exception using errcode = '23505', message = 'El lote contiene números de inventario duplicados';
  end if;
  if exists (select 1 from jsonb_array_elements(p_bienes) fila where not exists (select 1 from public.vw_colaboradores c where c.id = (fila ->> 'responsable_id')::uuid and c.es_activo)) then
    raise exception using errcode = '22023', message = 'Uno o más responsables no existen o están inactivos';
  end if;
  if exists (select 1 from jsonb_array_elements(p_bienes) fila where not inventario.instalacion_seleccionable((fila ->> 'instalacion_id')::uuid) or not inventario.instalacion_en_alcance((fila ->> 'instalacion_id')::uuid)) then
    raise exception using errcode = '22023', message = 'Una o más instalaciones están inactivas o fuera de su alcance';
  end if;
  insert into inventario.bienes (grupo_ingreso_id, numero_inventario, tipo_bien_id, descripcion, marca, modelo, es_fungible, serie, valor, operador_id, responsable_id, instalacion_id,
    requisicion_clave, requisicion_anio, requisicion_numero_global, requisicion_correlativo, requisicion_accion,
    metodo_compra, vale_compra_anio, vale_compra_numero, vale_compra_accion)
  select v_grupo, btrim(fila ->> 'numero_inventario'), p_tipo_bien_id, btrim(p_descripcion), nullif(btrim(p_marca), ''), nullif(btrim(p_modelo), ''), coalesce(p_es_fungible, false), nullif(btrim(fila ->> 'serie'), ''), (fila ->> 'valor')::numeric(14,2), v_operador, (fila ->> 'responsable_id')::uuid, (fila ->> 'instalacion_id')::uuid,
    case when v_metodo = 'requisition' then btrim(v_requisicion ->> 'clave') end,
    case when v_metodo = 'requisition' then (v_requisicion ->> 'anio')::integer end,
    case when v_metodo = 'requisition' then (v_requisicion ->> 'numero_global')::integer end,
    case when v_metodo = 'requisition' then nullif(btrim(v_requisicion ->> 'correlativo'), '') end,
    case when v_metodo = 'requisition' then btrim(v_requisicion ->> 'accion') end,
    v_metodo,
    case when v_metodo = 'voucher' then (v_vale ->> 'anio')::integer end,
    case when v_metodo = 'voucher' then (v_vale ->> 'numero')::integer end,
    case when v_metodo = 'voucher' then btrim(v_vale ->> 'accion') end
  from jsonb_array_elements(p_bienes) fila;
  get diagnostics v_cantidad = row_count;
  return jsonb_build_object('grupo_ingreso_id', v_grupo, 'cantidad', v_cantidad);
end;
$$;

create or replace function public.inventario_editar_bien(p_bien_id uuid, p_datos jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_metodo text := p_datos ->> 'metodo_compra';
  v_requisicion jsonb := p_datos -> 'requisicion';
  v_vale jsonb := p_datos -> 'vale_compra';
begin
  if not inventario.tiene_permiso('bienes inventariables', 'editar') then raise exception using errcode = '42501', message = 'No tiene permiso para corregir bienes'; end if;
  if p_bien_id is null or jsonb_typeof(p_datos) <> 'object' or nullif(btrim(p_datos ->> 'numero_inventario'), '') is null or nullif(btrim(p_datos ->> 'descripcion'), '') is null or nullif(btrim(p_datos ->> 'valor'), '') is null or nullif(btrim(p_datos ->> 'tipo_bien_id'), '') is null or nullif(btrim(p_datos ->> 'responsable_id'), '') is null or nullif(btrim(p_datos ->> 'instalacion_id'), '') is null then raise exception using errcode = '22023', message = 'Número, tipo, descripción, valor, responsable e instalación son obligatorios'; end if;
  if (p_datos ->> 'valor')::numeric < 0 or scale((p_datos ->> 'valor')::numeric) > 2 then raise exception using errcode = '22023', message = 'El valor debe ser no negativo y tener máximo dos decimales'; end if;
  if v_metodo = 'requisition' and (v_requisicion is null or nullif(btrim(v_requisicion ->> 'clave'), '') is null or nullif(btrim(v_requisicion ->> 'anio'), '') is null or nullif(btrim(v_requisicion ->> 'numero_global'), '') is null or nullif(btrim(v_requisicion ->> 'accion'), '') is null) then raise exception using errcode = '22023', message = 'Seleccione una requisición válida'; end if;
  if v_metodo = 'voucher' and (v_vale is null or nullif(btrim(v_vale ->> 'anio'), '') is null or nullif(btrim(v_vale ->> 'numero'), '') is null or nullif(btrim(v_vale ->> 'accion'), '') is null) then raise exception using errcode = '22023', message = 'Seleccione un vale de compra válido'; end if;
  if v_metodo not in ('requisition', 'voucher') then raise exception using errcode = '22023', message = 'El método de compra no es válido'; end if;
  if not exists (select 1 from inventario.tipos_bien where id = (p_datos ->> 'tipo_bien_id')::uuid and es_activo) or not exists (select 1 from public.vw_colaboradores where id = (p_datos ->> 'responsable_id')::uuid and es_activo) or not inventario.instalacion_seleccionable((p_datos ->> 'instalacion_id')::uuid) or not inventario.instalacion_en_alcance((p_datos ->> 'instalacion_id')::uuid) then raise exception using errcode = '22023', message = 'Tipo, responsable o instalación no están activos o dentro de su alcance'; end if;
  perform pg_catalog.set_config('inventario.editando_bien', '1', true);
  update inventario.bienes set numero_inventario = btrim(p_datos ->> 'numero_inventario'), tipo_bien_id = (p_datos ->> 'tipo_bien_id')::uuid, descripcion = btrim(p_datos ->> 'descripcion'), marca = nullif(btrim(p_datos ->> 'marca'), ''), modelo = nullif(btrim(p_datos ->> 'modelo'), ''), serie = nullif(btrim(p_datos ->> 'serie'), ''), valor = (p_datos ->> 'valor')::numeric(14,2), responsable_id = (p_datos ->> 'responsable_id')::uuid, instalacion_id = (p_datos ->> 'instalacion_id')::uuid,
    requisicion_clave = case when v_metodo = 'requisition' then btrim(v_requisicion ->> 'clave') end,
    requisicion_anio = case when v_metodo = 'requisition' then (v_requisicion ->> 'anio')::integer end,
    requisicion_numero_global = case when v_metodo = 'requisition' then (v_requisicion ->> 'numero_global')::integer end,
    requisicion_correlativo = case when v_metodo = 'requisition' then nullif(btrim(v_requisicion ->> 'correlativo'), '') end,
    requisicion_accion = case when v_metodo = 'requisition' then btrim(v_requisicion ->> 'accion') end,
    metodo_compra = v_metodo,
    vale_compra_anio = case when v_metodo = 'voucher' then (v_vale ->> 'anio')::integer end,
    vale_compra_numero = case when v_metodo = 'voucher' then (v_vale ->> 'numero')::integer end,
    vale_compra_accion = case when v_metodo = 'voucher' then btrim(v_vale ->> 'accion') end,
    es_fungible = coalesce((p_datos ->> 'es_fungible')::boolean, false)
  where id = p_bien_id;
  if not found then raise exception using errcode = 'P0002', message = 'Bien no encontrado'; end if;
  return jsonb_build_object('id', p_bien_id);
end;
$$;

create or replace function public.inventario_listar_borradores_alta()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not inventario.tiene_permiso('bienes inventariables', 'editar') then raise exception using errcode = '42501', message = 'No tiene permiso para consultar borradores de bienes'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'description', nullif(btrim(b.datos ->> 'description'), ''), 'requisitionKey', nullif(btrim(b.datos #>> '{requisition,displayKey}'), ''), 'purchaseVoucherKey', nullif(btrim(b.datos #>> '{purchaseVoucher,displayKey}'), ''), 'assetCount', jsonb_array_length(coalesce(b.datos -> 'assets', '[]'::jsonb)), 'version', b.version, 'createdBy', b.creado_por, 'updatedBy', b.actualizado_por, 'createdAt', b.created_at, 'updatedAt', b.updated_at) order by b.updated_at desc, b.id) from inventario.altas_bienes_borrador b where b.estado = 'borrador' and inventario.puede_acceder_borrador_alta(b.creado_por, b.datos)), '[]'::jsonb);
end;
$$;

create or replace function public.inventario_buscar_bienes(
  p_termino text default '', p_sin_responsable boolean default false,
  p_pagina integer default 1, p_tamano integer default 20
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  v_termino text := btrim(coalesce(p_termino, ''));
  v_pagina integer := greatest(coalesce(p_pagina, 1), 1);
  v_tamano integer := least(greatest(coalesce(p_tamano, 20), 1), 100);
  v_resultado jsonb;
begin
  if not inventario.tiene_permiso('bienes inventariables', 'ver') then raise exception using errcode = '42501', message = 'No tiene permiso para consultar bienes'; end if;
  with filtrados as (
    select * from public.vw_inventario_bienes bien
    where (v_termino = '' or bien.numero_inventario ilike '%' || v_termino || '%'
      or coalesce(bien.serie, '') ilike '%' || v_termino || '%'
      or bien.descripcion ilike '%' || v_termino || '%'
      or bien.tipo_bien ilike '%' || v_termino || '%'
      or bien.responsable ilike '%' || v_termino || '%'
      or bien.instalacion ilike '%' || v_termino || '%'
      or coalesce(bien.requisicion_clave, '') ilike '%' || v_termino || '%'
      or coalesce(bien.requisicion_anio::text, '') ilike '%' || v_termino || '%'
      or coalesce(bien.requisicion_numero_global::text, '') ilike '%' || v_termino || '%'
      or coalesce(bien.requisicion_correlativo, '') ilike '%' || v_termino || '%'
      or coalesce(bien.requisicion_accion, '') ilike '%' || v_termino || '%'
      or coalesce(bien.vale_compra_anio::text, '') ilike '%' || v_termino || '%'
      or coalesce(bien.vale_compra_numero::text, '') ilike '%' || v_termino || '%'
      or coalesce(bien.vale_compra_accion, '') ilike '%' || v_termino || '%'
      or (bien.vale_compra_numero::text || '-' || bien.vale_compra_anio::text) ilike '%' || v_termino || '%')
      and (not p_sin_responsable or bien.responsable_id is null)
  ), pagina as (
    select * from filtrados order by created_at desc, id limit v_tamano offset (v_pagina - 1) * v_tamano
  )
  select jsonb_build_object('items', coalesce((select jsonb_agg(to_jsonb(item) order by item.created_at desc, item.id) from pagina item), '[]'::jsonb), 'total', (select count(*) from filtrados), 'pagina', v_pagina, 'tamano', v_tamano) into v_resultado;
  return v_resultado;
end;
$$;

create or replace function public.inventario_confirmar_borrador_alta(p_borrador_id uuid, p_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_borrador inventario.altas_bienes_borrador%rowtype;
  v_resultado jsonb;
  v_requisicion jsonb;
  v_vale jsonb;
  v_bienes jsonb;
begin
  if auth.uid() is null or not inventario.tiene_permiso('bienes inventariables', 'editar') then raise exception using errcode = '42501', message = 'No tiene permiso para confirmar altas de bienes'; end if;
  select * into v_borrador from inventario.altas_bienes_borrador where id = p_borrador_id for update;
  if v_borrador.id is null or not inventario.puede_acceder_borrador_alta(v_borrador.creado_por, v_borrador.datos) then raise exception using errcode = 'P0002', message = 'Borrador no encontrado'; end if;
  if v_borrador.estado = 'confirmado' then return jsonb_build_object('draftId', v_borrador.id, 'entryGroupId', v_borrador.grupo_ingreso_id, 'assetCount', jsonb_array_length(coalesce(v_borrador.datos -> 'assets', '[]'::jsonb)), 'alreadyConfirmed', true); end if;
  if v_borrador.estado <> 'borrador' then raise exception using errcode = 'P0001', message = 'El borrador fue descartado'; end if;
  if p_version is null or p_version <> v_borrador.version then raise exception using errcode = '40001', message = 'El borrador fue modificado por otro usuario; vuelva a cargarlo'; end if;
  v_requisicion := v_borrador.datos -> 'requisition';
  v_vale := v_borrador.datos -> 'purchaseVoucher';
  v_bienes := coalesce((select jsonb_agg(jsonb_build_object('numero_inventario', fila ->> 'inventoryNumber', 'serie', fila ->> 'serialNumber', 'valor', fila ->> 'value', 'responsable_id', fila ->> 'responsibleId', 'instalacion_id', fila ->> 'facilityId')) from jsonb_array_elements(coalesce(v_borrador.datos -> 'assets', '[]'::jsonb)) fila), '[]'::jsonb);
  select public.inventario_crear_lote_bienes(nullif(v_borrador.datos ->> 'assetTypeId', '')::uuid, v_borrador.datos ->> 'description', coalesce(v_borrador.datos ->> 'brand', ''), coalesce(v_borrador.datos ->> 'model', ''), coalesce((v_borrador.datos ->> 'isFungible')::boolean, false),
    jsonb_build_object('metodo_compra', coalesce(v_borrador.datos ->> 'purchaseMethod', 'requisition'), 'requisicion', case when coalesce(v_borrador.datos ->> 'purchaseMethod', 'requisition') = 'requisition' then jsonb_build_object('clave', v_requisicion ->> 'displayKey', 'anio', v_requisicion ->> 'year', 'numero_global', v_requisicion ->> 'globalNumber', 'correlativo', v_requisicion ->> 'correlation', 'accion', v_requisicion ->> 'action') end, 'vale_compra', case when v_borrador.datos ->> 'purchaseMethod' = 'voucher' then jsonb_build_object('anio', v_vale ->> 'year', 'numero', v_vale ->> 'number', 'accion', v_vale ->> 'action') end), v_bienes) into v_resultado;
  update inventario.altas_bienes_borrador set estado = 'confirmado', actualizado_por = auth.uid(), version = version + 1, grupo_ingreso_id = (v_resultado ->> 'grupo_ingreso_id')::uuid, confirmado_at = statement_timestamp(), updated_at = statement_timestamp() where id = v_borrador.id;
  return jsonb_build_object('draftId', v_borrador.id, 'entryGroupId', v_resultado ->> 'grupo_ingreso_id', 'assetCount', (v_resultado ->> 'cantidad')::integer, 'alreadyConfirmed', false);
end;
$$;

revoke all on function public.inventario_crear_lote_bienes(uuid, text, text, text, boolean, jsonb, jsonb) from public, anon;
grant execute on function public.inventario_crear_lote_bienes(uuid, text, text, text, boolean, jsonb, jsonb) to authenticated;
revoke all on function public.inventario_buscar_bienes(text, boolean, integer, integer) from public, anon;
grant execute on function public.inventario_buscar_bienes(text, boolean, integer, integer) to authenticated;
notify pgrst, 'reload schema';
commit;

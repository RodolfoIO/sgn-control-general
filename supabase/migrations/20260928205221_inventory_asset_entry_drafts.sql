-- Permite guardar altas parciales de bienes sin exponerlas a la operacion
-- normal del inventario. La confirmacion crea los bienes de forma atomica.
begin;

create or replace function inventario.es_palacio_de_los_deportes(
  p_instalacion_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(exists (
    select 1
    from infraestructura.instalaciones_deportivas as instalacion
    where instalacion.id = p_instalacion_id
      and lower(btrim(coalesce(instalacion.nombre, ''))) = 'palacio de los deportes'
  ), false);
$$;

create or replace function inventario.instalacion_seleccionable(
  p_instalacion_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(exists (
    select 1
    from infraestructura.instalaciones_deportivas as instalacion
    where instalacion.id = p_instalacion_id
      and (
        instalacion.es_activo = true
        or lower(btrim(coalesce(instalacion.nombre, ''))) = 'palacio de los deportes'
      )
  ), false);
$$;

revoke all on function inventario.es_palacio_de_los_deportes(uuid),
  inventario.instalacion_seleccionable(uuid) from public, anon;
grant execute on function inventario.es_palacio_de_los_deportes(uuid),
  inventario.instalacion_seleccionable(uuid) to authenticated;

create table inventario.altas_bienes_borrador (
  id uuid primary key default extensions.gen_random_uuid(),
  estado text not null default 'borrador'
    check (estado in ('borrador', 'confirmado', 'descartado')),
  datos jsonb not null default '{}'::jsonb
    check (jsonb_typeof(datos) = 'object'),
  creado_por uuid not null references auth.users(id) on delete restrict,
  actualizado_por uuid not null references auth.users(id) on delete restrict,
  version integer not null default 1 check (version > 0),
  grupo_ingreso_id uuid,
  confirmado_at timestamptz,
  descartado_at timestamptz,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  constraint altas_bienes_borrador_estado_fechas check (
    (estado = 'borrador' and confirmado_at is null and descartado_at is null and grupo_ingreso_id is null)
    or (estado = 'confirmado' and confirmado_at is not null and descartado_at is null and grupo_ingreso_id is not null)
    or (estado = 'descartado' and confirmado_at is null and descartado_at is not null and grupo_ingreso_id is null)
  )
);

create index altas_bienes_borrador_pendientes_idx
  on inventario.altas_bienes_borrador (updated_at desc)
  where estado = 'borrador';

alter table inventario.altas_bienes_borrador enable row level security;
revoke all on table inventario.altas_bienes_borrador from public, anon, authenticated;

create or replace function inventario.puede_acceder_borrador_alta(
  p_creado_por uuid,
  p_datos jsonb
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tiene_instalaciones boolean;
begin
  if auth.uid() is null then
    return false;
  end if;

  if inventario.usuario_tiene_acceso_global() then
    return true;
  end if;

  if jsonb_typeof(coalesce(p_datos -> 'assets', '[]'::jsonb)) <> 'array' then
    return false;
  end if;

  select exists (
    select 1
    from jsonb_array_elements(coalesce(p_datos -> 'assets', '[]'::jsonb)) as fila
    where nullif(btrim(fila ->> 'facilityId'), '') is not null
  ) into v_tiene_instalaciones;

  if not v_tiene_instalaciones then
    return p_creado_por = auth.uid();
  end if;

  return not exists (
    select 1
    from jsonb_array_elements(coalesce(p_datos -> 'assets', '[]'::jsonb)) as fila
    where nullif(btrim(fila ->> 'facilityId'), '') is not null
      and case
        when (fila ->> 'facilityId') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then not (
          exists (
            select 1
            from infraestructura.instalaciones_deportivas as instalacion
            where instalacion.id = (fila ->> 'facilityId')::uuid
          )
          and inventario.instalacion_en_alcance((fila ->> 'facilityId')::uuid)
        )
        else true
      end
  );
end;
$$;

revoke all on function inventario.puede_acceder_borrador_alta(uuid, jsonb)
  from public, anon;
grant execute on function inventario.puede_acceder_borrador_alta(uuid, jsonb)
  to authenticated;

create or replace function public.inventario_listar_borradores_alta()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or not inventario.tiene_permiso('bienes inventariables', 'editar')
  then
    raise exception using errcode = '42501', message = 'No tiene permiso para consultar borradores de bienes';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', borrador.id,
        'description', nullif(btrim(borrador.datos ->> 'description'), ''),
        'requisitionKey', nullif(btrim(borrador.datos #>> '{requisition,displayKey}'), ''),
        'assetCount', jsonb_array_length(coalesce(borrador.datos -> 'assets', '[]'::jsonb)),
        'version', borrador.version,
        'createdBy', borrador.creado_por,
        'updatedBy', borrador.actualizado_por,
        'createdAt', borrador.created_at,
        'updatedAt', borrador.updated_at
      )
      order by borrador.updated_at desc, borrador.id
    )
    from inventario.altas_bienes_borrador as borrador
    where borrador.estado = 'borrador'
      and inventario.puede_acceder_borrador_alta(borrador.creado_por, borrador.datos)
  ), '[]'::jsonb);
end;
$$;

create or replace function public.inventario_obtener_borrador_alta(
  p_borrador_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_borrador inventario.altas_bienes_borrador%rowtype;
begin
  if auth.uid() is null
    or not inventario.tiene_permiso('bienes inventariables', 'editar')
  then
    raise exception using errcode = '42501', message = 'No tiene permiso para consultar borradores de bienes';
  end if;

  select * into v_borrador
  from inventario.altas_bienes_borrador
  where id = p_borrador_id and estado = 'borrador';

  if v_borrador.id is null
    or not inventario.puede_acceder_borrador_alta(v_borrador.creado_por, v_borrador.datos)
  then
    raise exception using errcode = 'P0002', message = 'Borrador no encontrado';
  end if;

  return jsonb_build_object(
    'id', v_borrador.id,
    'version', v_borrador.version,
    'data', v_borrador.datos,
    'createdBy', v_borrador.creado_por,
    'updatedBy', v_borrador.actualizado_por,
    'createdAt', v_borrador.created_at,
    'updatedAt', v_borrador.updated_at
  );
end;
$$;

create or replace function public.inventario_guardar_borrador_alta(
  p_datos jsonb,
  p_borrador_id uuid default null,
  p_version integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_borrador inventario.altas_bienes_borrador%rowtype;
  v_assets jsonb := coalesce(p_datos -> 'assets', '[]'::jsonb);
begin
  if auth.uid() is null
    or not inventario.tiene_permiso('bienes inventariables', 'editar')
  then
    raise exception using errcode = '42501', message = 'No tiene permiso para guardar borradores de bienes';
  end if;

  if p_datos is null
    or jsonb_typeof(p_datos) <> 'object'
    or jsonb_typeof(v_assets) <> 'array'
    or jsonb_array_length(v_assets) > 100
  then
    raise exception using errcode = '22023', message = 'El borrador no tiene un formato válido o excede 100 bienes';
  end if;

  if p_borrador_id is null then
    if not inventario.puede_acceder_borrador_alta(auth.uid(), p_datos) then
      raise exception using errcode = '42501', message = 'El borrador contiene instalaciones fuera de su alcance';
    end if;

    insert into inventario.altas_bienes_borrador (
      datos, creado_por, actualizado_por
    ) values (
      p_datos, auth.uid(), auth.uid()
    ) returning * into v_borrador;
  else
    select * into v_borrador
    from inventario.altas_bienes_borrador
    where id = p_borrador_id
    for update;

    if v_borrador.id is null
      or not inventario.puede_acceder_borrador_alta(v_borrador.creado_por, v_borrador.datos)
    then
      raise exception using errcode = 'P0002', message = 'Borrador no encontrado';
    end if;

    if v_borrador.estado <> 'borrador' then
      raise exception using errcode = 'P0001', message = 'El borrador ya no se puede modificar';
    end if;

    if p_version is null or p_version <> v_borrador.version then
      raise exception using errcode = '40001', message = 'El borrador fue modificado por otro usuario; vuelva a cargarlo';
    end if;

    if not inventario.puede_acceder_borrador_alta(v_borrador.creado_por, p_datos) then
      raise exception using errcode = '42501', message = 'El borrador contiene instalaciones fuera de su alcance';
    end if;

    update inventario.altas_bienes_borrador
    set datos = p_datos,
        actualizado_por = auth.uid(),
        version = version + 1,
        updated_at = statement_timestamp()
    where id = p_borrador_id
    returning * into v_borrador;
  end if;

  return jsonb_build_object(
    'id', v_borrador.id,
    'version', v_borrador.version,
    'data', v_borrador.datos,
    'createdBy', v_borrador.creado_por,
    'updatedBy', v_borrador.actualizado_por,
    'createdAt', v_borrador.created_at,
    'updatedAt', v_borrador.updated_at
  );
end;
$$;

-- La funcion de alta conserva su firma publica para no romper clientes.
create or replace function public.inventario_crear_lote_bienes(
  p_tipo_bien_id uuid,
  p_descripcion text,
  p_marca text,
  p_modelo text,
  p_es_fungible boolean,
  p_requisicion jsonb,
  p_bienes jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_grupo uuid := extensions.gen_random_uuid();
  v_operador uuid := auth.uid();
  v_cantidad integer;
begin
  if not inventario.tiene_permiso('bienes inventariables', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para registrar bienes';
  end if;

  if v_operador is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada';
  end if;

  if nullif(btrim(p_descripcion), '') is null then
    raise exception using errcode = '22023', message = 'La descripción es obligatoria';
  end if;

  if p_requisicion is null
    or jsonb_typeof(p_requisicion) <> 'object'
    or nullif(btrim(p_requisicion ->> 'clave'), '') is null
    or nullif(btrim(p_requisicion ->> 'anio'), '') is null
    or nullif(btrim(p_requisicion ->> 'numero_global'), '') is null
    or nullif(btrim(p_requisicion ->> 'accion'), '') is null
  then
    raise exception using errcode = '22023', message = 'La referencia de requisición está incompleta';
  end if;

  if p_bienes is null
    or jsonb_typeof(p_bienes) <> 'array'
    or jsonb_array_length(p_bienes) = 0
    or jsonb_array_length(p_bienes) > 100
  then
    raise exception using errcode = '22023', message = 'El lote debe contener entre 1 y 100 bienes';
  end if;

  if not exists (
    select 1 from inventario.tipos_bien
    where id = p_tipo_bien_id and es_activo
  ) then
    raise exception using errcode = '22023', message = 'El tipo de bien no existe o está inactivo';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_bienes) as fila
    where nullif(btrim(fila ->> 'numero_inventario'), '') is null
      or nullif(btrim(fila ->> 'valor'), '') is null
      or nullif(btrim(fila ->> 'responsable_id'), '') is null
      or nullif(btrim(fila ->> 'instalacion_id'), '') is null
  ) then
    raise exception using errcode = '22023', message = 'Todas las filas requieren inventario, valor, responsable e instalación';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_bienes) as fila
    where (fila ->> 'valor')::numeric < 0
      or scale((fila ->> 'valor')::numeric) > 2
  ) then
    raise exception using errcode = '22023', message = 'Los valores deben ser no negativos y tener máximo dos decimales';
  end if;

  if jsonb_array_length(p_bienes) <> (
    select count(distinct inventario.normalizar_inventario(fila ->> 'numero_inventario'))
    from jsonb_array_elements(p_bienes) as fila
  ) then
    raise exception using errcode = '23505', message = 'El lote contiene números de inventario duplicados';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_bienes) as fila
    where not exists (
      select 1
      from public.vw_colaboradores as colaborador
      where colaborador.id = (fila ->> 'responsable_id')::uuid
        and colaborador.es_activo = true
    )
  ) then
    raise exception using errcode = '22023', message = 'Uno o más responsables no existen o están inactivos';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_bienes) as fila
    where not inventario.instalacion_seleccionable((fila ->> 'instalacion_id')::uuid)
      or not inventario.instalacion_en_alcance((fila ->> 'instalacion_id')::uuid)
  ) then
    raise exception using errcode = '22023', message = 'Una o más instalaciones están inactivas o fuera de su alcance';
  end if;

  insert into inventario.bienes (
    grupo_ingreso_id, numero_inventario, tipo_bien_id, descripcion, marca,
    modelo, es_fungible, serie, valor, operador_id, responsable_id,
    instalacion_id, requisicion_clave, requisicion_anio,
    requisicion_numero_global, requisicion_correlativo, requisicion_accion
  )
  select
    v_grupo,
    btrim(fila ->> 'numero_inventario'),
    p_tipo_bien_id,
    btrim(p_descripcion),
    nullif(btrim(p_marca), ''),
    nullif(btrim(p_modelo), ''),
    coalesce(p_es_fungible, false),
    nullif(btrim(fila ->> 'serie'), ''),
    (fila ->> 'valor')::numeric(14, 2),
    v_operador,
    (fila ->> 'responsable_id')::uuid,
    (fila ->> 'instalacion_id')::uuid,
    btrim(p_requisicion ->> 'clave'),
    (p_requisicion ->> 'anio')::integer,
    (p_requisicion ->> 'numero_global')::integer,
    nullif(btrim(p_requisicion ->> 'correlativo'), ''),
    btrim(p_requisicion ->> 'accion')
  from jsonb_array_elements(p_bienes) as fila;

  get diagnostics v_cantidad = row_count;

  return jsonb_build_object(
    'grupo_ingreso_id', v_grupo,
    'cantidad', v_cantidad
  );
end;
$$;

create or replace function public.inventario_confirmar_borrador_alta(
  p_borrador_id uuid,
  p_version integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_borrador inventario.altas_bienes_borrador%rowtype;
  v_resultado jsonb;
  v_requisicion jsonb;
  v_bienes jsonb;
begin
  if auth.uid() is null
    or not inventario.tiene_permiso('bienes inventariables', 'editar')
  then
    raise exception using errcode = '42501', message = 'No tiene permiso para confirmar altas de bienes';
  end if;

  select * into v_borrador
  from inventario.altas_bienes_borrador
  where id = p_borrador_id
  for update;

  if v_borrador.id is null
    or not inventario.puede_acceder_borrador_alta(v_borrador.creado_por, v_borrador.datos)
  then
    raise exception using errcode = 'P0002', message = 'Borrador no encontrado';
  end if;

  if v_borrador.estado = 'confirmado' then
    return jsonb_build_object(
      'draftId', v_borrador.id,
      'entryGroupId', v_borrador.grupo_ingreso_id,
      'assetCount', jsonb_array_length(coalesce(v_borrador.datos -> 'assets', '[]'::jsonb)),
      'alreadyConfirmed', true
    );
  end if;

  if v_borrador.estado <> 'borrador' then
    raise exception using errcode = 'P0001', message = 'El borrador fue descartado';
  end if;

  if p_version is null or p_version <> v_borrador.version then
    raise exception using errcode = '40001', message = 'El borrador fue modificado por otro usuario; vuelva a cargarlo';
  end if;

  v_requisicion := v_borrador.datos -> 'requisition';
  v_bienes := coalesce((
    select jsonb_agg(jsonb_build_object(
      'numero_inventario', fila ->> 'inventoryNumber',
      'serie', fila ->> 'serialNumber',
      'valor', fila ->> 'value',
      'responsable_id', fila ->> 'responsibleId',
      'instalacion_id', fila ->> 'facilityId'
    ))
    from jsonb_array_elements(coalesce(v_borrador.datos -> 'assets', '[]'::jsonb)) as fila
  ), '[]'::jsonb);

  select public.inventario_crear_lote_bienes(
    nullif(v_borrador.datos ->> 'assetTypeId', '')::uuid,
    v_borrador.datos ->> 'description',
    coalesce(v_borrador.datos ->> 'brand', ''),
    coalesce(v_borrador.datos ->> 'model', ''),
    coalesce((v_borrador.datos ->> 'isFungible')::boolean, false),
    jsonb_build_object(
      'clave', v_requisicion ->> 'displayKey',
      'anio', v_requisicion ->> 'year',
      'numero_global', v_requisicion ->> 'globalNumber',
      'correlativo', v_requisicion ->> 'correlation',
      'accion', v_requisicion ->> 'action'
    ),
    v_bienes
  ) into v_resultado;

  update inventario.altas_bienes_borrador
  set estado = 'confirmado',
      actualizado_por = auth.uid(),
      version = version + 1,
      grupo_ingreso_id = (v_resultado ->> 'grupo_ingreso_id')::uuid,
      confirmado_at = statement_timestamp(),
      updated_at = statement_timestamp()
  where id = v_borrador.id;

  return jsonb_build_object(
    'draftId', v_borrador.id,
    'entryGroupId', v_resultado ->> 'grupo_ingreso_id',
    'assetCount', (v_resultado ->> 'cantidad')::integer,
    'alreadyConfirmed', false
  );
end;
$$;

create or replace function public.inventario_descartar_borrador_alta(
  p_borrador_id uuid,
  p_version integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_borrador inventario.altas_bienes_borrador%rowtype;
begin
  if auth.uid() is null
    or not inventario.tiene_permiso('bienes inventariables', 'editar')
  then
    raise exception using errcode = '42501', message = 'No tiene permiso para descartar borradores de bienes';
  end if;

  select * into v_borrador
  from inventario.altas_bienes_borrador
  where id = p_borrador_id
  for update;

  if v_borrador.id is null
    or not inventario.puede_acceder_borrador_alta(v_borrador.creado_por, v_borrador.datos)
  then
    raise exception using errcode = 'P0002', message = 'Borrador no encontrado';
  end if;

  if v_borrador.estado = 'descartado' then
    return jsonb_build_object('id', v_borrador.id, 'status', 'descartado');
  end if;

  if v_borrador.estado <> 'borrador' then
    raise exception using errcode = 'P0001', message = 'Un alta confirmada no puede descartarse';
  end if;

  if p_version is null or p_version <> v_borrador.version then
    raise exception using errcode = '40001', message = 'El borrador fue modificado por otro usuario; vuelva a cargarlo';
  end if;

  update inventario.altas_bienes_borrador
  set estado = 'descartado',
      actualizado_por = auth.uid(),
      version = version + 1,
      descartado_at = statement_timestamp(),
      updated_at = statement_timestamp()
  where id = v_borrador.id;

  return jsonb_build_object('id', v_borrador.id, 'status', 'descartado');
end;
$$;

create or replace function public.inventario_editar_bien(
  p_bien_id uuid,
  p_datos jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_requisicion jsonb := p_datos -> 'requisicion';
begin
  if not inventario.tiene_permiso('bienes inventariables', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para corregir bienes';
  end if;

  if p_bien_id is null or jsonb_typeof(p_datos) <> 'object'
    or nullif(btrim(p_datos ->> 'numero_inventario'), '') is null
    or nullif(btrim(p_datos ->> 'descripcion'), '') is null
    or nullif(btrim(p_datos ->> 'valor'), '') is null
    or nullif(btrim(p_datos ->> 'tipo_bien_id'), '') is null
    or nullif(btrim(p_datos ->> 'responsable_id'), '') is null
    or nullif(btrim(p_datos ->> 'instalacion_id'), '') is null
  then
    raise exception using errcode = '22023', message = 'Número, tipo, descripción, valor, responsable e instalación son obligatorios';
  end if;

  if (p_datos ->> 'valor')::numeric < 0
    or scale((p_datos ->> 'valor')::numeric) > 2
  then
    raise exception using errcode = '22023', message = 'El valor debe ser no negativo y tener máximo dos decimales';
  end if;

  if v_requisicion is not null and (
    jsonb_typeof(v_requisicion) <> 'object'
    or nullif(btrim(v_requisicion ->> 'clave'), '') is null
    or nullif(btrim(v_requisicion ->> 'anio'), '') is null
    or nullif(btrim(v_requisicion ->> 'numero_global'), '') is null
    or nullif(btrim(v_requisicion ->> 'accion'), '') is null
  ) then
    raise exception using errcode = '22023', message = 'La requisición debe estar completa o permanecer vacía';
  end if;

  if not exists (
      select 1 from inventario.tipos_bien
      where id = (p_datos ->> 'tipo_bien_id')::uuid and es_activo
    )
    or not exists (
      select 1 from public.vw_colaboradores
      where id = (p_datos ->> 'responsable_id')::uuid and es_activo
    )
    or not inventario.instalacion_seleccionable((p_datos ->> 'instalacion_id')::uuid)
    or not inventario.instalacion_en_alcance((p_datos ->> 'instalacion_id')::uuid)
  then
    raise exception using errcode = '22023', message = 'Tipo, responsable o instalación no están activos o dentro de su alcance';
  end if;

  perform pg_catalog.set_config('inventario.editando_bien', '1', true);

  update inventario.bienes
  set numero_inventario = btrim(p_datos ->> 'numero_inventario'),
      tipo_bien_id = (p_datos ->> 'tipo_bien_id')::uuid,
      descripcion = btrim(p_datos ->> 'descripcion'),
      marca = nullif(btrim(p_datos ->> 'marca'), ''),
      modelo = nullif(btrim(p_datos ->> 'modelo'), ''),
      serie = nullif(btrim(p_datos ->> 'serie'), ''),
      valor = (p_datos ->> 'valor')::numeric(14, 2),
      responsable_id = (p_datos ->> 'responsable_id')::uuid,
      instalacion_id = (p_datos ->> 'instalacion_id')::uuid,
      requisicion_clave = case when v_requisicion is null then null else btrim(v_requisicion ->> 'clave') end,
      requisicion_anio = case when v_requisicion is null then requisicion_anio else (v_requisicion ->> 'anio')::integer end,
      requisicion_numero_global = case when v_requisicion is null then null else (v_requisicion ->> 'numero_global')::integer end,
      requisicion_correlativo = case when v_requisicion is null then null else nullif(btrim(v_requisicion ->> 'correlativo'), '') end,
      requisicion_accion = case when v_requisicion is null then null else btrim(v_requisicion ->> 'accion') end,
      es_fungible = coalesce((p_datos ->> 'es_fungible')::boolean, false)
  where id = p_bien_id;

  if not found then
    raise exception using errcode = 'P0002', message = 'Bien no encontrado';
  end if;

  return jsonb_build_object('id', p_bien_id);
end;
$$;

revoke all on function public.inventario_listar_borradores_alta(),
  public.inventario_obtener_borrador_alta(uuid),
  public.inventario_guardar_borrador_alta(jsonb, uuid, integer),
  public.inventario_confirmar_borrador_alta(uuid, integer),
  public.inventario_descartar_borrador_alta(uuid, integer)
  from public, anon;

grant execute on function public.inventario_listar_borradores_alta(),
  public.inventario_obtener_borrador_alta(uuid),
  public.inventario_guardar_borrador_alta(jsonb, uuid, integer),
  public.inventario_confirmar_borrador_alta(uuid, integer),
  public.inventario_descartar_borrador_alta(uuid, integer)
  to authenticated;

commit;

-- Fuerza a PostgREST a descubrir inmediatamente las RPC recién creadas.
notify pgrst, 'reload schema';

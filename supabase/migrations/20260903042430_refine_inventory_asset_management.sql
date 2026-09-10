-- Refina el alta de bienes y convierte los vales en entregas con un único
-- emisor y receptor. El esquema privado continúa fuera del Data API.

alter table inventario.bienes
  add column if not exists marca text,
  add column if not exists modelo text,
  add column if not exists es_fungible boolean not null default false,
  alter column numero_inventario drop not null,
  alter column valor drop not null,
  alter column responsable_id drop not null,
  alter column instalacion_id drop not null,
  alter column requisicion_clave drop not null,
  alter column requisicion_numero_global drop not null,
  alter column requisicion_accion drop not null,
  add constraint bienes_marca_nonempty
    check (marca is null or btrim(marca) <> ''),
  add constraint bienes_modelo_nonempty
    check (modelo is null or btrim(modelo) <> '');

alter table inventario.vales_traslado
  add column origen_responsable_id uuid
    references rrhh.colaboradores(id) on delete restrict,
  add column origen_instalacion_id uuid
    references infraestructura.instalaciones_deportivas(id) on delete restrict;

do $$
begin
  if exists (
    select 1
    from inventario.vales_traslado as vale
    left join (
      select
        detalle.vale_id,
        count(distinct (
          detalle.origen_responsable_id,
          detalle.origen_instalacion_id
        )) as cantidad_origenes
      from inventario.vales_bienes as detalle
      group by detalle.vale_id
    ) as origen on origen.vale_id = vale.id
    where coalesce(origen.cantidad_origenes, 0) <> 1
  ) then
    raise exception using
      errcode = '23514',
      message = 'No se puede migrar: existen vales sin un origen único';
  end if;

  if exists (
    select 1
    from inventario.vales_traslado as vale
    join inventario.vales_bienes as detalle on detalle.vale_id = vale.id
    where detalle.origen_responsable_id = vale.destino_responsable_id
  ) then
    raise exception using
      errcode = '23514',
      message = 'No se puede migrar: existen vales con el mismo emisor y receptor';
  end if;
end;
$$;

update inventario.vales_traslado as vale
set
  origen_responsable_id = origen.origen_responsable_id,
  origen_instalacion_id = origen.origen_instalacion_id
from (
  select
    detalle.vale_id,
    min(detalle.origen_responsable_id::text)::uuid as origen_responsable_id,
    min(detalle.origen_instalacion_id::text)::uuid as origen_instalacion_id
  from inventario.vales_bienes as detalle
  group by detalle.vale_id
) as origen
where origen.vale_id = vale.id;

alter table inventario.vales_traslado
  alter column origen_responsable_id set not null,
  alter column origen_instalacion_id set not null,
  add constraint vales_emisor_receptor_distintos
    check (origen_responsable_id <> destino_responsable_id);

create index bienes_marca_trgm_idx
on inventario.bienes using gin (marca extensions.gin_trgm_ops);

create index bienes_modelo_trgm_idx
on inventario.bienes using gin (modelo extensions.gin_trgm_ops);

create index vales_origen_responsable_idx
on inventario.vales_traslado (origen_responsable_id);

create index vales_origen_instalacion_idx
on inventario.vales_traslado (origen_instalacion_id);

create or replace function inventario.proteger_bien()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if coalesce(current_setting('inventario.editando_bien', true), '') = '1' then
    return new;
  end if;

  if (
    new.grupo_ingreso_id,
    new.numero_inventario,
    new.tipo_bien_id,
    new.descripcion,
    new.marca,
    new.modelo,
    new.serie,
    new.valor,
    new.operador_id,
    new.requisicion_clave,
    new.requisicion_anio,
    new.requisicion_numero_global,
    new.requisicion_correlativo,
    new.requisicion_accion,
    new.created_at
  ) is distinct from (
    old.grupo_ingreso_id,
    old.numero_inventario,
    old.tipo_bien_id,
    old.descripcion,
    old.marca,
    old.modelo,
    old.serie,
    old.valor,
    old.operador_id,
    old.requisicion_clave,
    old.requisicion_anio,
    old.requisicion_numero_global,
    old.requisicion_correlativo,
    old.requisicion_accion,
    old.created_at
  ) then
    raise exception using errcode = 'P0001', message = 'El bien solo puede corregirse mediante la operación autorizada';
  end if;

  if (new.responsable_id, new.instalacion_id)
      is distinct from (old.responsable_id, old.instalacion_id)
    and coalesce(current_setting('inventario.confirmando_vale', true), '') <> '1'
  then
    raise exception using errcode = 'P0001', message = 'La situación vigente solo cambia al confirmar un vale';
  end if;

  return new;
end;
$$;

create or replace function inventario.proteger_vale_confirmado()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.estado is distinct from old.estado then
    if old.estado = 'borrador' and new.estado = 'trasladado' then
      if coalesce(current_setting('inventario.confirmando_vale', true), '') <> '1'
        or not inventario.tiene_permiso('vales de inventario', 'editar')
      then
        raise exception using errcode = 'P0001', message = 'El vale solo puede confirmarse mediante la operación transaccional';
      end if;
    elsif old.estado = 'borrador' and new.estado = 'anulado' then
      if coalesce(current_setting('inventario.anulando_vale', true), '') <> '1'
        or not inventario.tiene_permiso('vales de inventario', 'eliminar')
      then
        raise exception using errcode = '42501', message = 'El vale solo puede anularse con el permiso correspondiente';
      end if;
    elsif old.estado = 'trasladado' and new.estado = 'cerrado' then
      if coalesce(current_setting('inventario.cerrando_vale', true), '') <> '1'
        or not inventario.tiene_permiso('vales de inventario', 'editar')
      then
        raise exception using errcode = 'P0001', message = 'El vale solo puede cerrarse mediante la operación documental';
      end if;
    else
      raise exception using errcode = 'P0001', message = 'La transición de estado del vale no está permitida';
    end if;
  end if;

  if old.estado <> 'borrador' and (
    new.anio,
    new.numero,
    new.correlativo,
    new.origen_responsable_id,
    new.origen_instalacion_id,
    new.destino_responsable_id,
    new.destino_instalacion_id,
    new.fecha_traslado,
    new.creado_por,
    new.created_at
  ) is distinct from (
    old.anio,
    old.numero,
    old.correlativo,
    old.origen_responsable_id,
    old.origen_instalacion_id,
    old.destino_responsable_id,
    old.destino_instalacion_id,
    old.fecha_traslado,
    old.creado_por,
    old.created_at
  ) then
    raise exception using errcode = 'P0001', message = 'El traslado confirmado es inmutable';
  end if;

  if old.estado in ('cerrado', 'anulado') and new is distinct from old then
    raise exception using errcode = 'P0001', message = 'El vale está en un estado terminal';
  end if;

  return new;
end;
$$;

drop policy bienes_update_por_vale on inventario.bienes;
create policy bienes_update_autorizado
on inventario.bienes for update to authenticated
using (
  inventario.tiene_permiso('bienes inventariables', 'editar')
  or inventario.tiene_permiso('vales de inventario', 'editar')
)
with check (
  inventario.tiene_permiso('bienes inventariables', 'editar')
  or inventario.tiene_permiso('vales de inventario', 'editar')
);

create or replace view public.vw_inventario_bienes
with (security_invoker = true)
as
select
  bien.id,
  bien.grupo_ingreso_id,
  bien.numero_inventario,
  bien.tipo_bien_id,
  tipo.nombre as tipo_bien,
  bien.descripcion,
  bien.serie,
  bien.valor,
  bien.operador_id,
  bien.responsable_id,
  concat_ws(' ', responsable.nombres, responsable.apellidos) as responsable,
  bien.instalacion_id,
  instalacion.nombre_instalacion as instalacion,
  bien.requisicion_clave,
  bien.requisicion_anio,
  bien.requisicion_numero_global,
  bien.requisicion_correlativo,
  bien.requisicion_accion,
  ultimo_traslado.fecha_traslado as ultima_fecha_traslado,
  bien.created_at,
  bien.updated_at,
  bien.marca,
  bien.modelo,
  bien.es_fungible
from inventario.bienes as bien
join inventario.tipos_bien as tipo on tipo.id = bien.tipo_bien_id
left join public.vw_colaboradores as responsable on responsable.id = bien.responsable_id
left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = bien.instalacion_id
left join lateral (
  select max(vale.fecha_traslado) as fecha_traslado
  from inventario.vales_bienes as detalle
  join inventario.vales_traslado as vale on vale.id = detalle.vale_id
  where detalle.bien_id = bien.id
    and vale.estado in ('trasladado', 'cerrado')
) as ultimo_traslado on true
where inventario.tiene_permiso('bienes inventariables', 'ver');

create or replace view public.vw_inventario_vales
with (security_invoker = true)
as
select
  vale.id,
  vale.anio,
  vale.numero,
  vale.correlativo,
  vale.destino_responsable_id,
  concat_ws(' ', responsable_destino.nombres, responsable_destino.apellidos) as destino_responsable,
  vale.destino_instalacion_id,
  instalacion_destino.nombre_instalacion as destino_instalacion,
  vale.fecha_traslado,
  vale.fecha_envio_digital,
  vale.fecha_recepcion_fisica,
  vale.fecha_entrega_compras,
  vale.enlace_onedrive,
  vale.estado,
  vale.creado_por,
  count(detalle.bien_id)::integer as cantidad_bienes,
  vale.created_at,
  vale.updated_at,
  vale.origen_responsable_id,
  concat_ws(' ', responsable_origen.nombres, responsable_origen.apellidos) as origen_responsable,
  vale.origen_instalacion_id,
  instalacion_origen.nombre_instalacion as origen_instalacion
from inventario.vales_traslado as vale
left join inventario.vales_bienes as detalle on detalle.vale_id = vale.id
left join public.vw_colaboradores as responsable_destino
  on responsable_destino.id = vale.destino_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_destino
  on instalacion_destino.id = vale.destino_instalacion_id
left join public.vw_colaboradores as responsable_origen
  on responsable_origen.id = vale.origen_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_origen
  on instalacion_origen.id = vale.origen_instalacion_id
where inventario.tiene_permiso('vales de inventario', 'ver')
group by
  vale.id,
  responsable_destino.nombres,
  responsable_destino.apellidos,
  instalacion_destino.nombre_instalacion,
  responsable_origen.nombres,
  responsable_origen.apellidos,
  instalacion_origen.nombre_instalacion;

drop function public.inventario_crear_lote_bienes(uuid, text, jsonb, jsonb);

create function public.inventario_crear_lote_bienes(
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

  if jsonb_typeof(p_requisicion) <> 'object'
    or nullif(btrim(p_requisicion ->> 'clave'), '') is null
    or nullif(btrim(p_requisicion ->> 'anio'), '') is null
    or nullif(btrim(p_requisicion ->> 'numero_global'), '') is null
    or nullif(btrim(p_requisicion ->> 'accion'), '') is null
  then
    raise exception using errcode = '22023', message = 'La referencia de requisición está incompleta';
  end if;

  if jsonb_typeof(p_bienes) <> 'array' or jsonb_array_length(p_bienes) = 0 then
    raise exception using errcode = '22023', message = 'El lote debe contener al menos un bien';
  end if;

  if not exists (
    select 1
    from inventario.tipos_bien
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

  if (
    select count(*)
    from jsonb_array_elements(p_bienes)
  ) <> (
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
    where not exists (
      select 1
      from public.vw_instalaciones_deportivas as instalacion
      where instalacion.id = (fila ->> 'instalacion_id')::uuid
        and instalacion.es_activo = true
    )
  ) then
    raise exception using errcode = '22023', message = 'Una o más instalaciones no existen o están inactivas';
  end if;

  insert into inventario.bienes (
    grupo_ingreso_id,
    numero_inventario,
    tipo_bien_id,
    descripcion,
    marca,
    modelo,
    es_fungible,
    serie,
    valor,
    operador_id,
    responsable_id,
    instalacion_id,
    requisicion_clave,
    requisicion_anio,
    requisicion_numero_global,
    requisicion_correlativo,
    requisicion_accion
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

create function public.inventario_editar_bien(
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

  if (p_datos ->> 'valor')::numeric < 0 or scale((p_datos ->> 'valor')::numeric) > 2 then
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

  if not exists (select 1 from inventario.tipos_bien where id = (p_datos ->> 'tipo_bien_id')::uuid and es_activo)
    or not exists (select 1 from public.vw_colaboradores where id = (p_datos ->> 'responsable_id')::uuid and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = (p_datos ->> 'instalacion_id')::uuid and es_activo)
  then
    raise exception using errcode = '22023', message = 'Tipo, responsable o instalación no están activos';
  end if;

  perform pg_catalog.set_config('inventario.editando_bien', '1', true);

  update inventario.bienes
  set
    numero_inventario = btrim(p_datos ->> 'numero_inventario'),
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

drop function public.inventario_crear_vale(uuid, uuid, uuid[]);

create function public.inventario_crear_vale(
  p_origen_responsable_id uuid,
  p_origen_instalacion_id uuid,
  p_destino_responsable_id uuid,
  p_destino_instalacion_id uuid,
  p_bienes uuid[]
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_anio integer := extract(year from timezone('America/Guatemala', statement_timestamp()))::integer;
  v_numero integer;
  v_correlativo text;
  v_vale_id uuid;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para crear vales';
  end if;

  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada';
  end if;

  if p_origen_responsable_id is null or p_origen_instalacion_id is null
    or p_destino_responsable_id is null or p_destino_instalacion_id is null
    or p_origen_responsable_id = p_destino_responsable_id
  then
    raise exception using errcode = '22023', message = 'El emisor y el receptor son obligatorios y deben ser distintos';
  end if;

  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0 then
    raise exception using errcode = '22023', message = 'El vale debe contener al menos un bien';
  end if;

  if exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id)
  then
    raise exception using errcode = '23505', message = 'Un bien no puede repetirse dentro del vale';
  end if;

  if not exists (select 1 from public.vw_colaboradores where id = p_origen_responsable_id and es_activo)
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_origen_instalacion_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id and es_activo)
  then
    raise exception using errcode = '22023', message = 'Emisor, receptor o instalación no están activos';
  end if;

  if (
    select count(*)
    from inventario.bienes as bien
    where bien.id = any(p_bienes)
      and bien.responsable_id = p_origen_responsable_id
      and bien.instalacion_id = p_origen_instalacion_id
  ) <> cardinality(p_bienes) then
    raise exception using errcode = '22023', message = 'Todos los bienes deben pertenecer al emisor y su instalación vigente';
  end if;

  insert into inventario.correlativos_vale as contador (anio, ultimo_numero)
  values (v_anio, 1)
  on conflict (anio) do update
  set ultimo_numero = contador.ultimo_numero + 1
  returning ultimo_numero into v_numero;

  v_correlativo := format('SGN-%s-%s', lpad(v_numero::text, 3, '0'), v_anio);

  insert into inventario.vales_traslado (
    anio,
    numero,
    correlativo,
    origen_responsable_id,
    origen_instalacion_id,
    destino_responsable_id,
    destino_instalacion_id,
    creado_por
  )
  values (
    v_anio,
    v_numero,
    v_correlativo,
    p_origen_responsable_id,
    p_origen_instalacion_id,
    p_destino_responsable_id,
    p_destino_instalacion_id,
    auth.uid()
  )
  returning id into v_vale_id;

  insert into inventario.vales_bienes (
    vale_id,
    bien_id,
    origen_responsable_id,
    origen_instalacion_id
  )
  select
    v_vale_id,
    bien.id,
    bien.responsable_id,
    bien.instalacion_id
  from inventario.bienes as bien
  where bien.id = any(p_bienes);

  return jsonb_build_object(
    'id', v_vale_id,
    'correlativo', v_correlativo,
    'estado', 'borrador'
  );
end;
$$;

drop function public.inventario_editar_vale(uuid, uuid, uuid, uuid[]);

create function public.inventario_editar_vale(
  p_vale_id uuid,
  p_origen_responsable_id uuid,
  p_origen_instalacion_id uuid,
  p_destino_responsable_id uuid,
  p_destino_instalacion_id uuid,
  p_bienes uuid[]
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_estado text;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para editar vales';
  end if;

  select estado into v_estado
  from inventario.vales_traslado
  where id = p_vale_id
  for update;

  if v_estado is null then
    raise exception using errcode = 'P0002', message = 'Vale no encontrado';
  end if;

  if v_estado <> 'borrador' then
    raise exception using errcode = 'P0001', message = 'Solo se pueden editar vales en borrador';
  end if;

  if p_origen_responsable_id is null or p_origen_instalacion_id is null
    or p_destino_responsable_id is null or p_destino_instalacion_id is null
    or p_origen_responsable_id = p_destino_responsable_id
  then
    raise exception using errcode = '22023', message = 'El emisor y el receptor son obligatorios y deben ser distintos';
  end if;

  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0
    or exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id)
  then
    raise exception using errcode = '22023', message = 'El vale requiere bienes únicos';
  end if;

  if not exists (select 1 from public.vw_colaboradores where id = p_origen_responsable_id and es_activo)
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_origen_instalacion_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id and es_activo)
  then
    raise exception using errcode = '22023', message = 'Emisor, receptor o instalación no están activos';
  end if;

  if (
    select count(*)
    from inventario.bienes as bien
    where bien.id = any(p_bienes)
      and bien.responsable_id = p_origen_responsable_id
      and bien.instalacion_id = p_origen_instalacion_id
  ) <> cardinality(p_bienes) then
    raise exception using errcode = '22023', message = 'Todos los bienes deben pertenecer al emisor y su instalación vigente';
  end if;

  update inventario.vales_traslado
  set
    origen_responsable_id = p_origen_responsable_id,
    origen_instalacion_id = p_origen_instalacion_id,
    destino_responsable_id = p_destino_responsable_id,
    destino_instalacion_id = p_destino_instalacion_id
  where id = p_vale_id;

  delete from inventario.vales_bienes where vale_id = p_vale_id;

  insert into inventario.vales_bienes (
    vale_id,
    bien_id,
    origen_responsable_id,
    origen_instalacion_id
  )
  select
    p_vale_id,
    bien.id,
    bien.responsable_id,
    bien.instalacion_id
  from inventario.bienes as bien
  where bien.id = any(p_bienes);

  return jsonb_build_object('id', p_vale_id, 'estado', 'borrador');
end;
$$;

create or replace function public.inventario_confirmar_vale(
  p_vale_id uuid,
  p_fecha_traslado date
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_vale inventario.vales_traslado%rowtype;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para confirmar vales';
  end if;

  if p_fecha_traslado is null then
    raise exception using errcode = '22023', message = 'La fecha de traslado es obligatoria';
  end if;

  select * into v_vale
  from inventario.vales_traslado
  where id = p_vale_id
  for update;

  if v_vale.id is null then
    raise exception using errcode = 'P0002', message = 'Vale no encontrado';
  end if;

  if v_vale.estado <> 'borrador' then
    raise exception using errcode = 'P0001', message = 'Solo se pueden confirmar vales en borrador';
  end if;

  if not exists (select 1 from inventario.vales_bienes where vale_id = p_vale_id) then
    raise exception using errcode = '22023', message = 'El vale no contiene bienes';
  end if;

  if not exists (select 1 from public.vw_colaboradores where id = v_vale.origen_responsable_id and es_activo)
    or not exists (select 1 from public.vw_colaboradores where id = v_vale.destino_responsable_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = v_vale.origen_instalacion_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = v_vale.destino_instalacion_id and es_activo)
  then
    raise exception using errcode = '40001', message = 'El emisor, receptor o instalación del vale ya no están activos';
  end if;

  perform bien.id
  from inventario.bienes as bien
  join inventario.vales_bienes as detalle on detalle.bien_id = bien.id
  where detalle.vale_id = p_vale_id
  order by bien.id
  for update of bien;

  if exists (
    select 1
    from inventario.vales_bienes as detalle
    join inventario.bienes as bien on bien.id = detalle.bien_id
    where detalle.vale_id = p_vale_id
      and (
        detalle.origen_responsable_id is distinct from v_vale.origen_responsable_id
        or detalle.origen_instalacion_id is distinct from v_vale.origen_instalacion_id
        or bien.responsable_id is distinct from v_vale.origen_responsable_id
        or bien.instalacion_id is distinct from v_vale.origen_instalacion_id
      )
  ) then
    raise exception using errcode = '40001', message = 'El origen de uno o más bienes cambió; actualice el borrador';
  end if;

  perform pg_catalog.set_config('inventario.confirmando_vale', '1', true);

  update inventario.bienes as bien
  set
    responsable_id = v_vale.destino_responsable_id,
    instalacion_id = v_vale.destino_instalacion_id
  from inventario.vales_bienes as detalle
  where detalle.vale_id = p_vale_id
    and detalle.bien_id = bien.id;

  update inventario.vales_traslado
  set
    fecha_traslado = p_fecha_traslado,
    estado = 'trasladado'
  where id = p_vale_id;

  return jsonb_build_object(
    'id', p_vale_id,
    'estado', 'trasladado',
    'fecha_traslado', p_fecha_traslado
  );
end;
$$;

drop function public.inventario_buscar_bienes(text, integer, integer);

create function public.inventario_buscar_bienes(
  p_termino text default '',
  p_sin_responsable boolean default false,
  p_pagina integer default 1,
  p_tamano integer default 20
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_termino text := btrim(coalesce(p_termino, ''));
  v_pagina integer := greatest(coalesce(p_pagina, 1), 1);
  v_tamano integer := least(greatest(coalesce(p_tamano, 20), 1), 100);
  v_resultado jsonb;
begin
  if not inventario.tiene_permiso('bienes inventariables', 'ver') then
    raise exception using errcode = '42501', message = 'No tiene permiso para consultar bienes';
  end if;

  with filtrados as (
    select *
    from public.vw_inventario_bienes as bien
    where (not p_sin_responsable or bien.responsable_id is null)
      and (v_termino = ''
      or bien.numero_inventario ilike '%' || v_termino || '%'
      or coalesce(bien.serie, '') ilike '%' || v_termino || '%'
      or bien.descripcion ilike '%' || v_termino || '%'
      or coalesce(bien.marca, '') ilike '%' || v_termino || '%'
      or coalesce(bien.modelo, '') ilike '%' || v_termino || '%'
      or bien.tipo_bien ilike '%' || v_termino || '%'
      or bien.responsable ilike '%' || v_termino || '%'
      or bien.instalacion ilike '%' || v_termino || '%'
      or bien.requisicion_clave ilike '%' || v_termino || '%'
      or bien.requisicion_anio::text ilike '%' || v_termino || '%'
      or bien.requisicion_numero_global::text ilike '%' || v_termino || '%'
      or coalesce(bien.requisicion_correlativo, '') ilike '%' || v_termino || '%'
      or coalesce(bien.requisicion_accion, '') ilike '%' || v_termino || '%')
  ), pagina as (
    select *
    from filtrados
    order by created_at desc, id
    limit v_tamano
    offset (v_pagina - 1) * v_tamano
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(item) order by item.created_at desc, item.id) from pagina as item), '[]'::jsonb),
    'total', (select count(*) from filtrados),
    'pagina', v_pagina,
    'tamano', v_tamano
  ) into v_resultado;

  return v_resultado;
end;
$$;

drop function public.inventario_buscar_bienes_operacion(text, text, integer, integer);

create function public.inventario_buscar_bienes_operacion(
  p_contexto text,
  p_responsable_id uuid default null,
  p_instalacion_id uuid default null,
  p_tipo_bien_id uuid default null,
  p_termino text default '',
  p_pagina integer default 1,
  p_tamano integer default 50
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_termino text := btrim(coalesce(p_termino, ''));
  v_pagina integer := greatest(coalesce(p_pagina, 1), 1);
  v_tamano integer := least(greatest(coalesce(p_tamano, 50), 1), 100);
  v_resultado jsonb;
begin
  if p_contexto = 'vale' then
    if not inventario.tiene_permiso('vales de inventario', 'editar') then
      raise exception using errcode = '42501', message = 'No tiene permiso para seleccionar bienes en vales';
    end if;

    if p_responsable_id is null or p_instalacion_id is null then
      raise exception using errcode = '22023', message = 'Seleccione emisor e instalación de origen';
    end if;
  elsif p_contexto = 'mantenimiento' then
    if not inventario.tiene_permiso('mantenimientos de bienes', 'editar') then
      raise exception using errcode = '42501', message = 'No tiene permiso para seleccionar bienes en mantenimientos';
    end if;
  else
    raise exception using errcode = '22023', message = 'El contexto de consulta no es válido';
  end if;

  with disponibles as (
    select
      bien.id,
      bien.grupo_ingreso_id,
      bien.numero_inventario,
      bien.tipo_bien_id,
      tipo.nombre as tipo_bien,
      bien.descripcion,
      bien.serie,
      bien.valor,
      bien.operador_id,
      bien.responsable_id,
      concat_ws(' ', responsable.nombres, responsable.apellidos) as responsable,
      bien.instalacion_id,
      instalacion.nombre_instalacion as instalacion,
      bien.requisicion_clave,
      bien.requisicion_anio,
      bien.requisicion_numero_global,
      bien.requisicion_correlativo,
      bien.requisicion_accion,
      ultimo_traslado.fecha_traslado as ultima_fecha_traslado,
      bien.created_at,
      bien.updated_at,
      bien.marca,
      bien.modelo,
      bien.es_fungible
    from inventario.bienes as bien
    join inventario.tipos_bien as tipo on tipo.id = bien.tipo_bien_id
    left join public.vw_colaboradores as responsable on responsable.id = bien.responsable_id
    left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = bien.instalacion_id
    left join lateral (
      select max(vale.fecha_traslado) as fecha_traslado
      from inventario.vales_bienes as detalle
      join inventario.vales_traslado as vale on vale.id = detalle.vale_id
      where detalle.bien_id = bien.id
        and vale.estado in ('trasladado', 'cerrado')
    ) as ultimo_traslado on true
    where (
      p_contexto <> 'vale'
      or (
        bien.responsable_id = p_responsable_id
        and bien.instalacion_id = p_instalacion_id
      )
    )
      and (p_contexto <> 'mantenimiento' or p_instalacion_id is null or bien.instalacion_id = p_instalacion_id)
      and (p_tipo_bien_id is null or bien.tipo_bien_id = p_tipo_bien_id)
  ), filtrados as (
    select *
    from disponibles as bien
    where v_termino = ''
      or bien.numero_inventario ilike '%' || v_termino || '%'
      or coalesce(bien.serie, '') ilike '%' || v_termino || '%'
      or bien.descripcion ilike '%' || v_termino || '%'
      or coalesce(bien.marca, '') ilike '%' || v_termino || '%'
      or coalesce(bien.modelo, '') ilike '%' || v_termino || '%'
      or bien.tipo_bien ilike '%' || v_termino || '%'
      or bien.responsable ilike '%' || v_termino || '%'
      or bien.instalacion ilike '%' || v_termino || '%'
      or bien.requisicion_clave ilike '%' || v_termino || '%'
  ), pagina as (
    select *
    from filtrados
    order by created_at desc, id
    limit v_tamano
    offset (v_pagina - 1) * v_tamano
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(item) order by item.created_at desc, item.id) from pagina as item), '[]'::jsonb),
    'total', (select count(*) from filtrados),
    'pagina', v_pagina,
    'tamano', v_tamano
  ) into v_resultado;

  return v_resultado;
end;
$$;

revoke execute on function public.inventario_crear_lote_bienes(uuid, text, text, text, boolean, jsonb, jsonb) from public, anon;
revoke execute on function public.inventario_editar_bien(uuid, jsonb) from public, anon;
revoke execute on function public.inventario_crear_vale(uuid, uuid, uuid, uuid, uuid[]) from public, anon;
revoke execute on function public.inventario_editar_vale(uuid, uuid, uuid, uuid, uuid, uuid[]) from public, anon;
revoke execute on function public.inventario_buscar_bienes(text, boolean, integer, integer) from public, anon;
revoke execute on function public.inventario_buscar_bienes_operacion(text, uuid, uuid, uuid, text, integer, integer) from public, anon;

grant execute on function public.inventario_crear_lote_bienes(uuid, text, text, text, boolean, jsonb, jsonb) to authenticated;
grant execute on function public.inventario_editar_bien(uuid, jsonb) to authenticated;
grant execute on function public.inventario_crear_vale(uuid, uuid, uuid, uuid, uuid[]) to authenticated;
grant execute on function public.inventario_editar_vale(uuid, uuid, uuid, uuid, uuid, uuid[]) to authenticated;
grant execute on function public.inventario_buscar_bienes(text, boolean, integer, integer) to authenticated;
grant execute on function public.inventario_buscar_bienes_operacion(text, uuid, uuid, uuid, text, integer, integer) to authenticated;

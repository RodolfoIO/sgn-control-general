begin;

create schema if not exists presupuesto_privado;
revoke all on schema presupuesto_privado from public, anon;
grant usage on schema presupuesto_privado to authenticated;

create or replace function presupuesto_privado.tiene_permiso(p_permiso text)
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
            and pagina.nombre = 'estado de cuenta'
            and case p_permiso
              when 'ver' then acceso.permiso_ver
              when 'editar' then acceso.permiso_editar
              when 'eliminar' then acceso.permiso_eliminar
              else false
            end
        )
      )
  ), false);
$$;

create table presupuesto_privado.presupuesto_asignado (
  id uuid primary key default gen_random_uuid(),
  clave_origen text,
  anio smallint not null check (anio between 1900 and 2200),
  presupuesto numeric(18, 2) not null,
  documento text not null default '' check (length(btrim(documento)) <= 250),
  fecha date not null,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create unique index presupuesto_asignado_clave_origen_uidx
  on presupuesto_privado.presupuesto_asignado (clave_origen)
  where clave_origen is not null;
create index presupuesto_asignado_anio_fecha_idx
  on presupuesto_privado.presupuesto_asignado (anio, fecha desc);

create table presupuesto_privado.traslados_fondos (
  id uuid primary key default gen_random_uuid(),
  clave_origen text,
  traslado text not null check (length(btrim(traslado)) between 1 and 250),
  fecha date not null,
  anio smallint generated always as (extract(year from fecha)::smallint) stored,
  monto numeric(18, 2) not null,
  descripcion text not null default '' check (length(descripcion) <= 2000),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create unique index traslados_fondos_clave_origen_uidx
  on presupuesto_privado.traslados_fondos (clave_origen)
  where clave_origen is not null;
create index traslados_fondos_anio_fecha_idx
  on presupuesto_privado.traslados_fondos (anio, fecha desc);

create table presupuesto_privado.compromisos_presupuestarios (
  id uuid primary key default gen_random_uuid(),
  clave_origen text,
  anio smallint not null check (anio between 1900 and 2200),
  compromiso text not null check (length(btrim(compromiso)) between 1 and 300),
  monto numeric(18, 2) not null,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create unique index compromisos_presupuestarios_clave_origen_uidx
  on presupuesto_privado.compromisos_presupuestarios (clave_origen)
  where clave_origen is not null;
create index compromisos_presupuestarios_anio_idx
  on presupuesto_privado.compromisos_presupuestarios (anio, compromiso);

create table presupuesto_privado.estados_requisiciones (
  id uuid primary key default gen_random_uuid(),
  clave_origen text,
  estado_pedido text not null check (length(btrim(estado_pedido)) between 1 and 180),
  estado_general text not null check (length(btrim(estado_general)) between 1 and 180),
  codificado boolean not null default false,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create unique index estados_requisiciones_clave_origen_uidx
  on presupuesto_privado.estados_requisiciones (clave_origen)
  where clave_origen is not null;
create unique index estados_requisiciones_estado_pedido_uidx
  on presupuesto_privado.estados_requisiciones (estado_pedido);

create table presupuesto_privado.categorias_gasto (
  id uuid primary key default gen_random_uuid(),
  clave_origen text,
  numero_gasto text not null check (length(btrim(numero_gasto)) between 1 and 180),
  tipo_gasto text not null check (length(btrim(tipo_gasto)) between 1 and 180),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create unique index categorias_gasto_clave_origen_uidx
  on presupuesto_privado.categorias_gasto (clave_origen)
  where clave_origen is not null;
create unique index categorias_gasto_numero_gasto_uidx
  on presupuesto_privado.categorias_gasto (numero_gasto);

create table presupuesto_privado.estados_vales (
  id uuid primary key default gen_random_uuid(),
  clave_origen text,
  estado_vale text not null check (length(btrim(estado_vale)) between 1 and 180),
  estado_general text not null check (length(btrim(estado_general)) between 1 and 180),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create unique index estados_vales_clave_origen_uidx
  on presupuesto_privado.estados_vales (clave_origen)
  where clave_origen is not null;
create unique index estados_vales_estado_vale_uidx
  on presupuesto_privado.estados_vales (estado_vale);

create table presupuesto_privado.estados_viaticos (
  id uuid primary key default gen_random_uuid(),
  clave_origen text,
  estado_viatico text not null check (length(btrim(estado_viatico)) between 1 and 180),
  estado_general text not null check (length(btrim(estado_general)) between 1 and 180),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create unique index estados_viaticos_clave_origen_uidx
  on presupuesto_privado.estados_viaticos (clave_origen)
  where clave_origen is not null;
create unique index estados_viaticos_estado_viatico_uidx
  on presupuesto_privado.estados_viaticos (estado_viatico);

create table presupuesto_privado.presupuesto_auditoria (
  id uuid primary key default gen_random_uuid(),
  tipo_registro text not null check (tipo_registro in (
    'presupuesto_asignado',
    'traslados_fondos',
    'compromisos_presupuestarios',
    'estados_requisiciones',
    'categorias_gasto',
    'estados_vales',
    'estados_viaticos'
  )),
  registro_id uuid not null,
  operacion text not null check (operacion in ('crear', 'editar', 'eliminar')),
  datos_anteriores jsonb,
  datos_nuevos jsonb,
  usuario_id uuid references auth.users(id) on delete set null,
  usuario_nombre text not null,
  contexto text not null,
  fecha timestamptz not null default statement_timestamp()
);

create index presupuesto_auditoria_registro_idx
  on presupuesto_privado.presupuesto_auditoria (tipo_registro, registro_id, fecha desc);
create index presupuesto_auditoria_fecha_idx
  on presupuesto_privado.presupuesto_auditoria (fecha desc);

create or replace function presupuesto_privado.actualizar_metadatos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  else
    new.created_at := statement_timestamp();
  end if;
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

create or replace function presupuesto_privado.auditar_cambio()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := (select auth.uid());
  v_usuario_nombre text;
  v_contexto text := nullif(current_setting('app.presupuesto_contexto', true), '');
  v_registro_id uuid;
begin
  select coalesce(
    nullif(btrim(concat_ws(' ', perfil.nombres, perfil.apellidos)), ''),
    usuario.email,
    'Sistema'
  )
  into v_usuario_nombre
  from auth.users as usuario
  left join public.vw_perfil as perfil on perfil.user_id = usuario.id
  where usuario.id = v_usuario_id;

  v_usuario_nombre := coalesce(v_usuario_nombre, 'Administración SQL');
  v_contexto := coalesce(v_contexto, case when v_usuario_id is null then 'administracion_sql' else 'aplicacion' end);

  if tg_op = 'DELETE' then
    v_registro_id := old.id;
  else
    v_registro_id := new.id;
  end if;

  insert into presupuesto_privado.presupuesto_auditoria (
    tipo_registro,
    registro_id,
    operacion,
    datos_anteriores,
    datos_nuevos,
    usuario_id,
    usuario_nombre,
    contexto
  )
  values (
    tg_table_name,
    v_registro_id,
    case tg_op when 'INSERT' then 'crear' when 'UPDATE' then 'editar' else 'eliminar' end,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end,
    v_usuario_id,
    v_usuario_nombre,
    v_contexto
  );

  return null;
end;
$$;

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'presupuesto_asignado',
    'traslados_fondos',
    'compromisos_presupuestarios',
    'estados_requisiciones',
    'categorias_gasto',
    'estados_vales',
    'estados_viaticos'
  ]
  loop
    execute format(
      'create trigger %I before insert or update on presupuesto_privado.%I for each row execute function presupuesto_privado.actualizar_metadatos()',
      v_table || '_metadatos',
      v_table
    );
    execute format(
      'create trigger %I after insert or update or delete on presupuesto_privado.%I for each row execute function presupuesto_privado.auditar_cambio()',
      v_table || '_auditoria',
      v_table
    );
    execute format('alter table presupuesto_privado.%I enable row level security', v_table);
    execute format('revoke all on table presupuesto_privado.%I from public, anon, authenticated', v_table);
  end loop;
end;
$$;

alter table presupuesto_privado.presupuesto_auditoria enable row level security;
revoke all on table presupuesto_privado.presupuesto_auditoria from public, anon, authenticated;

create or replace function presupuesto_privado.texto(
  p_datos jsonb,
  p_campo text,
  p_maximo integer,
  p_obligatorio boolean
)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_valor text := btrim(coalesce(p_datos ->> p_campo, ''));
begin
  if p_obligatorio and length(v_valor) = 0 then
    raise exception using errcode = '22023', message = format('El campo %s es obligatorio.', p_campo);
  end if;
  if length(v_valor) > p_maximo then
    raise exception using errcode = '22023', message = format('El campo %s excede la longitud permitida.', p_campo);
  end if;
  return v_valor;
end;
$$;

create or replace function presupuesto_privado.entero(
  p_datos jsonb,
  p_campo text
)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_valor integer;
begin
  v_valor := nullif(btrim(coalesce(p_datos ->> p_campo, '')), '')::integer;
  if v_valor is null or v_valor < 1900 or v_valor > 2200 then
    raise exception using errcode = '22023', message = 'El año debe estar entre 1900 y 2200.';
  end if;
  return v_valor;
exception
  when invalid_text_representation then
    raise exception using errcode = '22023', message = 'El año no es válido.';
end;
$$;

create or replace function presupuesto_privado.monto(
  p_datos jsonb,
  p_campo text
)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_valor numeric;
begin
  v_valor := nullif(btrim(coalesce(p_datos ->> p_campo, '')), '')::numeric(18, 2);
  if v_valor is null or v_valor::text in ('NaN', 'Infinity', '-Infinity') then
    raise exception using errcode = '22023', message = 'El monto es obligatorio y debe ser numérico.';
  end if;
  return v_valor;
exception
  when invalid_text_representation or numeric_value_out_of_range then
    raise exception using errcode = '22023', message = 'El monto no es válido o excede el límite permitido.';
end;
$$;

create or replace function presupuesto_privado.fecha(
  p_datos jsonb,
  p_campo text
)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_valor date;
begin
  v_valor := nullif(btrim(coalesce(p_datos ->> p_campo, '')), '')::date;
  if v_valor is null then
    raise exception using errcode = '22023', message = 'La fecha es obligatoria.';
  end if;
  return v_valor;
exception
  when invalid_datetime_format or datetime_field_overflow then
    raise exception using errcode = '22023', message = 'La fecha no es válida.';
end;
$$;

create or replace function public.presupuesto_obtener()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not presupuesto_privado.tiene_permiso('ver') then
    raise exception using errcode = '42501', message = 'No tienes permiso para consultar el presupuesto.';
  end if;

  return jsonb_build_object(
    'presupuestoAsignado', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', item.id,
        'anio', item.anio,
        'presupuesto', item.presupuesto,
        'documento', item.documento,
        'fecha', item.fecha
      ) order by item.anio desc, item.fecha desc, item.documento)
      from presupuesto_privado.presupuesto_asignado as item
    ), '[]'::jsonb),
    'trasladoFondos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', item.id,
        'traslado', item.traslado,
        'fecha', item.fecha,
        'anio', item.anio,
        'monto', item.monto,
        'descripcion', item.descripcion
      ) order by item.anio desc, item.fecha desc, item.traslado)
      from presupuesto_privado.traslados_fondos as item
    ), '[]'::jsonb),
    'compromisosPresupuestarios', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', item.id,
        'anio', item.anio,
        'compromiso', item.compromiso,
        'monto', item.monto
      ) order by item.anio desc, item.compromiso)
      from presupuesto_privado.compromisos_presupuestarios as item
    ), '[]'::jsonb),
    'estadoRequisiciones', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', item.id,
        'estado_pedido', item.estado_pedido,
        'estado_general', item.estado_general,
        'codificado', item.codificado
      ) order by item.estado_pedido)
      from presupuesto_privado.estados_requisiciones as item
    ), '[]'::jsonb),
    'categoriaGastos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', item.id,
        'numero_gasto', item.numero_gasto,
        'tipo_gasto', item.tipo_gasto
      ) order by item.numero_gasto)
      from presupuesto_privado.categorias_gasto as item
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
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.presupuesto_guardar(
  p_tipo text,
  p_id uuid,
  p_datos jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_registro jsonb;
  v_anio integer;
  v_monto numeric(18, 2);
  v_fecha date;
  v_texto_1 text;
  v_texto_2 text;
  v_texto_3 text;
  v_codificado boolean;
begin
  if (select auth.uid()) is null or not presupuesto_privado.tiene_permiso('editar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para guardar información presupuestaria.';
  end if;
  if p_tipo is null or p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception using errcode = '22023', message = 'El tipo y los datos del registro son obligatorios.';
  end if;

  if p_tipo = 'presupuesto_asignado' then
    v_anio := presupuesto_privado.entero(p_datos, 'anio');
    v_monto := presupuesto_privado.monto(p_datos, 'presupuesto');
    v_texto_1 := presupuesto_privado.texto(p_datos, 'documento', 250, true);
    v_fecha := presupuesto_privado.fecha(p_datos, 'fecha');

    if p_id is null then
      insert into presupuesto_privado.presupuesto_asignado (anio, presupuesto, documento, fecha)
      values (v_anio, v_monto, v_texto_1, v_fecha)
      returning to_jsonb(presupuesto_asignado) into v_registro;
    else
      update presupuesto_privado.presupuesto_asignado
      set anio = v_anio, presupuesto = v_monto, documento = v_texto_1, fecha = v_fecha
      where id = p_id
      returning to_jsonb(presupuesto_asignado) into v_registro;
    end if;
  elsif p_tipo = 'traslado_fondo' then
    v_texto_1 := presupuesto_privado.texto(p_datos, 'traslado', 250, true);
    v_fecha := presupuesto_privado.fecha(p_datos, 'fecha');
    v_monto := presupuesto_privado.monto(p_datos, 'monto');
    v_texto_2 := presupuesto_privado.texto(p_datos, 'descripcion', 2000, false);

    if p_id is null then
      insert into presupuesto_privado.traslados_fondos (traslado, fecha, monto, descripcion)
      values (v_texto_1, v_fecha, v_monto, v_texto_2)
      returning to_jsonb(traslados_fondos) into v_registro;
    else
      update presupuesto_privado.traslados_fondos
      set traslado = v_texto_1, fecha = v_fecha, monto = v_monto, descripcion = v_texto_2
      where id = p_id
      returning to_jsonb(traslados_fondos) into v_registro;
    end if;
  elsif p_tipo = 'compromiso' then
    v_anio := presupuesto_privado.entero(p_datos, 'anio');
    v_texto_1 := presupuesto_privado.texto(p_datos, 'compromiso', 300, true);
    v_monto := presupuesto_privado.monto(p_datos, 'monto');

    if p_id is null then
      insert into presupuesto_privado.compromisos_presupuestarios (anio, compromiso, monto)
      values (v_anio, v_texto_1, v_monto)
      returning to_jsonb(compromisos_presupuestarios) into v_registro;
    else
      update presupuesto_privado.compromisos_presupuestarios
      set anio = v_anio, compromiso = v_texto_1, monto = v_monto
      where id = p_id
      returning to_jsonb(compromisos_presupuestarios) into v_registro;
    end if;
  elsif p_tipo = 'estado_requisicion' then
    v_texto_1 := presupuesto_privado.texto(p_datos, 'estado_pedido', 180, true);
    v_texto_2 := presupuesto_privado.texto(p_datos, 'estado_general', 180, true);
    v_codificado := coalesce((p_datos ->> 'codificado')::boolean, false);

    if exists (
      select 1 from presupuesto_privado.estados_requisiciones as item
      where item.estado_pedido = v_texto_1 and item.id is distinct from p_id
    ) then
      raise exception using errcode = '23505', message = 'Ya existe ese estado de pedido.';
    end if;

    if p_id is null then
      insert into presupuesto_privado.estados_requisiciones (estado_pedido, estado_general, codificado)
      values (v_texto_1, v_texto_2, v_codificado)
      returning to_jsonb(estados_requisiciones) into v_registro;
    else
      update presupuesto_privado.estados_requisiciones
      set estado_pedido = v_texto_1, estado_general = v_texto_2, codificado = v_codificado
      where id = p_id
      returning to_jsonb(estados_requisiciones) into v_registro;
    end if;
  elsif p_tipo = 'categoria_gasto' then
    v_texto_1 := presupuesto_privado.texto(p_datos, 'numero_gasto', 180, true);
    v_texto_2 := presupuesto_privado.texto(p_datos, 'tipo_gasto', 180, true);

    if exists (
      select 1 from presupuesto_privado.categorias_gasto as item
      where item.numero_gasto = v_texto_1 and item.id is distinct from p_id
    ) then
      raise exception using errcode = '23505', message = 'Ya existe una categoría para ese documento.';
    end if;

    if p_id is null then
      insert into presupuesto_privado.categorias_gasto (numero_gasto, tipo_gasto)
      values (v_texto_1, v_texto_2)
      returning to_jsonb(categorias_gasto) into v_registro;
    else
      update presupuesto_privado.categorias_gasto
      set numero_gasto = v_texto_1, tipo_gasto = v_texto_2
      where id = p_id
      returning to_jsonb(categorias_gasto) into v_registro;
    end if;
  elsif p_tipo = 'estado_vale' then
    v_texto_1 := presupuesto_privado.texto(p_datos, 'estado_vale', 180, true);
    v_texto_2 := presupuesto_privado.texto(p_datos, 'estado_general', 180, true);

    if exists (
      select 1 from presupuesto_privado.estados_vales as item
      where item.estado_vale = v_texto_1 and item.id is distinct from p_id
    ) then
      raise exception using errcode = '23505', message = 'Ya existe ese estado de vale.';
    end if;

    if p_id is null then
      insert into presupuesto_privado.estados_vales (estado_vale, estado_general)
      values (v_texto_1, v_texto_2)
      returning to_jsonb(estados_vales) into v_registro;
    else
      update presupuesto_privado.estados_vales
      set estado_vale = v_texto_1, estado_general = v_texto_2
      where id = p_id
      returning to_jsonb(estados_vales) into v_registro;
    end if;
  elsif p_tipo = 'estado_viatico' then
    v_texto_1 := presupuesto_privado.texto(p_datos, 'estado_viatico', 180, true);
    v_texto_2 := presupuesto_privado.texto(p_datos, 'estado_general', 180, true);

    if exists (
      select 1 from presupuesto_privado.estados_viaticos as item
      where item.estado_viatico = v_texto_1 and item.id is distinct from p_id
    ) then
      raise exception using errcode = '23505', message = 'Ya existe ese estado de viático.';
    end if;

    if p_id is null then
      insert into presupuesto_privado.estados_viaticos (estado_viatico, estado_general)
      values (v_texto_1, v_texto_2)
      returning to_jsonb(estados_viaticos) into v_registro;
    else
      update presupuesto_privado.estados_viaticos
      set estado_viatico = v_texto_1, estado_general = v_texto_2
      where id = p_id
      returning to_jsonb(estados_viaticos) into v_registro;
    end if;
  else
    raise exception using errcode = '22023', message = 'El tipo de registro presupuestario no es válido.';
  end if;

  if v_registro is null then
    raise exception using errcode = 'P0002', message = 'El registro presupuestario no existe.';
  end if;

  return v_registro;
end;
$$;

create or replace function public.presupuesto_eliminar(
  p_tipo text,
  p_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_registro jsonb;
begin
  if (select auth.uid()) is null or not presupuesto_privado.tiene_permiso('eliminar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para eliminar información presupuestaria.';
  end if;
  if p_tipo is null or p_id is null then
    raise exception using errcode = '22023', message = 'El registro que se desea eliminar es obligatorio.';
  end if;

  if p_tipo = 'presupuesto_asignado' then
    delete from presupuesto_privado.presupuesto_asignado where id = p_id
    returning to_jsonb(presupuesto_asignado) into v_registro;
  elsif p_tipo = 'traslado_fondo' then
    delete from presupuesto_privado.traslados_fondos where id = p_id
    returning to_jsonb(traslados_fondos) into v_registro;
  elsif p_tipo = 'compromiso' then
    delete from presupuesto_privado.compromisos_presupuestarios where id = p_id
    returning to_jsonb(compromisos_presupuestarios) into v_registro;
  elsif p_tipo = 'estado_requisicion' then
    delete from presupuesto_privado.estados_requisiciones where id = p_id
    returning to_jsonb(estados_requisiciones) into v_registro;
  elsif p_tipo = 'categoria_gasto' then
    delete from presupuesto_privado.categorias_gasto where id = p_id
    returning to_jsonb(categorias_gasto) into v_registro;
  elsif p_tipo = 'estado_vale' then
    delete from presupuesto_privado.estados_vales where id = p_id
    returning to_jsonb(estados_vales) into v_registro;
  elsif p_tipo = 'estado_viatico' then
    delete from presupuesto_privado.estados_viaticos where id = p_id
    returning to_jsonb(estados_viaticos) into v_registro;
  else
    raise exception using errcode = '22023', message = 'El tipo de registro presupuestario no es válido.';
  end if;

  if v_registro is null then
    raise exception using errcode = 'P0002', message = 'El registro presupuestario no existe.';
  end if;

  return v_registro;
end;
$$;

revoke all on function presupuesto_privado.tiene_permiso(text) from public, anon;
revoke all on function presupuesto_privado.actualizar_metadatos() from public, anon, authenticated;
revoke all on function presupuesto_privado.auditar_cambio() from public, anon, authenticated;
revoke all on function presupuesto_privado.texto(jsonb, text, integer, boolean) from public, anon, authenticated;
revoke all on function presupuesto_privado.entero(jsonb, text) from public, anon, authenticated;
revoke all on function presupuesto_privado.monto(jsonb, text) from public, anon, authenticated;
revoke all on function presupuesto_privado.fecha(jsonb, text) from public, anon, authenticated;
revoke all on function public.presupuesto_obtener() from public, anon;
revoke all on function public.presupuesto_guardar(text, uuid, jsonb) from public, anon;
revoke all on function public.presupuesto_eliminar(text, uuid) from public, anon;

grant execute on function presupuesto_privado.tiene_permiso(text) to authenticated;
grant execute on function public.presupuesto_obtener() to authenticated;
grant execute on function public.presupuesto_guardar(text, uuid, jsonb) to authenticated;
grant execute on function public.presupuesto_eliminar(text, uuid) to authenticated;

comment on table presupuesto_privado.presupuesto_auditoria is
  'Historial inmutable de altas, cambios y eliminaciones del presupuesto.';
comment on function public.presupuesto_obtener is
  'Obtiene los siete conjuntos presupuestarios utilizados por Estado de cuenta.';
comment on function public.presupuesto_guardar is
  'Crea o actualiza registros presupuestarios con el permiso de edición.';
comment on function public.presupuesto_eliminar is
  'Elimina registros presupuestarios con el permiso de eliminación y conserva auditoría.';

notify pgrst, 'reload schema';

commit;

-- Snapshot estructural del esquema de la aplicación Supabase.
-- Consolidado desde supabase/migrations hasta 2026-10-22.
-- No contiene datos, políticas RLS, funciones de negocio, triggers ni vistas.
-- Supabase debe proporcionar los esquemas auth/extensions y sus roles.

begin;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists btree_gist with schema extensions;

create schema if not exists autorizacion;
create schema if not exists infraestructura;
create schema if not exists rrhh;
create schema if not exists visitas;
create schema if not exists inventario;
create schema if not exists financiero;
create schema if not exists ingresos;
create schema if not exists eventos;
create schema if not exists eventos_privado;
create schema if not exists trabajos_privado;
create schema if not exists control_ingresos;

do $$ begin
  create type rrhh.estado_civil as enum ('soltero', 'casado', 'unido', 'viudo', 'divorciado');
exception when duplicate_object then null;
end $$;

-- Autorización
create table autorizacion.areas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  area text not null,
  constraint areas_area_key unique (area)
);

create table autorizacion.roles (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  rol text not null unique
);

create table public.paginas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null unique
);

create table autorizacion.acceso_paginas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  rol_id uuid references autorizacion.roles(id),
  area_id uuid references autorizacion.areas(id),
  permiso_ver boolean default true,
  permiso_editar boolean default false,
  permiso_eliminar boolean default false,
  pagina_id uuid references public.paginas(id),
  constraint acceso_paginas_unique unique (pagina_id, rol_id, area_id)
);

create table public.accesos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null,
  enlace text not null,
  coordinacion text not null,
  etiquetas text[],
  roles_autorizados text[],
  areas_autorizadas text[],
  constraint accesos_enlace_key unique (enlace),
  constraint accesos_nombre_key unique (nombre)
);

-- Recursos humanos e infraestructura
create table rrhh.colaboradores (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombres text,
  apellidos text,
  es_femenino boolean,
  fecha_nacimiento date,
  lugar_nacimiento text,
  dpi text,
  nit text,
  es_activo boolean default true,
  estado_civil rrhh.estado_civil
);

create table rrhh.puestos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text,
  es_administrativo boolean default true,
  es_activo boolean default true
);

create unique index puestos_active_name_unique
  on rrhh.puestos (lower(trim(nombre))) where es_activo = true;

create table rrhh.renglones (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  renglon text not null,
  nombre text not null,
  constraint renglones_renglon_key unique (renglon),
  constraint renglones_nombre_key unique (nombre)
);

create table infraestructura.tipos_instalacion (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null unique
);

create table infraestructura.regiones (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null unique,
  responsable_plaza_id uuid
);

create table infraestructura.instalaciones_deportivas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null unique,
  direccion text,
  municipio text,
  departamento text,
  region_id uuid references infraestructura.regiones(id),
  tipo_instalacion_id uuid references infraestructura.tipos_instalacion(id),
  administrador text,
  encargado text,
  telefono_encargado text,
  areas_deportivas text[],
  telefono_instalacion text,
  es_activo boolean default true,
  es_sede_regional boolean default false,
  usufructo_inicio date,
  usufructo_fin date,
  es_propiedad_cdag boolean default false,
  url_ubicacion text,
  administrador_plaza_id uuid,
  url_imagen text,
  constraint instalaciones_deportivas_tipo_instalacion_id_fkey
    foreign key (tipo_instalacion_id) references infraestructura.tipos_instalacion(id)
);

create table rrhh.plazas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  puesto_id uuid not null references rrhh.puestos(id),
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id),
  es_regional boolean default false,
  plaza_jefe_id uuid references rrhh.plazas(id),
  es_activo boolean not null default true
);

alter table infraestructura.instalaciones_deportivas
  add constraint instalaciones_deportivas_administrador_plaza_id_fkey
  foreign key (administrador_plaza_id) references rrhh.plazas(id);

create table autorizacion.perfil (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null unique references auth.users(id),
  colaborador_id uuid references rrhh.colaboradores(id),
  rol_id uuid default '65f27058-6982-4531-a2df-01100a33efd7'::uuid references autorizacion.roles(id),
  area_id uuid references autorizacion.areas(id)
);

alter table infraestructura.regiones add constraint regiones_responsable_plaza_id_fkey
  foreign key (responsable_plaza_id) references rrhh.plazas(id);

create table rrhh.colaborador_plaza (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  plaza_id uuid not null references rrhh.plazas(id),
  colaborador_id uuid not null references rrhh.colaboradores(id),
  fecha_inicio date not null,
  renglon_id uuid not null references rrhh.renglones(id),
  fecha_fin date,
  motivo_retiro text,
  constraint colaborador_plaza_plaza_colaborador_key unique (plaza_id, colaborador_id)
);

create table rrhh.contacto (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  colaborador_id uuid not null unique references rrhh.colaboradores(id),
  direccion text, municipio text, departamento text,
  telefono_personal text, telefono_institucional text,
  correo_personal text, correo_institucional text
);

create table rrhh.contacto_emergencia (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  colaborador_id uuid not null references rrhh.colaboradores(id),
  nombres text not null, apellidos text, telefono text, correo text,
  direccion text, municipio text, departamento text, parentesco text
);

create table rrhh.hijos_colaborador (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombres text not null, apellidos text not null,
  es_femenino boolean not null default true,
  fecha_nacimiento date not null,
  colaborador_id uuid not null references rrhh.colaboradores(id)
);

create table rrhh.informacion_academica (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  colaborador_id uuid not null references rrhh.colaboradores(id),
  nivel_academico text not null, titulo text, establecimiento text,
  fecha_inicio date, fecha_fin date
);

create table infraestructura.nombres_externos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre_ticket text,
  instalacion_id uuid references infraestructura.instalaciones_deportivas(id)
);

-- Visitas e informes
create table visitas.informes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  viatico_id text,
  colaborador_id uuid references rrhh.colaboradores(id),
  anio text, fecha_inicio date, fecha_fin date,
  destino text[], justificacion text,
  es_confirmado boolean default false
);

create table visitas.informe_instalaciones (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  informe_id uuid not null references visitas.informes(id) on delete cascade,
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id),
  fecha_inicio date, fecha_fin date
);

create table visitas.reportes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  tipo_reporte text, descripcion text,
  fecha_inicio date, fecha_fin date,
  estado text default '',
  informe_instalacion_id uuid references visitas.informe_instalaciones(id) on delete cascade,
  observacion text, prioridad text, url_imagen text, url_imagen_despues text,
  updated_at timestamptz, observacion_finalizado text
);

-- Inventario (columnas y constraints en su estado consolidado)
create or replace function inventario.normalizar_inventario(p_valor text)
returns text language sql immutable strict set search_path = ''
as $$ select lower(regexp_replace(btrim(p_valor), '[[:space:]]+', '', 'g')); $$;

create or replace function inventario.es_url_documental_valida(p_url text)
returns boolean language sql immutable set search_path = ''
as $$ select coalesce(btrim(p_url) ~* '^https://(1drv[.]ms|onedrive[.]live[.]com|([a-z0-9-]+[.])*sharepoint[.]com)(/|[?]|#|$)', false); $$;

create table inventario.tipos_bien (
  id uuid primary key default extensions.gen_random_uuid(),
  nombre text not null check (btrim(nombre) <> ''),
  es_activo boolean not null default true,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);
create unique index tipos_bien_nombre_normalizado_unique on inventario.tipos_bien (lower(btrim(nombre)));

create table inventario.bienes (
  id uuid primary key default extensions.gen_random_uuid(),
  grupo_ingreso_id uuid not null,
  numero_inventario text check (numero_inventario is null or btrim(numero_inventario) <> ''),
  numero_inventario_normalizado text generated always as (lower(regexp_replace(btrim(numero_inventario), '[[:space:]]+', '', 'g'))) stored,
  tipo_bien_id uuid not null references inventario.tipos_bien(id) on delete restrict,
  descripcion text not null check (btrim(descripcion) <> ''), marca text, modelo text,
  serie text, valor numeric(14,2) check (valor is null or valor >= 0),
  es_fungible boolean default false,
  operador_id uuid not null references auth.users(id) on delete restrict,
  responsable_id uuid references rrhh.colaboradores(id) on delete restrict,
  instalacion_id uuid references infraestructura.instalaciones_deportivas(id) on delete restrict,
  requisicion_clave text, requisicion_anio integer,
  requisicion_numero_global integer, requisicion_correlativo text,
  requisicion_accion text,
  metodo_compra text not null default 'requisition' check (metodo_compra in ('requisition','voucher')),
  vale_compra_anio integer, vale_compra_numero integer, vale_compra_accion text,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  constraint bienes_numero_inventario_normalizado_nonempty check (numero_inventario is null or numero_inventario_normalizado <> ''),
  constraint bienes_marca_nonempty check (marca is null or btrim(marca) <> ''),
  constraint bienes_modelo_nonempty check (modelo is null or btrim(modelo) <> ''),
  constraint bienes_requisicion_clave_check check (requisicion_clave is null or btrim(requisicion_clave) <> ''),
  constraint bienes_requisicion_anio_check check (requisicion_anio is null or requisicion_anio between 2000 and 9999),
  constraint bienes_requisicion_numero_check check (requisicion_numero_global is null or requisicion_numero_global >= 0),
  constraint bienes_requisicion_accion_check check (requisicion_accion is null or btrim(requisicion_accion) <> ''),
  constraint bienes_referencia_compra_check check (
    (metodo_compra = 'requisition' and requisicion_clave is not null and requisicion_anio is not null and requisicion_numero_global is not null and requisicion_accion is not null and vale_compra_anio is null and vale_compra_numero is null and vale_compra_accion is null)
    or (metodo_compra = 'voucher' and requisicion_clave is null and requisicion_anio is null and requisicion_numero_global is null and requisicion_correlativo is null and requisicion_accion is null and vale_compra_anio between 2000 and 9999 and vale_compra_numero > 0 and vale_compra_accion is not null and btrim(vale_compra_accion) <> '')
  )
);
create unique index bienes_numero_inventario_unique on inventario.bienes (numero_inventario_normalizado) where numero_inventario_normalizado is not null;

create table inventario.correlativos_vale (
  anio integer primary key check (anio between 2000 and 9999),
  ultimo_numero integer not null check (ultimo_numero > 0),
  updated_at timestamptz not null default statement_timestamp()
);

create table inventario.vales_traslado (
  id uuid primary key default extensions.gen_random_uuid(),
  anio integer not null check (anio between 2000 and 9999),
  numero integer not null check (numero > 0),
  correlativo text not null unique,
  origen_responsable_id uuid not null references rrhh.colaboradores(id) on delete restrict,
  origen_instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  destino_responsable_id uuid not null references rrhh.colaboradores(id) on delete restrict,
  destino_instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  fecha_traslado date, fecha_recepcion_fisica date, fecha_entrega_inventario date,
  enlace_onedrive text,
  estado text not null default 'borrador' check (estado in ('borrador','trasladado','recibido_sgn','entregado_inventarios','cerrado','anulado')),
  creado_por uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  observaciones text,
  anulada_at timestamptz, anulada_por uuid references auth.users(id) on delete restrict,
  anulacion_motivo text,
  constraint vales_numero_anual_unique unique (anio, numero),
  constraint vales_emisor_receptor_distintos check (origen_responsable_id <> destino_responsable_id or origen_instalacion_id <> destino_instalacion_id),
  constraint vales_fecha_segun_estado check ((estado = 'borrador' and fecha_traslado is null) or estado = 'anulado' or (estado in ('trasladado','recibido_sgn','entregado_inventarios','cerrado') and fecha_traslado is not null)),
  constraint vales_hitos_documentales_ordenados check (
    (fecha_recepcion_fisica is null or (fecha_traslado is not null and fecha_recepcion_fisica >= fecha_traslado))
    and (fecha_entrega_inventario is null or (fecha_recepcion_fisica is not null and fecha_entrega_inventario >= fecha_recepcion_fisica))
    and (enlace_onedrive is null or (fecha_recepcion_fisica is not null and fecha_entrega_inventario is not null and inventario.es_url_documental_valida(enlace_onedrive)))
  ),
  constraint vales_enlace_documental_valido check (enlace_onedrive is null or inventario.es_url_documental_valida(enlace_onedrive)),
  constraint vales_cierre_completo check (estado <> 'cerrado' or (fecha_traslado is not null and fecha_recepcion_fisica is not null and fecha_entrega_inventario is not null and enlace_onedrive is not null and inventario.es_url_documental_valida(enlace_onedrive))),
  constraint vales_anulacion_auditoria_check check ((anulada_at is null and anulada_por is null and anulacion_motivo is null) or (anulada_at is not null and anulada_por is not null and anulacion_motivo is not null and btrim(anulacion_motivo) <> ''))
);

create table inventario.vales_bienes (
  vale_id uuid not null references inventario.vales_traslado(id) on delete restrict,
  bien_id uuid not null references inventario.bienes(id) on delete restrict,
  primary key (vale_id, bien_id)
);

create table inventario.mantenimientos_bien (
  id uuid primary key default extensions.gen_random_uuid(),
  bien_id uuid not null references inventario.bienes(id) on delete restrict,
  tipo text not null check (tipo in ('mantenimiento','reparacion')),
  fecha_realizada date not null,
  descripcion text not null check (btrim(descripcion) <> ''),
  proveedor_taller text not null check (btrim(proveedor_taller) <> ''),
  costo numeric(14,2) check (costo is null or costo >= 0),
  observaciones text,
  evidencia_url text check (evidencia_url is null or inventario.es_url_documental_valida(evidencia_url)),
  creado_por uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table inventario.vales_entregas_correo (
  id uuid primary key default extensions.gen_random_uuid(),
  vale_id uuid not null references inventario.vales_traslado(id) on delete restrict,
  clave_idempotencia uuid not null,
  solicitado_por uuid not null references auth.users(id) on delete restrict,
  estado text not null check (estado in ('reservado','enviado','fallido')),
  error text, enviado_at timestamptz,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  constraint vales_entregas_correo_idempotencia_unique unique (vale_id, clave_idempotencia)
);
create unique index vales_entregas_correo_reserva_activa_idx on inventario.vales_entregas_correo (vale_id) where estado = 'reservado';

create table inventario.altas_bienes_borrador (
  id uuid primary key default extensions.gen_random_uuid(),
  estado text not null default 'borrador' check (estado in ('borrador','confirmado','descartado')),
  datos jsonb not null default '{}'::jsonb check (jsonb_typeof(datos) = 'object'),
  creado_por uuid not null references auth.users(id) on delete restrict,
  actualizado_por uuid not null references auth.users(id) on delete restrict,
  version integer not null default 1 check (version > 0),
  grupo_ingreso_id uuid, confirmado_at timestamptz, descartado_at timestamptz,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  constraint altas_bienes_borrador_estado_fechas check (
    (estado = 'borrador' and confirmado_at is null and descartado_at is null and grupo_ingreso_id is null)
    or (estado = 'confirmado' and confirmado_at is not null and descartado_at is null and grupo_ingreso_id is not null)
    or (estado = 'descartado' and confirmado_at is null and descartado_at is not null and grupo_ingreso_id is null)
  )
);

-- Traslados presupuestarios
create table financiero.traslados_presupuestarios (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  ejercicio_fiscal text, documento text, monto numeric, fecha date,
  es_credito boolean not null default true,
  accion text, destino text, observaciones text
);

-- Ingresos diarios. Se encuentran actualmente en el esquema ingresos.
create table ingresos.ingresos_diarios (
  id uuid primary key default gen_random_uuid(),
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  fecha date not null,
  hombres integer not null default 0 check (hombres >= 0),
  mujeres integer not null default 0 check (mujeres >= 0),
  registrado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  actualizado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp(),
  actualizado_at timestamptz not null default statement_timestamp(),
  constraint ingresos_diarios_instalacion_fecha_unique unique (instalacion_id, fecha)
);
create index ingresos_diarios_instalacion_fecha_idx on ingresos.ingresos_diarios (instalacion_id, fecha desc);

create table ingresos.ingresos_diarios_auditoria (
  id uuid primary key default gen_random_uuid(),
  ingreso_id uuid not null, instalacion_id uuid not null, fecha date not null,
  hombres integer not null, mujeres integer not null,
  registrado_por uuid not null, actualizado_por uuid not null,
  creado_at timestamptz not null, actualizado_at timestamptz not null,
  eliminado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  eliminado_at timestamptz not null default statement_timestamp()
);

-- Eventos autorizados
create table eventos.deportes (
  id smallint generated always as identity primary key,
  nombre text not null unique,
  orden smallint not null unique,
  es_activo boolean not null default true
);
create table eventos.tipos_evento (
  id smallint generated always as identity primary key,
  nombre text not null check (length(btrim(nombre)) between 1 and 100),
  es_activo boolean not null default true,
  creado_por uuid default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp()
);
create unique index tipos_evento_nombre_ci_uidx on eventos.tipos_evento (lower(btrim(nombre)));
create table eventos.tipos_entidad (
  id smallint generated always as identity primary key,
  nombre text not null check (length(btrim(nombre)) between 1 and 100),
  es_activo boolean not null default true,
  creado_por uuid default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp()
);
create unique index tipos_entidad_nombre_ci_uidx on eventos.tipos_entidad (lower(btrim(nombre)));

create table eventos.solicitudes_dafa (
  id bigint primary key,
  solicitud text not null, "Servicio" text, "Unidad Administrativa" text,
  "FADN" text not null, "Solicitante" text,
  "Estado" text not null check ("Estado" in ('ATENDIDA TOTALMENTE','NO FACTIBLE DE ATENDER','ATENDIDA PARCIALMENTE','EN PROCESO')),
  "Motivo NFA" text, "Observaciones" text,
  "Fecha ingreso UA" text, "Fecha proceso" text, "Fecha estado actual" text,
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  fecha_inicio date not null, fecha_fin date not null,
  registrado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  actualizado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp(),
  actualizado_at timestamptz not null default statement_timestamp(),
  constraint solicitudes_dafa_fechas_validas check (fecha_fin >= fecha_inicio)
);
create index solicitudes_dafa_instalacion_fechas_idx on eventos.solicitudes_dafa (instalacion_id, fecha_inicio, fecha_fin);
create index solicitudes_dafa_estado_idx on eventos.solicitudes_dafa ("Estado");

create table eventos.registros (
  id uuid primary key default gen_random_uuid(),
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  fecha_inicio date not null, fecha_fin date not null,
  hora_inicio time not null, hora_fin time not null,
  cantidad_personas integer not null check (cantidad_personas > 0),
  deporte_id smallint not null references eventos.deportes(id) on delete restrict,
  tipo_evento_id smallint not null references eventos.tipos_evento(id) on delete restrict,
  tipo_entidad_id smallint not null references eventos.tipos_entidad(id) on delete restrict,
  es_internacional boolean not null default false,
  nombre_evento text not null check (length(btrim(nombre_evento)) > 0),
  traslape_forzado boolean not null default false,
  medio_solicitud text check (medio_solicitud is null or medio_solicitud in ('Gerencia','Localmente','Solicitud por escrito')),
  solicitud_dafa_id bigint references eventos.solicitudes_dafa(id) on delete restrict,
  registrado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  actualizado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp(),
  actualizado_at timestamptz not null default statement_timestamp(),
  constraint eventos_registros_horario_valido check ((fecha_fin + hora_fin) > (fecha_inicio + hora_inicio))
);
create index eventos_registros_instalacion_inicio_idx on eventos.registros (instalacion_id, fecha_inicio, hora_inicio);

create table eventos.registros_auditoria (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null, instalacion_id uuid not null,
  fecha_inicio date not null, fecha_fin date not null,
  hora_inicio time not null, hora_fin time not null,
  cantidad_personas integer not null,
  deporte_id smallint not null,
  tipo_evento_id smallint,
  tipo_entidad_id smallint,
  es_internacional boolean not null default false,
  nombre_evento text not null,
  traslape_forzado boolean not null default false,
  medio_solicitud text, solicitud_dafa_id bigint,
  registrado_por uuid not null, actualizado_por uuid not null,
  creado_at timestamptz not null, actualizado_at timestamptz not null,
  eliminado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  eliminado_at timestamptz not null default statement_timestamp()
);

-- Obras programadas
create table public.trabajos_supervisores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) between 1 and 160),
  es_activo boolean not null default true,
  creado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp()
);
create unique index trabajos_supervisores_nombre_ci_uidx on public.trabajos_supervisores (lower(btrim(nombre)));

create table public.trabajos_programados (
  id uuid primary key default gen_random_uuid(),
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  region text not null,
  fecha_inicio date, fecha_fin date,
  descripcion text not null check (length(btrim(descripcion)) between 1 and 3000),
  area_responsable text not null check (area_responsable in ('Subgerencia de Gestión Nacional','Subgerencia de Mantenimiento de Proyectos de Infraestructura','Subgerencia de Planificación de Proyectos de Infraestructura')),
  supervisor_id uuid references public.trabajos_supervisores(id) on delete restrict,
  tipo_referencia text not null check (tipo_referencia in ('requisicion','vale','texto')),
  numero_referencia text not null check (length(btrim(numero_referencia)) between 1 and 180),
  fecha_real_inicio date, fecha_real_fin date,
  registrado_por uuid not null references auth.users(id) on delete restrict,
  registrado_nombre text not null,
  actualizado_por uuid not null references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp(),
  actualizado_at timestamptz not null default statement_timestamp(),
  traslape_confirmado boolean not null default false,
  constraint trabajos_programados_fechas_validas check (fecha_inicio is null or fecha_fin is null or fecha_fin >= fecha_inicio),
  constraint trabajos_programados_fechas_reales_validas check (fecha_real_fin is null or (fecha_real_inicio is not null and fecha_real_fin >= fecha_real_inicio)),
  constraint trabajos_programados_referencia_por_area check ((area_responsable = 'Subgerencia de Gestión Nacional' and tipo_referencia in ('requisicion','vale')) or (area_responsable <> 'Subgerencia de Gestión Nacional' and tipo_referencia = 'texto'))
);
create index trabajos_programados_instalacion_fechas_idx on public.trabajos_programados (instalacion_id, fecha_inicio, fecha_fin);
create index trabajos_programados_region_idx on public.trabajos_programados (region);

create table trabajos_privado.trabajos_programados_auditoria (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null, registro jsonb not null,
  eliminado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  eliminado_at timestamptz not null default statement_timestamp()
);
create table trabajos_privado.fechas_reales_auditoria (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null,
  fecha_real_inicio_anterior date, fecha_real_inicio_nueva date,
  fecha_real_fin_anterior date, fecha_real_fin_nueva date,
  actualizado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  actualizado_at timestamptz not null default statement_timestamp()
);

commit;

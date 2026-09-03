-- Baseline histórico de los dominios compartidos que preceden a las migraciones
-- de visitas, personal e inventario. Se obtuvo solo la definición (sin datos)
-- de la base vinculada para permitir reconstrucciones locales reproducibles.

create schema if not exists autorizacion;
create schema if not exists infraestructura;
create schema if not exists rrhh;

do $$
begin
  create type rrhh.estado_civil as enum (
    'soltero', 'casado', 'unido', 'viudo', 'divorciado'
  );
exception
  when duplicate_object then null;
end;
$$;

create table if not exists autorizacion.areas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  area text not null unique
);

create table if not exists autorizacion.roles (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  rol text not null unique
);

create table if not exists public.paginas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null unique
);

create table if not exists rrhh.colaboradores (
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

create table if not exists autorizacion.perfil (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null unique references auth.users(id),
  colaborador_id uuid references rrhh.colaboradores(id),
  rol_id uuid default '65f27058-6982-4531-a2df-01100a33efd7'::uuid references autorizacion.roles(id),
  area_id uuid references autorizacion.areas(id)
);

create table if not exists autorizacion.acceso_paginas (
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

create table if not exists infraestructura.tipos_instalacion (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null unique
);

create table if not exists rrhh.puestos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text,
  es_administrativo boolean default true,
  es_activo boolean default true
);

create unique index if not exists puestos_active_name_unique
  on rrhh.puestos (lower(trim(nombre))) where es_activo = true;

create table if not exists rrhh.renglones (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  renglon text not null unique,
  nombre text not null unique
);

create table if not exists infraestructura.regiones (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null unique,
  responsable_plaza_id uuid
);

create table if not exists infraestructura.instalaciones_deportivas (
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
  url_imagen text
);

create table if not exists rrhh.plazas (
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

alter table infraestructura.regiones
  add constraint regiones_responsable_plaza_id_fkey
  foreign key (responsable_plaza_id) references rrhh.plazas(id);

create table if not exists rrhh.colaborador_plaza (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  plaza_id uuid not null references rrhh.plazas(id),
  colaborador_id uuid not null references rrhh.colaboradores(id),
  fecha_inicio date not null,
  renglon_id uuid not null references rrhh.renglones(id),
  fecha_fin date,
  motivo_retiro text,
  unique (plaza_id, colaborador_id)
);

create table if not exists rrhh.contacto (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  colaborador_id uuid not null unique references rrhh.colaboradores(id),
  direccion text,
  municipio text,
  departamento text,
  telefono_personal text,
  telefono_institucional text,
  correo_personal text,
  correo_institucional text
);

create table if not exists rrhh.contacto_emergencia (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  colaborador_id uuid not null references rrhh.colaboradores(id),
  nombres text not null,
  apellidos text,
  telefono text,
  correo text,
  direccion text,
  municipio text,
  departamento text,
  parentesco text
);

create table if not exists rrhh.hijos_colaborador (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombres text not null,
  apellidos text not null,
  es_femenino boolean not null default true,
  fecha_nacimiento date not null,
  colaborador_id uuid not null references rrhh.colaboradores(id)
);

create table if not exists rrhh.informacion_academica (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  colaborador_id uuid not null references rrhh.colaboradores(id),
  nivel_academico text not null,
  titulo text,
  establecimiento text,
  fecha_inicio date,
  fecha_fin date
);

create table if not exists infraestructura.nombres_externos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre_ticket text,
  instalacion_id uuid references infraestructura.instalaciones_deportivas(id)
);

create view public.vw_acceso_paginas as
select
  pg.id as pagina_id,
  pg.nombre as pagina,
  r.id as rol_id,
  r.rol,
  a.id as area_id,
  a.area,
  ap.permiso_ver,
  ap.permiso_editar,
  ap.permiso_eliminar,
  ap.id as permiso_id
from autorizacion.acceso_paginas ap
left join autorizacion.roles r on r.id = ap.rol_id
left join autorizacion.areas a on a.id = ap.area_id
left join public.paginas pg on pg.id = ap.pagina_id;

create view public.vw_perfil as
select
  p.user_id,
  c.nombres,
  c.apellidos,
  r.rol,
  a.area,
  e.correo_institucional,
  i.id::text as instalacion,
  rg.nombre as region,
  p.colaborador_id,
  pz.es_regional
from autorizacion.perfil p
join rrhh.colaboradores c on c.id = p.colaborador_id
join autorizacion.roles r on r.id = p.rol_id
left join autorizacion.areas a on a.id = p.area_id
left join rrhh.contacto e on e.colaborador_id = c.id
left join (
  select distinct on (colaborador_id) colaborador_id, plaza_id
  from rrhh.colaborador_plaza
  order by colaborador_id, id desc
) cp on cp.colaborador_id = p.colaborador_id
left join rrhh.plazas pz on pz.id = cp.plaza_id
left join infraestructura.instalaciones_deportivas i on i.id = pz.instalacion_id
left join infraestructura.regiones rg on rg.id = i.region_id;

create view public.vw_colaboradores as
select
  c.id,
  c.nombres,
  c.apellidos,
  c.fecha_nacimiento,
  c.lugar_nacimiento,
  c.estado_civil,
  c.es_femenino,
  c.dpi,
  c.nit,
  c.es_activo,
  plaza_actual.puesto,
  plaza_actual.instalacion,
  plaza_actual.instalacion_id,
  plaza_actual.colaborador_plaza_id,
  plaza_actual.renglon,
  (select row_to_json(ct.*) from rrhh.contacto ct where ct.colaborador_id = c.id limit 1) as contacto,
  (select coalesce(json_agg(ce.*), '[]'::json) from rrhh.contacto_emergencia ce where ce.colaborador_id = c.id) as contactos_emergencia,
  (select coalesce(json_agg(ia.*), '[]'::json) from rrhh.informacion_academica ia where ia.colaborador_id = c.id) as informacion_academica,
  (select coalesce(json_agg(json_build_object('id', cp_hist.id, 'plaza_id', cp_hist.plaza_id, 'fecha_inicio', cp_hist.fecha_inicio, 'fecha_fin', cp_hist.fecha_fin, 'puesto', puesto_hist.nombre, 'instalacion', inst_hist.nombre, 'instalacion_id', inst_hist.id) order by cp_hist.fecha_inicio desc), '[]'::json)
   from rrhh.colaborador_plaza cp_hist
   left join rrhh.plazas p_hist on p_hist.id = cp_hist.plaza_id
   left join rrhh.puestos puesto_hist on puesto_hist.id = p_hist.puesto_id
   left join infraestructura.instalaciones_deportivas inst_hist on inst_hist.id = p_hist.instalacion_id
   where cp_hist.colaborador_id = c.id) as historial_plazas,
  (select coalesce(json_agg(hc.*), '[]'::json) from rrhh.hijos_colaborador hc where hc.colaborador_id = c.id) as hijos_colaborador
from rrhh.colaboradores c
left join lateral (
  select pu.nombre as puesto, cp.id as colaborador_plaza_id, inst.nombre as instalacion,
    inst.id as instalacion_id, r.renglon
  from rrhh.colaborador_plaza cp
  join rrhh.plazas p on p.id = cp.plaza_id
  join rrhh.renglones r on r.id = cp.renglon_id
  join rrhh.puestos pu on pu.id = p.puesto_id
  join infraestructura.instalaciones_deportivas inst on inst.id = p.instalacion_id
  where cp.colaborador_id = c.id
  order by cp.fecha_inicio desc
  limit 1
) plaza_actual on true;

create view public.vw_plazas as
select p.id, c.nombres, c.apellidos, r.nombre as puesto, i.nombre as instalacion,
  i.id as instalacion_id, rg.nombre as region, p.es_activo
from rrhh.plazas p
left join rrhh.colaborador_plaza cp on cp.plaza_id = p.id and cp.fecha_fin is null
left join rrhh.colaboradores c on c.id = cp.colaborador_id
join rrhh.puestos r on r.id = p.puesto_id
join infraestructura.instalaciones_deportivas i on i.id = p.instalacion_id
join infraestructura.regiones rg on rg.id = i.region_id;

create view public.vw_roles_areas with (security_invoker = false) as
select id, rol, 'rol'::text as tipo from autorizacion.roles
union all
select id, area as rol, 'area'::text as tipo from autorizacion.areas;

-- Las vistas de autorización son la fuente de permisos de los módulos con
-- vistas `security_invoker`; el esquema remoto concede su lectura al rol de
-- sesiones autenticadas.
grant select on public.vw_acceso_paginas, public.vw_perfil, public.vw_colaboradores
  to authenticated;

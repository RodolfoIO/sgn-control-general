-- Módulo de control de bienes inventariables.
-- Las tablas permanecen en un esquema no expuesto; public solo contiene
-- vistas security_invoker y RPC con grants explícitos.

create schema if not exists inventario;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create or replace function inventario.normalizar_inventario(p_valor text)
returns text
language sql
immutable
strict
security invoker
set search_path = ''
as $$
  select lower(regexp_replace(btrim(p_valor), '[[:space:]]+', '', 'g'));
$$;

create or replace function inventario.fecha_local()
returns date
language sql
stable
security invoker
set search_path = ''
as $$
  select timezone('America/Guatemala', statement_timestamp())::date;
$$;

create or replace function inventario.es_url_documental_valida(p_url text)
returns boolean
language sql
immutable
security invoker
set search_path = ''
as $$
  select coalesce(
    btrim(p_url) ~* '^https://(1drv[.]ms|onedrive[.]live[.]com|([a-z0-9-]+[.])*sharepoint[.]com)(/|[?]|#|$)',
    false
  );
$$;

create or replace function inventario.tiene_permiso(
  p_pagina text,
  p_permiso text
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(exists (
    select 1
    from public.vw_perfil as perfil
    where perfil.user_id = (select auth.uid())
      and (
        lower(coalesce(perfil.rol, '')) = 'heroe'
        or exists (
          select 1
          from public.vw_acceso_paginas as acceso
          where acceso.rol = perfil.rol
            and acceso.area = perfil.area
            and acceso.pagina = p_pagina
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

create or replace function inventario.actualizar_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

create or replace function inventario.impedir_eliminacion()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception using
    errcode = 'P0001',
    message = 'Este registro es histórico y no puede eliminarse físicamente';
end;
$$;

create table inventario.tipos_bien (
  id uuid primary key default extensions.gen_random_uuid(),
  nombre text not null check (btrim(nombre) <> ''),
  es_activo boolean not null default true,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create unique index tipos_bien_nombre_normalizado_unique
on inventario.tipos_bien (lower(btrim(nombre)));

create table inventario.bienes (
  id uuid primary key default extensions.gen_random_uuid(),
  grupo_ingreso_id uuid not null,
  numero_inventario text not null check (btrim(numero_inventario) <> ''),
  numero_inventario_normalizado text generated always as (
    lower(regexp_replace(btrim(numero_inventario), '[[:space:]]+', '', 'g'))
  ) stored,
  tipo_bien_id uuid not null references inventario.tipos_bien(id) on delete restrict,
  descripcion text not null check (btrim(descripcion) <> ''),
  serie text,
  valor numeric(14, 2) not null check (valor >= 0),
  operador_id uuid not null references auth.users(id) on delete restrict,
  responsable_id uuid not null references rrhh.colaboradores(id) on delete restrict,
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  requisicion_clave text not null check (btrim(requisicion_clave) <> ''),
  requisicion_anio integer not null check (requisicion_anio between 2000 and 9999),
  requisicion_numero_global integer not null check (requisicion_numero_global >= 0),
  requisicion_correlativo text,
  requisicion_accion text not null check (btrim(requisicion_accion) <> ''),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  constraint bienes_numero_inventario_normalizado_nonempty
    check (numero_inventario_normalizado <> '')
);

create unique index bienes_numero_inventario_unique
on inventario.bienes (numero_inventario_normalizado);

create table inventario.correlativos_vale (
  anio integer primary key check (anio between 2000 and 9999),
  ultimo_numero integer not null check (ultimo_numero > 0),
  updated_at timestamptz not null default statement_timestamp()
);

create table inventario.vales_traslado (
  id uuid primary key default extensions.gen_random_uuid(),
  anio integer not null check (anio between 2000 and 9999),
  numero integer not null check (numero > 0),
  correlativo text not null,
  destino_responsable_id uuid not null references rrhh.colaboradores(id) on delete restrict,
  destino_instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  fecha_traslado date,
  fecha_envio_digital date,
  fecha_recepcion_fisica date,
  fecha_entrega_compras date,
  enlace_onedrive text,
  estado text not null default 'borrador'
    check (estado in ('borrador', 'trasladado', 'cerrado', 'anulado')),
  creado_por uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  constraint vales_correlativo_unique unique (correlativo),
  constraint vales_numero_anual_unique unique (anio, numero),
  constraint vales_fecha_segun_estado check (
    (estado in ('borrador', 'anulado') and fecha_traslado is null)
    or (estado in ('trasladado', 'cerrado') and fecha_traslado is not null)
  ),
  constraint vales_hitos_documentales_ordenados check (
    (fecha_recepcion_fisica is null or (
      fecha_envio_digital is not null
      and fecha_recepcion_fisica >= fecha_envio_digital
    ))
    and (fecha_entrega_compras is null or (
      fecha_recepcion_fisica is not null
      and fecha_entrega_compras >= fecha_recepcion_fisica
    ))
  ),
  constraint vales_enlace_documental_valido check (
    enlace_onedrive is null
    or inventario.es_url_documental_valida(enlace_onedrive)
  ),
  constraint vales_cierre_completo check (
    estado <> 'cerrado'
    or (
      fecha_envio_digital is not null
      and fecha_recepcion_fisica is not null
      and fecha_entrega_compras is not null
      and enlace_onedrive is not null
      and inventario.es_url_documental_valida(enlace_onedrive)
    )
  )
);

create table inventario.vales_bienes (
  vale_id uuid not null references inventario.vales_traslado(id) on delete restrict,
  bien_id uuid not null references inventario.bienes(id) on delete restrict,
  origen_responsable_id uuid not null references rrhh.colaboradores(id) on delete restrict,
  origen_instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  primary key (vale_id, bien_id)
);

create table inventario.mantenimientos_bien (
  id uuid primary key default extensions.gen_random_uuid(),
  bien_id uuid not null references inventario.bienes(id) on delete restrict,
  tipo text not null check (tipo in ('mantenimiento', 'reparacion')),
  fecha_realizada date not null check (fecha_realizada <= inventario.fecha_local()),
  descripcion text not null check (btrim(descripcion) <> ''),
  proveedor_taller text not null check (btrim(proveedor_taller) <> ''),
  costo numeric(14, 2) check (costo is null or costo >= 0),
  observaciones text,
  evidencia_url text check (
    evidencia_url is null
    or inventario.es_url_documental_valida(evidencia_url)
  ),
  creado_por uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create index bienes_grupo_ingreso_idx on inventario.bienes (grupo_ingreso_id);
create index bienes_tipo_idx on inventario.bienes (tipo_bien_id);
create index bienes_responsable_idx on inventario.bienes (responsable_id);
create index bienes_instalacion_idx on inventario.bienes (instalacion_id);
create index bienes_serie_trgm_idx on inventario.bienes using gin (serie extensions.gin_trgm_ops);
create index bienes_descripcion_trgm_idx on inventario.bienes using gin (descripcion extensions.gin_trgm_ops);
create index bienes_requisicion_clave_trgm_idx on inventario.bienes using gin (requisicion_clave extensions.gin_trgm_ops);
create index vales_estado_fecha_idx on inventario.vales_traslado (estado, fecha_traslado desc);
create index vales_destino_responsable_idx on inventario.vales_traslado (destino_responsable_id);
create index vales_destino_instalacion_idx on inventario.vales_traslado (destino_instalacion_id);
create index vales_bienes_bien_idx on inventario.vales_bienes (bien_id, vale_id);
create index mantenimientos_bien_fecha_idx on inventario.mantenimientos_bien (bien_id, fecha_realizada desc);

create trigger tipos_bien_updated_at
before update on inventario.tipos_bien
for each row execute function inventario.actualizar_updated_at();

create trigger bienes_updated_at
before update on inventario.bienes
for each row execute function inventario.actualizar_updated_at();

create trigger correlativos_vale_updated_at
before update on inventario.correlativos_vale
for each row execute function inventario.actualizar_updated_at();

create trigger vales_traslado_updated_at
before update on inventario.vales_traslado
for each row execute function inventario.actualizar_updated_at();

create trigger mantenimientos_bien_updated_at
before update on inventario.mantenimientos_bien
for each row execute function inventario.actualizar_updated_at();

create trigger impedir_eliminar_tipos_bien
before delete on inventario.tipos_bien
for each row execute function inventario.impedir_eliminacion();

create trigger impedir_eliminar_bienes
before delete on inventario.bienes
for each row execute function inventario.impedir_eliminacion();

create trigger impedir_eliminar_vales
before delete on inventario.vales_traslado
for each row execute function inventario.impedir_eliminacion();

create trigger impedir_eliminar_mantenimientos
before delete on inventario.mantenimientos_bien
for each row execute function inventario.impedir_eliminacion();

create or replace function inventario.proteger_bien()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (
    new.grupo_ingreso_id,
    new.numero_inventario,
    new.tipo_bien_id,
    new.descripcion,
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
    raise exception using errcode = 'P0001', message = 'Los datos de alta del bien son inmutables';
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

create trigger proteger_actualizacion_bien
before update on inventario.bienes
for each row execute function inventario.proteger_bien();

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
    new.destino_responsable_id,
    new.destino_instalacion_id,
    new.fecha_traslado,
    new.creado_por,
    new.created_at
  ) is distinct from (
    old.anio,
    old.numero,
    old.correlativo,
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

create trigger proteger_vale_confirmado
before update on inventario.vales_traslado
for each row execute function inventario.proteger_vale_confirmado();

create or replace function inventario.proteger_detalle_vale()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_estado text;
begin
  select estado
    into v_estado
  from inventario.vales_traslado
  where id = case when tg_op = 'DELETE' then old.vale_id else new.vale_id end;

  if v_estado <> 'borrador' then
    raise exception using errcode = 'P0001', message = 'Los bienes de un vale confirmado son inmutables';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger proteger_detalle_vale
before insert or update or delete on inventario.vales_bienes
for each row execute function inventario.proteger_detalle_vale();

insert into public.paginas (id, nombre)
select '80612ea4-3ee4-46d8-882d-9e71cc148df1', 'bienes inventariables'
where not exists (
  select 1 from public.paginas where nombre = 'bienes inventariables'
);

insert into public.paginas (id, nombre)
select 'dc8749b9-e30e-460d-a467-b26f13775c84', 'vales de inventario'
where not exists (
  select 1 from public.paginas where nombre = 'vales de inventario'
);

insert into public.paginas (id, nombre)
select '89fb4510-3784-43e4-8207-c64a9965bf59', 'mantenimientos de bienes'
where not exists (
  select 1 from public.paginas where nombre = 'mantenimientos de bienes'
);

alter table inventario.tipos_bien enable row level security;
alter table inventario.bienes enable row level security;
alter table inventario.correlativos_vale enable row level security;
alter table inventario.vales_traslado enable row level security;
alter table inventario.vales_bienes enable row level security;
alter table inventario.mantenimientos_bien enable row level security;

grant usage on schema inventario to authenticated;
revoke all on schema inventario from anon;

grant select, insert, update on inventario.tipos_bien to authenticated;
grant select, insert, update on inventario.bienes to authenticated;
grant select, insert, update on inventario.correlativos_vale to authenticated;
grant select, insert, update on inventario.vales_traslado to authenticated;
grant select, insert, delete on inventario.vales_bienes to authenticated;
grant select, insert, update on inventario.mantenimientos_bien to authenticated;

revoke all on all tables in schema inventario from anon;
revoke delete on inventario.tipos_bien, inventario.bienes,
  inventario.vales_traslado, inventario.mantenimientos_bien from authenticated;

create policy tipos_bien_select
on inventario.tipos_bien for select to authenticated
using (
  inventario.tiene_permiso('bienes inventariables', 'ver')
  or inventario.tiene_permiso('bienes inventariables', 'editar')
  or inventario.tiene_permiso('bienes inventariables', 'eliminar')
  or inventario.tiene_permiso('vales de inventario', 'ver')
  or inventario.tiene_permiso('vales de inventario', 'editar')
  or inventario.tiene_permiso('mantenimientos de bienes', 'ver')
  or inventario.tiene_permiso('mantenimientos de bienes', 'editar')
);

create policy tipos_bien_insert
on inventario.tipos_bien for insert to authenticated
with check (inventario.tiene_permiso('bienes inventariables', 'editar'));

create policy tipos_bien_update
on inventario.tipos_bien for update to authenticated
using (
  inventario.tiene_permiso('bienes inventariables', 'editar')
  or inventario.tiene_permiso('bienes inventariables', 'eliminar')
)
with check (
  inventario.tiene_permiso('bienes inventariables', 'editar')
  or inventario.tiene_permiso('bienes inventariables', 'eliminar')
);

create policy bienes_select
on inventario.bienes for select to authenticated
using (
  inventario.tiene_permiso('bienes inventariables', 'ver')
  or inventario.tiene_permiso('bienes inventariables', 'editar')
  or inventario.tiene_permiso('vales de inventario', 'ver')
  or inventario.tiene_permiso('vales de inventario', 'editar')
  or inventario.tiene_permiso('mantenimientos de bienes', 'ver')
  or inventario.tiene_permiso('mantenimientos de bienes', 'editar')
);

create policy bienes_insert
on inventario.bienes for insert to authenticated
with check (inventario.tiene_permiso('bienes inventariables', 'editar'));

create policy bienes_update_por_vale
on inventario.bienes for update to authenticated
using (inventario.tiene_permiso('vales de inventario', 'editar'))
with check (inventario.tiene_permiso('vales de inventario', 'editar'));

create policy correlativos_vale_manage
on inventario.correlativos_vale for all to authenticated
using (inventario.tiene_permiso('vales de inventario', 'editar'))
with check (inventario.tiene_permiso('vales de inventario', 'editar'));

create policy vales_select
on inventario.vales_traslado for select to authenticated
using (
  inventario.tiene_permiso('vales de inventario', 'ver')
  or inventario.tiene_permiso('vales de inventario', 'editar')
  or inventario.tiene_permiso('vales de inventario', 'eliminar')
  or inventario.tiene_permiso('bienes inventariables', 'ver')
);

create policy vales_insert
on inventario.vales_traslado for insert to authenticated
with check (inventario.tiene_permiso('vales de inventario', 'editar'));

create policy vales_update
on inventario.vales_traslado for update to authenticated
using (
  inventario.tiene_permiso('vales de inventario', 'editar')
  or inventario.tiene_permiso('vales de inventario', 'eliminar')
)
with check (
  inventario.tiene_permiso('vales de inventario', 'editar')
  or inventario.tiene_permiso('vales de inventario', 'eliminar')
);

create policy vales_bienes_select
on inventario.vales_bienes for select to authenticated
using (
  inventario.tiene_permiso('vales de inventario', 'ver')
  or inventario.tiene_permiso('vales de inventario', 'editar')
  or inventario.tiene_permiso('bienes inventariables', 'ver')
);

create policy vales_bienes_insert
on inventario.vales_bienes for insert to authenticated
with check (inventario.tiene_permiso('vales de inventario', 'editar'));

create policy vales_bienes_delete_borrador
on inventario.vales_bienes for delete to authenticated
using (
  inventario.tiene_permiso('vales de inventario', 'editar')
  and exists (
    select 1
    from inventario.vales_traslado as vale
    where vale.id = vales_bienes.vale_id
      and vale.estado = 'borrador'
  )
);

create policy mantenimientos_select
on inventario.mantenimientos_bien for select to authenticated
using (
  inventario.tiene_permiso('mantenimientos de bienes', 'ver')
  or inventario.tiene_permiso('mantenimientos de bienes', 'editar')
  or inventario.tiene_permiso('bienes inventariables', 'ver')
);

create policy mantenimientos_insert
on inventario.mantenimientos_bien for insert to authenticated
with check (inventario.tiene_permiso('mantenimientos de bienes', 'editar'));

create policy mantenimientos_update
on inventario.mantenimientos_bien for update to authenticated
using (inventario.tiene_permiso('mantenimientos de bienes', 'editar'))
with check (inventario.tiene_permiso('mantenimientos de bienes', 'editar'));

create or replace view public.vw_inventario_tipos
with (security_invoker = true)
as
select
  tipo.id,
  tipo.nombre,
  tipo.es_activo,
  tipo.created_at,
  tipo.updated_at
from inventario.tipos_bien as tipo
where inventario.tiene_permiso('bienes inventariables', 'ver');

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
  bien.updated_at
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
  concat_ws(' ', responsable.nombres, responsable.apellidos) as destino_responsable,
  vale.destino_instalacion_id,
  instalacion.nombre_instalacion as destino_instalacion,
  vale.fecha_traslado,
  vale.fecha_envio_digital,
  vale.fecha_recepcion_fisica,
  vale.fecha_entrega_compras,
  vale.enlace_onedrive,
  vale.estado,
  vale.creado_por,
  count(detalle.bien_id)::integer as cantidad_bienes,
  vale.created_at,
  vale.updated_at
from inventario.vales_traslado as vale
left join inventario.vales_bienes as detalle on detalle.vale_id = vale.id
left join public.vw_colaboradores as responsable on responsable.id = vale.destino_responsable_id
left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = vale.destino_instalacion_id
where inventario.tiene_permiso('vales de inventario', 'ver')
group by
  vale.id,
  responsable.nombres,
  responsable.apellidos,
  instalacion.nombre_instalacion;

create or replace view public.vw_inventario_historial_traslados
with (security_invoker = true)
as
select
  detalle.vale_id,
  detalle.bien_id,
  bien.numero_inventario,
  vale.correlativo,
  vale.fecha_traslado,
  detalle.origen_responsable_id,
  concat_ws(' ', responsable_origen.nombres, responsable_origen.apellidos) as origen_responsable,
  detalle.origen_instalacion_id,
  instalacion_origen.nombre_instalacion as origen_instalacion,
  vale.destino_responsable_id,
  concat_ws(' ', responsable_destino.nombres, responsable_destino.apellidos) as destino_responsable,
  vale.destino_instalacion_id,
  instalacion_destino.nombre_instalacion as destino_instalacion,
  vale.estado,
  detalle.created_at
from inventario.vales_bienes as detalle
join inventario.vales_traslado as vale on vale.id = detalle.vale_id
join inventario.bienes as bien on bien.id = detalle.bien_id
left join public.vw_colaboradores as responsable_origen
  on responsable_origen.id = detalle.origen_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_origen
  on instalacion_origen.id = detalle.origen_instalacion_id
left join public.vw_colaboradores as responsable_destino
  on responsable_destino.id = vale.destino_responsable_id
left join public.vw_instalaciones_deportivas as instalacion_destino
  on instalacion_destino.id = vale.destino_instalacion_id
where vale.estado in ('trasladado', 'cerrado')
  and (
    inventario.tiene_permiso('bienes inventariables', 'ver')
    or inventario.tiene_permiso('vales de inventario', 'ver')
  );

create or replace view public.vw_inventario_mantenimientos
with (security_invoker = true)
as
select
  mantenimiento.id,
  mantenimiento.bien_id,
  bien.numero_inventario,
  bien.descripcion as bien_descripcion,
  mantenimiento.tipo,
  mantenimiento.fecha_realizada,
  mantenimiento.descripcion,
  mantenimiento.proveedor_taller,
  mantenimiento.costo,
  mantenimiento.observaciones,
  mantenimiento.evidencia_url,
  mantenimiento.creado_por,
  mantenimiento.created_at,
  mantenimiento.updated_at
from inventario.mantenimientos_bien as mantenimiento
join inventario.bienes as bien on bien.id = mantenimiento.bien_id
where inventario.tiene_permiso('mantenimientos de bienes', 'ver');

revoke all on public.vw_inventario_tipos,
  public.vw_inventario_bienes,
  public.vw_inventario_vales,
  public.vw_inventario_historial_traslados,
  public.vw_inventario_mantenimientos from anon;

grant select on public.vw_inventario_tipos,
  public.vw_inventario_bienes,
  public.vw_inventario_vales,
  public.vw_inventario_historial_traslados,
  public.vw_inventario_mantenimientos to authenticated;

create or replace function public.inventario_crear_tipo(p_nombre text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tipo inventario.tipos_bien%rowtype;
begin
  if not inventario.tiene_permiso('bienes inventariables', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para crear tipos de bien';
  end if;

  if nullif(btrim(p_nombre), '') is null then
    raise exception using errcode = '22023', message = 'El nombre del tipo es obligatorio';
  end if;

  insert into inventario.tipos_bien (nombre)
  values (btrim(p_nombre))
  returning * into v_tipo;

  return jsonb_build_object(
    'id', v_tipo.id,
    'nombre', v_tipo.nombre,
    'es_activo', v_tipo.es_activo
  );
end;
$$;

create or replace function public.inventario_renombrar_tipo(
  p_tipo_id uuid,
  p_nombre text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tipo inventario.tipos_bien%rowtype;
begin
  if not inventario.tiene_permiso('bienes inventariables', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para editar tipos de bien';
  end if;

  if nullif(btrim(p_nombre), '') is null then
    raise exception using errcode = '22023', message = 'El nombre del tipo es obligatorio';
  end if;

  update inventario.tipos_bien
  set nombre = btrim(p_nombre)
  where id = p_tipo_id
  returning * into v_tipo;

  if v_tipo.id is null then
    raise exception using errcode = 'P0002', message = 'Tipo de bien no encontrado';
  end if;

  return jsonb_build_object(
    'id', v_tipo.id,
    'nombre', v_tipo.nombre,
    'es_activo', v_tipo.es_activo
  );
end;
$$;

create or replace function public.inventario_cambiar_estado_tipo(
  p_tipo_id uuid,
  p_es_activo boolean
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tipo inventario.tipos_bien%rowtype;
begin
  if not inventario.tiene_permiso('bienes inventariables', 'eliminar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para cambiar el estado del tipo';
  end if;

  update inventario.tipos_bien
  set es_activo = p_es_activo
  where id = p_tipo_id
  returning * into v_tipo;

  if v_tipo.id is null then
    raise exception using errcode = 'P0002', message = 'Tipo de bien no encontrado';
  end if;

  return jsonb_build_object(
    'id', v_tipo.id,
    'nombre', v_tipo.nombre,
    'es_activo', v_tipo.es_activo
  );
end;
$$;

create or replace function public.inventario_crear_lote_bienes(
  p_tipo_bien_id uuid,
  p_descripcion text,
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

create or replace function public.inventario_crear_vale(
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

  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0 then
    raise exception using errcode = '22023', message = 'El vale debe contener al menos un bien';
  end if;

  if exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id)
  then
    raise exception using errcode = '23505', message = 'Un bien no puede repetirse dentro del vale';
  end if;

  if not exists (
    select 1 from public.vw_colaboradores
    where id = p_destino_responsable_id and es_activo = true
  ) then
    raise exception using errcode = '22023', message = 'El responsable de destino no existe o está inactivo';
  end if;

  if not exists (
    select 1 from public.vw_instalaciones_deportivas
    where id = p_destino_instalacion_id and es_activo = true
  ) then
    raise exception using errcode = '22023', message = 'La instalación de destino no existe o está inactiva';
  end if;

  if (select count(*) from inventario.bienes where id = any(p_bienes)) <> cardinality(p_bienes) then
    raise exception using errcode = 'P0002', message = 'Uno o más bienes no existen o no son accesibles';
  end if;

  if exists (
    select 1
    from inventario.bienes
    where id = any(p_bienes)
      and responsable_id = p_destino_responsable_id
      and instalacion_id = p_destino_instalacion_id
  ) then
    raise exception using errcode = '22023', message = 'Cada bien debe cambiar responsable, instalación o ambos';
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
    destino_responsable_id,
    destino_instalacion_id,
    creado_por
  )
  values (
    v_anio,
    v_numero,
    v_correlativo,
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

create or replace function public.inventario_editar_vale(
  p_vale_id uuid,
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

  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0
    or exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id)
  then
    raise exception using errcode = '22023', message = 'El vale requiere bienes únicos';
  end if;

  if not exists (
    select 1 from public.vw_colaboradores
    where id = p_destino_responsable_id and es_activo = true
  ) or not exists (
    select 1 from public.vw_instalaciones_deportivas
    where id = p_destino_instalacion_id and es_activo = true
  ) then
    raise exception using errcode = '22023', message = 'El responsable o la instalación de destino están inactivos';
  end if;

  if (select count(*) from inventario.bienes where id = any(p_bienes)) <> cardinality(p_bienes) then
    raise exception using errcode = 'P0002', message = 'Uno o más bienes no existen o no son accesibles';
  end if;

  if exists (
    select 1 from inventario.bienes
    where id = any(p_bienes)
      and responsable_id = p_destino_responsable_id
      and instalacion_id = p_destino_instalacion_id
  ) then
    raise exception using errcode = '22023', message = 'Cada bien debe cambiar responsable, instalación o ambos';
  end if;

  update inventario.vales_traslado
  set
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

  if not exists (
    select 1 from public.vw_colaboradores
    where id = v_vale.destino_responsable_id and es_activo = true
  ) or not exists (
    select 1 from public.vw_instalaciones_deportivas
    where id = v_vale.destino_instalacion_id and es_activo = true
  ) then
    raise exception using errcode = '22023', message = 'El responsable o la instalación de destino están inactivos';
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
        bien.responsable_id is distinct from detalle.origen_responsable_id
        or bien.instalacion_id is distinct from detalle.origen_instalacion_id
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

create or replace function public.inventario_actualizar_documentacion_vale(
  p_vale_id uuid,
  p_fecha_envio_digital date,
  p_fecha_recepcion_fisica date,
  p_fecha_entrega_compras date,
  p_enlace_onedrive text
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
    raise exception using errcode = '42501', message = 'No tiene permiso para documentar vales';
  end if;

  if nullif(btrim(p_enlace_onedrive), '') is not null
    and not inventario.es_url_documental_valida(p_enlace_onedrive)
  then
    raise exception using errcode = '22023', message = 'El enlace debe pertenecer a OneDrive o SharePoint y usar HTTPS';
  end if;

  update inventario.vales_traslado
  set
    fecha_envio_digital = p_fecha_envio_digital,
    fecha_recepcion_fisica = p_fecha_recepcion_fisica,
    fecha_entrega_compras = p_fecha_entrega_compras,
    enlace_onedrive = nullif(btrim(p_enlace_onedrive), '')
  where id = p_vale_id
    and estado = 'trasladado'
  returning * into v_vale;

  if v_vale.id is null then
    raise exception using errcode = 'P0001', message = 'Solo se documentan vales trasladados';
  end if;

  return jsonb_build_object(
    'id', v_vale.id,
    'estado', v_vale.estado,
    'fecha_envio_digital', v_vale.fecha_envio_digital,
    'fecha_recepcion_fisica', v_vale.fecha_recepcion_fisica,
    'fecha_entrega_compras', v_vale.fecha_entrega_compras,
    'enlace_onedrive', v_vale.enlace_onedrive
  );
end;
$$;

create or replace function public.inventario_cerrar_vale(p_vale_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_vale inventario.vales_traslado%rowtype;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para cerrar vales';
  end if;

  select * into v_vale
  from inventario.vales_traslado
  where id = p_vale_id
  for update;

  if v_vale.id is null or v_vale.estado <> 'trasladado' then
    raise exception using errcode = 'P0001', message = 'Solo se pueden cerrar vales trasladados';
  end if;

  if v_vale.fecha_envio_digital is null
    or v_vale.fecha_recepcion_fisica is null
    or v_vale.fecha_entrega_compras is null
    or v_vale.enlace_onedrive is null
    or not inventario.es_url_documental_valida(v_vale.enlace_onedrive)
  then
    raise exception using errcode = '22023', message = 'El vale no tiene documentación completa';
  end if;

  perform pg_catalog.set_config('inventario.cerrando_vale', '1', true);

  update inventario.vales_traslado set estado = 'cerrado' where id = p_vale_id;

  return jsonb_build_object('id', p_vale_id, 'estado', 'cerrado');
end;
$$;

create or replace function public.inventario_anular_vale(p_vale_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_correlativo text;
begin
  if not inventario.tiene_permiso('vales de inventario', 'eliminar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para anular vales';
  end if;

  perform pg_catalog.set_config('inventario.anulando_vale', '1', true);

  update inventario.vales_traslado
  set estado = 'anulado'
  where id = p_vale_id and estado = 'borrador'
  returning correlativo into v_correlativo;

  if v_correlativo is null then
    raise exception using errcode = 'P0001', message = 'Solo se pueden anular vales en borrador';
  end if;

  return jsonb_build_object(
    'id', p_vale_id,
    'correlativo', v_correlativo,
    'estado', 'anulado'
  );
end;
$$;

create or replace function public.inventario_guardar_mantenimiento(
  p_bien_id uuid,
  p_tipo text,
  p_fecha_realizada date,
  p_descripcion text,
  p_proveedor_taller text,
  p_costo numeric default null,
  p_observaciones text default null,
  p_evidencia_url text default null,
  p_mantenimiento_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_mantenimiento inventario.mantenimientos_bien%rowtype;
  v_bien_original uuid;
begin
  if not inventario.tiene_permiso('mantenimientos de bienes', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para registrar mantenimientos';
  end if;

  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada';
  end if;

  if p_tipo not in ('mantenimiento', 'reparacion')
    or p_fecha_realizada is null
    or p_fecha_realizada > inventario.fecha_local()
    or nullif(btrim(p_descripcion), '') is null
    or nullif(btrim(p_proveedor_taller), '') is null
    or (p_costo is not null and (p_costo < 0 or scale(p_costo) > 2))
    or (
      nullif(btrim(p_evidencia_url), '') is not null
      and not inventario.es_url_documental_valida(p_evidencia_url)
    )
  then
    raise exception using errcode = '22023', message = 'Los datos del mantenimiento son inválidos';
  end if;

  if not exists (select 1 from inventario.bienes where id = p_bien_id) then
    raise exception using errcode = 'P0002', message = 'Bien no encontrado';
  end if;

  if p_mantenimiento_id is null then
    insert into inventario.mantenimientos_bien (
      bien_id,
      tipo,
      fecha_realizada,
      descripcion,
      proveedor_taller,
      costo,
      observaciones,
      evidencia_url,
      creado_por
    ) values (
      p_bien_id,
      p_tipo,
      p_fecha_realizada,
      btrim(p_descripcion),
      btrim(p_proveedor_taller),
      p_costo,
      nullif(btrim(p_observaciones), ''),
      nullif(btrim(p_evidencia_url), ''),
      auth.uid()
    )
    returning * into v_mantenimiento;
  else
    select bien_id into v_bien_original
    from inventario.mantenimientos_bien
    where id = p_mantenimiento_id
    for update;

    if v_bien_original is null then
      raise exception using errcode = 'P0002', message = 'Mantenimiento no encontrado';
    end if;

    if v_bien_original <> p_bien_id then
      raise exception using errcode = '22023', message = 'No se puede reasignar el mantenimiento a otro bien';
    end if;

    update inventario.mantenimientos_bien
    set
      tipo = p_tipo,
      fecha_realizada = p_fecha_realizada,
      descripcion = btrim(p_descripcion),
      proveedor_taller = btrim(p_proveedor_taller),
      costo = p_costo,
      observaciones = nullif(btrim(p_observaciones), ''),
      evidencia_url = nullif(btrim(p_evidencia_url), '')
    where id = p_mantenimiento_id
    returning * into v_mantenimiento;
  end if;

  return jsonb_build_object(
    'id', v_mantenimiento.id,
    'bien_id', v_mantenimiento.bien_id,
    'tipo', v_mantenimiento.tipo,
    'fecha_realizada', v_mantenimiento.fecha_realizada
  );
end;
$$;

create or replace function public.inventario_buscar_bienes(
  p_termino text default '',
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
    where v_termino = ''
      or bien.numero_inventario ilike '%' || v_termino || '%'
      or coalesce(bien.serie, '') ilike '%' || v_termino || '%'
      or bien.descripcion ilike '%' || v_termino || '%'
      or bien.tipo_bien ilike '%' || v_termino || '%'
      or bien.responsable ilike '%' || v_termino || '%'
      or bien.instalacion ilike '%' || v_termino || '%'
      or bien.requisicion_clave ilike '%' || v_termino || '%'
      or bien.requisicion_anio::text ilike '%' || v_termino || '%'
      or bien.requisicion_numero_global::text ilike '%' || v_termino || '%'
      or coalesce(bien.requisicion_correlativo, '') ilike '%' || v_termino || '%'
      or bien.requisicion_accion ilike '%' || v_termino || '%'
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

create or replace function public.inventario_buscar_bienes_operacion(
  p_contexto text,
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
      bien.updated_at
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
  ), filtrados as (
    select *
    from disponibles as bien
    where v_termino = ''
      or bien.numero_inventario ilike '%' || v_termino || '%'
      or coalesce(bien.serie, '') ilike '%' || v_termino || '%'
      or bien.descripcion ilike '%' || v_termino || '%'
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

create or replace function public.inventario_obtener_detalle_bien(p_bien_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_bien jsonb;
begin
  if not inventario.tiene_permiso('bienes inventariables', 'ver') then
    raise exception using errcode = '42501', message = 'No tiene permiso para consultar bienes';
  end if;

  select to_jsonb(bien) into v_bien
  from public.vw_inventario_bienes as bien
  where bien.id = p_bien_id;

  if v_bien is null then
    raise exception using errcode = 'P0002', message = 'Bien no encontrado';
  end if;

  return jsonb_build_object(
    'bien', v_bien,
    'traslados', coalesce((
      select jsonb_agg(to_jsonb(historial) order by historial.fecha_traslado desc, historial.created_at desc)
      from public.vw_inventario_historial_traslados as historial
      where historial.bien_id = p_bien_id
    ), '[]'::jsonb),
    'mantenimientos', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', mantenimiento.id,
          'bien_id', mantenimiento.bien_id,
          'tipo', mantenimiento.tipo,
          'fecha_realizada', mantenimiento.fecha_realizada,
          'descripcion', mantenimiento.descripcion,
          'proveedor_taller', mantenimiento.proveedor_taller,
          'costo', mantenimiento.costo,
          'observaciones', mantenimiento.observaciones,
          'evidencia_url', mantenimiento.evidencia_url,
          'created_at', mantenimiento.created_at,
          'updated_at', mantenimiento.updated_at
        ) order by mantenimiento.fecha_realizada desc, mantenimiento.created_at desc
      )
      from inventario.mantenimientos_bien as mantenimiento
      where mantenimiento.bien_id = p_bien_id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.inventario_obtener_vale(p_vale_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_vale jsonb;
begin
  if not inventario.tiene_permiso('vales de inventario', 'ver') then
    raise exception using errcode = '42501', message = 'No tiene permiso para consultar vales';
  end if;

  select to_jsonb(vale) into v_vale
  from public.vw_inventario_vales as vale
  where vale.id = p_vale_id;

  if v_vale is null then
    raise exception using errcode = 'P0002', message = 'Vale no encontrado';
  end if;

  return jsonb_build_object(
    'vale', v_vale,
    'bienes', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'bien_id', detalle.bien_id,
          'numero_inventario', bien.numero_inventario,
          'descripcion', bien.descripcion,
          'origen_responsable_id', detalle.origen_responsable_id,
          'origen_responsable', concat_ws(' ', responsable.nombres, responsable.apellidos),
          'origen_instalacion_id', detalle.origen_instalacion_id,
          'origen_instalacion', instalacion.nombre_instalacion
        ) order by bien.numero_inventario
      )
      from inventario.vales_bienes as detalle
      join inventario.bienes as bien on bien.id = detalle.bien_id
      left join public.vw_colaboradores as responsable on responsable.id = detalle.origen_responsable_id
      left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = detalle.origen_instalacion_id
      where detalle.vale_id = p_vale_id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.inventario_obtener_resumen()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not inventario.tiene_permiso('bienes inventariables', 'ver') then
    raise exception using errcode = '42501', message = 'No tiene permiso para consultar el resumen';
  end if;

  return jsonb_build_object(
    'total_bienes', (select count(*) from inventario.bienes),
    'valor_total', (select coalesce(sum(valor), 0) from inventario.bienes),
    'por_tipo', coalesce((
      select jsonb_agg(to_jsonb(resumen) order by resumen.tipo_bien)
      from (
        select
          tipo.id as tipo_bien_id,
          tipo.nombre as tipo_bien,
          count(bien.id)::integer as cantidad,
          coalesce(sum(bien.valor), 0) as valor
        from inventario.tipos_bien as tipo
        left join inventario.bienes as bien on bien.tipo_bien_id = tipo.id
        group by tipo.id, tipo.nombre
      ) as resumen
    ), '[]'::jsonb),
    'por_instalacion', coalesce((
      select jsonb_agg(to_jsonb(resumen) order by resumen.instalacion)
      from (
        select
          bien.instalacion_id,
          instalacion.nombre_instalacion as instalacion,
          count(bien.id)::integer as cantidad,
          coalesce(sum(bien.valor), 0) as valor
        from inventario.bienes as bien
        left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = bien.instalacion_id
        group by bien.instalacion_id, instalacion.nombre_instalacion
      ) as resumen
    ), '[]'::jsonb),
    'ultimos_traslados', coalesce((
      select jsonb_agg(to_jsonb(reciente) order by reciente.fecha_traslado desc, reciente.correlativo desc)
      from (
        select
          vale.id,
          vale.correlativo,
          vale.fecha_traslado,
          concat_ws(' ', responsable.nombres, responsable.apellidos) as destino_responsable,
          instalacion.nombre_instalacion as destino_instalacion,
          count(detalle.bien_id)::integer as cantidad_bienes
        from inventario.vales_traslado as vale
        join inventario.vales_bienes as detalle on detalle.vale_id = vale.id
        left join public.vw_colaboradores as responsable on responsable.id = vale.destino_responsable_id
        left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = vale.destino_instalacion_id
        where vale.estado in ('trasladado', 'cerrado')
        group by vale.id, responsable.nombres, responsable.apellidos, instalacion.nombre_instalacion
        order by vale.fecha_traslado desc, vale.correlativo desc
        limit 10
      ) as reciente
    ), '[]'::jsonb),
    'documentacion_pendiente', coalesce((
      select jsonb_agg(to_jsonb(pendiente) order by pendiente.fecha_traslado, pendiente.correlativo)
      from (
        select
          vale.id,
          vale.correlativo,
          vale.fecha_traslado,
          vale.fecha_envio_digital,
          vale.fecha_recepcion_fisica,
          vale.fecha_entrega_compras,
          vale.enlace_onedrive
        from inventario.vales_traslado as vale
        where vale.estado = 'trasladado'
          and (
            vale.fecha_envio_digital is null
            or vale.fecha_recepcion_fisica is null
            or vale.fecha_entrega_compras is null
            or vale.enlace_onedrive is null
          )
      ) as pendiente
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function inventario.normalizar_inventario(text) from public, anon;
revoke execute on function inventario.fecha_local() from public, anon;
revoke execute on function inventario.es_url_documental_valida(text) from public, anon;
revoke execute on function inventario.tiene_permiso(text, text) from public, anon;
revoke execute on function inventario.actualizar_updated_at() from public, anon;
revoke execute on function inventario.impedir_eliminacion() from public, anon;
revoke execute on function inventario.proteger_bien() from public, anon;
revoke execute on function inventario.proteger_vale_confirmado() from public, anon;
revoke execute on function inventario.proteger_detalle_vale() from public, anon;

grant execute on function inventario.normalizar_inventario(text) to authenticated;
grant execute on function inventario.fecha_local() to authenticated;
grant execute on function inventario.es_url_documental_valida(text) to authenticated;
grant execute on function inventario.tiene_permiso(text, text) to authenticated;

revoke execute on function public.inventario_crear_tipo(text) from public, anon;
revoke execute on function public.inventario_renombrar_tipo(uuid, text) from public, anon;
revoke execute on function public.inventario_cambiar_estado_tipo(uuid, boolean) from public, anon;
revoke execute on function public.inventario_crear_lote_bienes(uuid, text, jsonb, jsonb) from public, anon;
revoke execute on function public.inventario_crear_vale(uuid, uuid, uuid[]) from public, anon;
revoke execute on function public.inventario_editar_vale(uuid, uuid, uuid, uuid[]) from public, anon;
revoke execute on function public.inventario_confirmar_vale(uuid, date) from public, anon;
revoke execute on function public.inventario_actualizar_documentacion_vale(uuid, date, date, date, text) from public, anon;
revoke execute on function public.inventario_cerrar_vale(uuid) from public, anon;
revoke execute on function public.inventario_anular_vale(uuid) from public, anon;
revoke execute on function public.inventario_guardar_mantenimiento(uuid, text, date, text, text, numeric, text, text, uuid) from public, anon;
revoke execute on function public.inventario_buscar_bienes(text, integer, integer) from public, anon;
revoke execute on function public.inventario_buscar_bienes_operacion(text, text, integer, integer) from public, anon;
revoke execute on function public.inventario_obtener_detalle_bien(uuid) from public, anon;
revoke execute on function public.inventario_obtener_vale(uuid) from public, anon;
revoke execute on function public.inventario_obtener_resumen() from public, anon;

grant execute on function public.inventario_crear_tipo(text) to authenticated;
grant execute on function public.inventario_renombrar_tipo(uuid, text) to authenticated;
grant execute on function public.inventario_cambiar_estado_tipo(uuid, boolean) to authenticated;
grant execute on function public.inventario_crear_lote_bienes(uuid, text, jsonb, jsonb) to authenticated;
grant execute on function public.inventario_crear_vale(uuid, uuid, uuid[]) to authenticated;
grant execute on function public.inventario_editar_vale(uuid, uuid, uuid, uuid[]) to authenticated;
grant execute on function public.inventario_confirmar_vale(uuid, date) to authenticated;
grant execute on function public.inventario_actualizar_documentacion_vale(uuid, date, date, date, text) to authenticated;
grant execute on function public.inventario_cerrar_vale(uuid) to authenticated;
grant execute on function public.inventario_anular_vale(uuid) to authenticated;
grant execute on function public.inventario_guardar_mantenimiento(uuid, text, date, text, text, numeric, text, text, uuid) to authenticated;
grant execute on function public.inventario_buscar_bienes(text, integer, integer) to authenticated;
grant execute on function public.inventario_buscar_bienes_operacion(text, text, integer, integer) to authenticated;
grant execute on function public.inventario_obtener_detalle_bien(uuid) to authenticated;
grant execute on function public.inventario_obtener_vale(uuid) to authenticated;
grant execute on function public.inventario_obtener_resumen() to authenticated;

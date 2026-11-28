begin;

create extension if not exists btree_gist with schema extensions;

insert into public.paginas (nombre)
values ('control de eventos autorizados')
on conflict (nombre) do nothing;

create schema if not exists eventos;
revoke all on schema eventos from public, anon;
grant usage on schema eventos to authenticated, service_role;

create schema if not exists eventos_privado;
revoke all on schema eventos_privado from public, anon;
grant usage on schema eventos_privado to authenticated;

create table eventos.deportes (
  id smallint generated always as identity primary key,
  nombre text not null unique,
  orden smallint not null unique,
  es_activo boolean not null default true
);

insert into eventos.deportes (nombre, orden) values
  ('Ajedrez', 1),
  ('Andinismo', 2),
  ('Atletismo', 3),
  ('Bádminton', 4),
  ('Baloncesto', 5),
  ('Balonmano', 6),
  ('Béisbol', 7),
  ('Boliche', 8),
  ('Boxeo', 9),
  ('Ciclismo', 10),
  ('Esgrima', 11),
  ('Fisicoculturismo', 12),
  ('Fútbol', 13),
  ('Gimnasia', 14),
  ('Judo', 15),
  ('Karate Do', 16),
  ('Levantamiento de Pesas', 17),
  ('Levantamiento de Potencia', 18),
  ('Luchas', 19),
  ('Motociclismo', 20),
  ('Natación', 21),
  ('Patinaje', 22),
  ('Remo y Canotaje', 23),
  ('Taekwondo', 24),
  ('Tenis de Campo', 25),
  ('Tenis de Mesa', 26),
  ('Tiro Deportivo', 27),
  ('Triatlón', 28),
  ('Voleibol', 29),
  ('Ecuestres', 30),
  ('Golf', 31),
  ('Hockey', 32),
  ('Kickboxing', 33),
  ('Navegación a Vela', 34),
  ('Paracaidismo', 35),
  ('Pentatlón Moderno', 36),
  ('Softbol', 37),
  ('Surf', 38),
  ('Tiro con Arco', 39),
  ('Tiro con Arma de Caza', 40),
  ('Vuelo Libre', 41),
  ('Rugby', 42),
  ('Billar', 43),
  ('Pesca Deportiva', 44),
  ('Polo', 45),
  ('Raquetbol', 46),
  ('Squash', 47)
on conflict (nombre) do update set orden = excluded.orden, es_activo = true;

create table eventos.registros (
  id uuid primary key default gen_random_uuid(),
  instalacion_id uuid not null references infraestructura.instalaciones_deportivas(id) on delete restrict,
  fecha_inicio date not null,
  fecha_fin date not null,
  hora_inicio time without time zone not null,
  hora_fin time without time zone not null,
  cantidad_personas integer not null check (cantidad_personas > 0),
  deporte_id smallint not null references eventos.deportes(id) on delete restrict,
  tipo_entidad text not null check (tipo_entidad in ('asociacion', 'federacion')),
  nombre_evento text not null check (length(btrim(nombre_evento)) > 0),
  registrado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  actualizado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp(),
  actualizado_at timestamptz not null default statement_timestamp(),
  constraint eventos_registros_horario_valido
    check ((fecha_fin + hora_fin) > (fecha_inicio + hora_inicio)),
  constraint eventos_registros_sin_solapamiento
    exclude using gist (
      instalacion_id extensions.gist_uuid_ops with =,
      tsrange(fecha_inicio + hora_inicio, fecha_fin + hora_fin, '[)') with &&
    )
);

create index eventos_registros_instalacion_inicio_idx
  on eventos.registros (instalacion_id, fecha_inicio, hora_inicio);

create table eventos.registros_auditoria (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null,
  instalacion_id uuid not null,
  fecha_inicio date not null,
  fecha_fin date not null,
  hora_inicio time without time zone not null,
  hora_fin time without time zone not null,
  cantidad_personas integer not null,
  deporte_id smallint not null,
  tipo_entidad text not null,
  nombre_evento text not null,
  registrado_por uuid not null,
  actualizado_por uuid not null,
  creado_at timestamptz not null,
  actualizado_at timestamptz not null,
  eliminado_por uuid not null default auth.uid() references auth.users(id) on delete restrict,
  eliminado_at timestamptz not null default statement_timestamp()
);

comment on table eventos.deportes is 'Catálogo de deportes disponibles para el registro de eventos.';
comment on table eventos.registros is 'Control de eventos autorizados en instalaciones deportivas.';
comment on table eventos.registros_auditoria is 'Copia interna de los eventos eliminados.';

create or replace function eventos_privado.tiene_permiso(p_permiso text)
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
          from autorizacion.acceso_paginas as permiso
          join public.paginas as pagina_permiso on pagina_permiso.id = permiso.pagina_id
          where permiso.rol_id = perfil.rol_id
            and permiso.area_id is not distinct from perfil.area_id
            and pagina_permiso.nombre = 'control de eventos autorizados'
            and case p_permiso
              when 'ver' then permiso.permiso_ver
              when 'editar' then permiso.permiso_editar
              when 'eliminar' then permiso.permiso_eliminar
              else false
            end
        )
      )
  ), false);
$$;

create or replace function eventos_privado.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_instalacion_id is not null
    and exists (
      select 1
      from infraestructura.instalaciones_deportivas as destino
      where destino.id = p_instalacion_id and destino.es_activo
    )
    and (
      exists (
        select 1
        from autorizacion.perfil as perfil
        join autorizacion.roles as rol on rol.id = perfil.rol_id
        where perfil.user_id = (select auth.uid())
          and lower(btrim(rol.rol)) = 'heroe'
      )
      or exists (
        select 1
        from autorizacion.perfil as perfil
        join rrhh.colaborador_plaza as asignacion
          on asignacion.colaborador_id = perfil.colaborador_id
          and asignacion.fecha_fin is null
        join rrhh.plazas as plaza
          on plaza.id = asignacion.plaza_id and plaza.es_activo
        join infraestructura.instalaciones_deportivas as origen
          on origen.id = plaza.instalacion_id and origen.es_activo
        join infraestructura.instalaciones_deportivas as destino
          on destino.id = p_instalacion_id and destino.es_activo
        where perfil.user_id = (select auth.uid())
          and (
            plaza.instalacion_id = p_instalacion_id
            or (
              plaza.es_regional
              and origen.region_id is not null
              and origen.region_id = destino.region_id
            )
          )
      )
    );
$$;

create or replace function eventos_privado.instalaciones_disponibles()
returns table (id uuid, nombre_instalacion text, region text)
language sql
stable
security definer
set search_path = ''
as $$
  select instalacion.id, instalacion.nombre, region.nombre
  from infraestructura.instalaciones_deportivas as instalacion
  left join infraestructura.regiones as region on region.id = instalacion.region_id
  where instalacion.es_activo
    and eventos_privado.tiene_permiso('ver')
    and eventos_privado.instalacion_en_alcance(instalacion.id)
  order by region.nombre nulls last, instalacion.nombre;
$$;

create or replace function public.eventos_instalaciones_disponibles()
returns table (id uuid, nombre_instalacion text, region text)
language sql
stable
set search_path = ''
as $$
  select disponibles.id, disponibles.nombre_instalacion, disponibles.region
  from eventos_privado.instalaciones_disponibles() as disponibles;
$$;

create or replace function eventos_privado.actualizar_evento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.registrado_por := old.registrado_por;
    new.creado_at := old.creado_at;
  else
    new.registrado_por := auth.uid();
  end if;

  new.actualizado_por := auth.uid();
  new.actualizado_at := statement_timestamp();
  return new;
end;
$$;

create or replace function eventos_privado.auditar_eliminacion_evento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into eventos.registros_auditoria (
    registro_id, instalacion_id, fecha_inicio, fecha_fin, hora_inicio, hora_fin,
    cantidad_personas, deporte_id, tipo_entidad, nombre_evento,
    registrado_por, actualizado_por, creado_at, actualizado_at
  ) values (
    old.id, old.instalacion_id, old.fecha_inicio, old.fecha_fin, old.hora_inicio, old.hora_fin,
    old.cantidad_personas, old.deporte_id, old.tipo_entidad, old.nombre_evento,
    old.registrado_por, old.actualizado_por, old.creado_at, old.actualizado_at
  );
  return old;
end;
$$;

create trigger eventos_registros_actualizar
before insert or update on eventos.registros
for each row execute function eventos_privado.actualizar_evento();

create trigger eventos_registros_auditar_eliminacion
before delete on eventos.registros
for each row execute function eventos_privado.auditar_eliminacion_evento();

alter table eventos.deportes enable row level security;
alter table eventos.registros enable row level security;
alter table eventos.registros_auditoria enable row level security;

revoke all on table eventos.deportes, eventos.registros, eventos.registros_auditoria
  from public, anon, authenticated;
grant select on table eventos.deportes to authenticated;
grant select, insert, update, delete on table eventos.registros to authenticated;
grant select on table eventos.registros_auditoria to service_role;

create policy eventos_deportes_select on eventos.deportes
  for select to authenticated
  using (
    eventos_privado.tiene_permiso('ver')
    or eventos_privado.tiene_permiso('editar')
  );

create policy eventos_registros_select on eventos.registros
  for select to authenticated
  using (
    eventos_privado.tiene_permiso('ver')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  );

create policy eventos_registros_insert on eventos.registros
  for insert to authenticated
  with check (
    eventos_privado.tiene_permiso('editar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
    and registrado_por = (select auth.uid())
    and actualizado_por = (select auth.uid())
  );

create policy eventos_registros_update on eventos.registros
  for update to authenticated
  using (
    eventos_privado.tiene_permiso('editar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  )
  with check (
    eventos_privado.tiene_permiso('editar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  );

create policy eventos_registros_delete on eventos.registros
  for delete to authenticated
  using (
    eventos_privado.tiene_permiso('eliminar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  );

revoke all on function eventos_privado.tiene_permiso(text) from public, anon;
revoke all on function eventos_privado.instalacion_en_alcance(uuid) from public, anon;
revoke all on function eventos_privado.instalaciones_disponibles() from public, anon;
revoke all on function eventos_privado.actualizar_evento() from public, anon, authenticated;
revoke all on function eventos_privado.auditar_eliminacion_evento() from public, anon, authenticated;
grant execute on function eventos_privado.tiene_permiso(text) to authenticated;
grant execute on function eventos_privado.instalacion_en_alcance(uuid) to authenticated;
grant execute on function eventos_privado.instalaciones_disponibles() to authenticated;

revoke all on function public.eventos_instalaciones_disponibles() from public, anon;
grant execute on function public.eventos_instalaciones_disponibles() to authenticated;

notify pgrst, 'reload schema';

commit;

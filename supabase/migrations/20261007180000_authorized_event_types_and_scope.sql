begin;

create table eventos.tipos_evento (
  id smallint generated always as identity primary key,
  nombre text not null check (length(btrim(nombre)) between 1 and 100),
  es_activo boolean not null default true,
  creado_por uuid default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp()
);

create unique index tipos_evento_nombre_ci_uidx
  on eventos.tipos_evento (lower(btrim(nombre)));

insert into eventos.tipos_evento (nombre)
values ('Otro');

alter table eventos.registros
  add column tipo_evento_id smallint,
  add column es_internacional boolean not null default false;

update eventos.registros
set tipo_evento_id = (select id from eventos.tipos_evento where nombre = 'Otro')
where tipo_evento_id is null;

alter table eventos.registros
  alter column tipo_evento_id set not null,
  add constraint eventos_registros_tipo_evento_fk
    foreign key (tipo_evento_id) references eventos.tipos_evento(id) on delete restrict;

alter table eventos.registros_auditoria
  add column tipo_evento_id smallint,
  add column es_internacional boolean not null default false;

comment on table eventos.tipos_evento is 'Catálogo administrable de tipos de eventos autorizados.';
comment on column eventos.registros.es_internacional is 'Indica si el evento es internacional; false representa evento nacional.';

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
    registrado_por, actualizado_por, creado_at, actualizado_at,
    tipo_evento_id, es_internacional
  ) values (
    old.id, old.instalacion_id, old.fecha_inicio, old.fecha_fin, old.hora_inicio, old.hora_fin,
    old.cantidad_personas, old.deporte_id, old.tipo_entidad, old.nombre_evento,
    old.registrado_por, old.actualizado_por, old.creado_at, old.actualizado_at,
    old.tipo_evento_id, old.es_internacional
  );
  return old;
end;
$$;

alter table eventos.tipos_evento enable row level security;
revoke all on table eventos.tipos_evento from public, anon, authenticated;
grant select, insert on table eventos.tipos_evento to authenticated;
grant usage, select on sequence eventos.tipos_evento_id_seq to authenticated;

create policy eventos_tipos_evento_select on eventos.tipos_evento
  for select to authenticated
  using (
    eventos_privado.tiene_permiso('ver')
    or eventos_privado.tiene_permiso('editar')
  );

create policy eventos_tipos_evento_insert on eventos.tipos_evento
  for insert to authenticated
  with check (
    eventos_privado.tiene_permiso('editar')
    and creado_por = (select auth.uid())
  );

notify pgrst, 'reload schema';

commit;

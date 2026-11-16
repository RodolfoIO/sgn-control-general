begin;

create table eventos.tipos_entidad (
  id smallint generated always as identity primary key,
  nombre text not null check (length(btrim(nombre)) between 1 and 100),
  es_activo boolean not null default true,
  creado_por uuid default auth.uid() references auth.users(id) on delete restrict,
  creado_at timestamptz not null default statement_timestamp()
);

create unique index tipos_entidad_nombre_ci_uidx
  on eventos.tipos_entidad (lower(btrim(nombre)));

insert into eventos.tipos_entidad (nombre)
values ('Asociación'), ('Federación');

alter table eventos.registros
  add column tipo_entidad_id smallint;

update eventos.registros as registro
set tipo_entidad_id = entidad.id
from eventos.tipos_entidad as entidad
where (lower(registro.tipo_entidad) = 'asociacion' and entidad.nombre = 'Asociación')
   or (lower(registro.tipo_entidad) = 'federacion' and entidad.nombre = 'Federación');

alter table eventos.registros
  alter column tipo_entidad_id set not null,
  add constraint eventos_registros_tipo_entidad_fk
    foreign key (tipo_entidad_id) references eventos.tipos_entidad(id) on delete restrict,
  drop constraint if exists registros_tipo_entidad_check,
  drop column tipo_entidad;

alter table eventos.registros_auditoria
  add column tipo_entidad_id smallint;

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
    tipo_evento_id, es_internacional, tipo_entidad_id
  ) values (
    old.id, old.instalacion_id, old.fecha_inicio, old.fecha_fin, old.hora_inicio, old.hora_fin,
    old.cantidad_personas, old.deporte_id,
    (select entidad.nombre from eventos.tipos_entidad as entidad where entidad.id = old.tipo_entidad_id),
    old.nombre_evento, old.registrado_por, old.actualizado_por, old.creado_at, old.actualizado_at,
    old.tipo_evento_id, old.es_internacional, old.tipo_entidad_id
  );
  return old;
end;
$$;

alter table eventos.tipos_entidad enable row level security;
revoke all on table eventos.tipos_entidad from public, anon, authenticated;
grant select, insert on table eventos.tipos_entidad to authenticated;
grant usage, select on sequence eventos.tipos_entidad_id_seq to authenticated;

create policy eventos_tipos_entidad_select on eventos.tipos_entidad
  for select to authenticated
  using (
    eventos_privado.tiene_permiso('ver')
    or eventos_privado.tiene_permiso('editar')
  );

create policy eventos_tipos_entidad_insert on eventos.tipos_entidad
  for insert to authenticated
  with check (
    eventos_privado.tiene_permiso('editar')
    and creado_por = (select auth.uid())
  );

notify pgrst, 'reload schema';

commit;

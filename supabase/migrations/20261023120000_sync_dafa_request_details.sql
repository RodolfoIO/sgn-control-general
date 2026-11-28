begin;

alter table eventos.solicitudes_dafa
  add column if not exists payload jsonb not null default '{}'::jsonb,
  add column if not exists fecha_solicitud text,
  add column if not exists fecha_respuesta text,
  add column if not exists instalacion_solicitada text,
  alter column "Servicio" drop not null,
  alter column "Unidad Administrativa" drop not null,
  alter column "Solicitante" drop not null,
  alter column "Motivo NFA" drop not null,
  alter column "Observaciones" drop not null,
  alter column "Fecha ingreso UA" drop not null,
  alter column "Fecha proceso" drop not null,
  alter column "Fecha estado actual" drop not null;

comment on column eventos.solicitudes_dafa.payload is 'Respuesta completa vigente del API DAFA para mostrar datos actualizados.';
comment on column eventos.solicitudes_dafa.fecha_solicitud is 'Fecha en que el sistema registró por primera vez la solicitud DAFA.';
comment on column eventos.solicitudes_dafa.fecha_respuesta is 'Fecha en que el sistema observó por primera vez un estado atendido de DAFA.';

create or replace function eventos_privado.registrar_fechas_sincronizacion_dafa()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fecha_solicitud is null then
    new.fecha_solicitud := statement_timestamp()::text;
  end if;
  if new.fecha_respuesta is null
    and new."Estado" in ('ATENDIDA TOTALMENTE', 'ATENDIDA PARCIALMENTE') then
    new.fecha_respuesta := statement_timestamp()::text;
  end if;
  return new;
end;
$$;

create trigger solicitudes_dafa_registrar_fechas_sincronizacion
before insert or update on eventos.solicitudes_dafa
for each row execute function eventos_privado.registrar_fechas_sincronizacion_dafa();
revoke all on function eventos_privado.registrar_fechas_sincronizacion_dafa() from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;

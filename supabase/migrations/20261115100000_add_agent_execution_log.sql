begin;

create schema if not exists agentes;
revoke all on schema agentes from public, anon;
grant usage on schema agentes to authenticated;

create table agentes.agent_execution_log (
  id bigint generated always as identity primary key,
  trace_id uuid not null,
  usuario_id uuid not null references auth.users (id) on delete restrict,
  agente text not null,
  proveedor text not null,
  modelo text,
  esfuerzo text,
  inicio timestamptz not null default statement_timestamp(),
  fin timestamptz,
  entrada text,
  salida text,
  estado text check (
    estado in ('OK', 'FALTA_INFO', 'SIN_DATOS', 'ESCALAR', 'RECHAZADO', 'ERROR')
  ),
  herramientas jsonb,
  tokens_entrada integer check (tokens_entrada is null or tokens_entrada >= 0),
  tokens_cache integer check (tokens_cache is null or tokens_cache >= 0),
  tokens_salida integer check (tokens_salida is null or tokens_salida >= 0),
  tokens_razonamiento integer check (
    tokens_razonamiento is null or tokens_razonamiento >= 0
  ),
  respuesta_id text,
  error text,
  constraint agent_execution_log_fin_after_inicio check (fin is null or fin >= inicio)
);

create index agent_execution_log_trace_id_idx
  on agentes.agent_execution_log (trace_id);
create index agent_execution_log_inicio_idx
  on agentes.agent_execution_log (inicio desc);

create table agentes.agent_feedback (
  id bigint generated always as identity primary key,
  trace_id uuid not null,
  usuario_id uuid not null references auth.users (id) on delete restrict,
  util boolean not null,
  comentario text check (comentario is null or length(comentario) <= 2000),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  constraint agent_feedback_trace_usuario_key unique (trace_id, usuario_id)
);

create index agent_feedback_trace_id_idx
  on agentes.agent_feedback (trace_id);

alter table agentes.agent_execution_log enable row level security;
alter table agentes.agent_feedback enable row level security;

create function agentes.es_administrador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    exists (
      select 1
      from public.vw_perfil as perfil
      where perfil.user_id = (select auth.uid())
        and lower(btrim(perfil.rol)) in ('heroe', 'admin')
    ),
    false
  );
$$;

revoke all on function agentes.es_administrador() from public, anon;
grant execute on function agentes.es_administrador() to authenticated;

revoke all on table
  agentes.agent_execution_log,
  agentes.agent_feedback
from public, anon, authenticated;
grant select on table
  agentes.agent_execution_log,
  agentes.agent_feedback
to authenticated;

create policy agent_execution_log_lectura_administracion
on agentes.agent_execution_log
for select
to authenticated
using ((select agentes.es_administrador()));

create policy agent_feedback_lectura_administracion
on agentes.agent_feedback
for select
to authenticated
using ((select agentes.es_administrador()));

create function public.agentes_registrar_ejecucion(
  p_trace_id uuid,
  p_usuario_id uuid,
  p_agente text,
  p_proveedor text,
  p_modelo text,
  p_esfuerzo text,
  p_inicio timestamptz,
  p_fin timestamptz,
  p_entrada text,
  p_salida text,
  p_estado text,
  p_herramientas jsonb,
  p_tokens_entrada integer,
  p_tokens_cache integer,
  p_tokens_salida integer,
  p_tokens_razonamiento integer,
  p_respuesta_id text,
  p_error text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  insert into agentes.agent_execution_log (
    trace_id,
    usuario_id,
    agente,
    proveedor,
    modelo,
    esfuerzo,
    inicio,
    fin,
    entrada,
    salida,
    estado,
    herramientas,
    tokens_entrada,
    tokens_cache,
    tokens_salida,
    tokens_razonamiento,
    respuesta_id,
    error
  )
  values (
    p_trace_id,
    p_usuario_id,
    p_agente,
    p_proveedor,
    p_modelo,
    p_esfuerzo,
    p_inicio,
    p_fin,
    p_entrada,
    p_salida,
    p_estado,
    p_herramientas,
    p_tokens_entrada,
    p_tokens_cache,
    p_tokens_salida,
    p_tokens_razonamiento,
    p_respuesta_id,
    p_error
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.agentes_registrar_ejecucion(
  uuid,
  uuid,
  text,
  text,
  text,
  text,
  timestamptz,
  timestamptz,
  text,
  text,
  text,
  jsonb,
  integer,
  integer,
  integer,
  integer,
  text,
  text
) from public, anon, authenticated;
grant execute on function public.agentes_registrar_ejecucion(
  uuid,
  uuid,
  text,
  text,
  text,
  text,
  timestamptz,
  timestamptz,
  text,
  text,
  text,
  jsonb,
  integer,
  integer,
  integer,
  integer,
  text,
  text
) to service_role;

create function public.agentes_valorar(
  p_trace_id uuid,
  p_util boolean,
  p_comentario text default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_id bigint;
  v_comentario text := nullif(btrim(p_comentario), '');
begin
  if v_usuario_id is null then
    raise exception using
      errcode = '42501',
      message = 'Se requiere una sesión autenticada';
  end if;

  if not exists (
    select 1
    from agentes.agent_execution_log as ejecucion
    where ejecucion.trace_id = p_trace_id
      and ejecucion.usuario_id = v_usuario_id
  ) then
    raise exception using
      errcode = '42501',
      message = 'No puede valorar una ejecución ajena';
  end if;

  insert into agentes.agent_feedback (
    trace_id,
    usuario_id,
    util,
    comentario
  )
  values (
    p_trace_id,
    v_usuario_id,
    p_util,
    v_comentario
  )
  on conflict (trace_id, usuario_id) do update
  set util = excluded.util,
      comentario = excluded.comentario,
      updated_at = statement_timestamp()
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.agentes_valorar(uuid, boolean, text)
  from public, anon;
grant execute on function public.agentes_valorar(uuid, boolean, text)
  to authenticated;

comment on schema agentes is
  'Metadatos internos del asistente; no se expone en la API REST.';
comment on table agentes.agent_execution_log is
  'Una fila por ejecución de agente. Solo administración puede leerla.';
comment on table agentes.agent_feedback is
  'Valoración de una ejecución por el usuario que la realizó.';

commit;

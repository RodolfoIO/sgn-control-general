-- F8-A1: costo estimado por ejecución de agente a partir de la bitácora.
--
-- La vista `agentes.costo_ejecucion` aplica los precios de docs/agentes/arquitectura/08-costos.md
-- (USD por millón de tokens; verificados el 2 de noviembre de 2026) a cada fila de
-- `agentes.agent_execution_log`. Es `security_invoker`: la RLS de la bitácora (solo
-- administración) decide qué filas ve cada persona, así que quien no es administrador la
-- consulta vacía. Para cambiar un precio, reemplazar la vista (`create or replace view`) con una
-- migración nueva y actualizar 08-costos.md.
--
-- `tokens_entrada` incluye los tokens en caché y `tokens_salida` incluye los de razonamiento
-- (así los reporta la Responses API): costo de entrada = (entrada - caché) * precio_entrada +
-- caché * precio_caché.

begin;

create view agentes.costo_ejecucion
with (security_invoker = true) as
select
  l.id,
  l.trace_id,
  l.agente,
  l.proveedor,
  l.modelo,
  l.inicio,
  coalesce(l.tokens_entrada, 0) as tokens_entrada,
  coalesce(l.tokens_cache, 0) as tokens_cache,
  coalesce(l.tokens_salida, 0) as tokens_salida,
  coalesce(l.tokens_razonamiento, 0) as tokens_razonamiento,
  case
    when p.modelo is null then null
    else (
      (greatest(coalesce(l.tokens_entrada, 0) - coalesce(l.tokens_cache, 0), 0)) * p.entrada
      + coalesce(l.tokens_cache, 0) * p.cache
      + coalesce(l.tokens_salida, 0) * p.salida
    ) / 1000000.0
  end::numeric(14, 8) as usd_estimado,
  (p.modelo is null and l.proveedor = 'openai') as sin_precio
from agentes.agent_execution_log as l
left join (
  values
    ('gpt-6-luna', 0.10, 0.01, 0.50),
    ('gpt-6.1-terra', 1.00, 0.05, 5.00),
    ('gpt-6.1-sol', 2.00, 0.10, 10.00),
    ('gpt-6-astra', 10.00, 1.00, 50.00)
) as p (modelo, entrada, cache, salida) on p.modelo = l.modelo;

revoke all on table agentes.costo_ejecucion from public, anon, authenticated;
grant select on table agentes.costo_ejecucion to authenticated;

comment on view agentes.costo_ejecucion is
  'Costo estimado (USD) por ejecución de agente con los precios de 08-costos.md. Solo administración ve filas (RLS de la bitácora).';
comment on column agentes.costo_ejecucion.id is 'Identificador de la fila de la bitácora.';
comment on column agentes.costo_ejecucion.trace_id is 'Identificador de la consulta completa (agrupa todos sus agentes).';
comment on column agentes.costo_ejecucion.agente is 'Agente que se ejecutó.';
comment on column agentes.costo_ejecucion.proveedor is 'openai, fake o ninguno.';
comment on column agentes.costo_ejecucion.modelo is 'Modelo usado; nulo si no hubo llamada al modelo.';
comment on column agentes.costo_ejecucion.inicio is 'Inicio de la ejecución.';
comment on column agentes.costo_ejecucion.tokens_entrada is 'Tokens de entrada, incluidos los servidos desde caché.';
comment on column agentes.costo_ejecucion.tokens_cache is 'Tokens de entrada servidos desde la caché de prompts.';
comment on column agentes.costo_ejecucion.tokens_salida is 'Tokens de salida, incluidos los de razonamiento.';
comment on column agentes.costo_ejecucion.tokens_razonamiento is 'Tokens de razonamiento (subconjunto de la salida).';
comment on column agentes.costo_ejecucion.usd_estimado is 'USD estimados; nulo si el modelo no tiene precio (proveedor fake o ninguno, o modelo nuevo).';
comment on column agentes.costo_ejecucion.sin_precio is 'Verdadero si es una llamada real a OpenAI con un modelo sin precio en esta vista: hay que actualizarla.';

commit;

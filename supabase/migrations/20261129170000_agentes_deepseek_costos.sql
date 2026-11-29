-- Registra el proveedor DeepSeek en los reportes administrativos de costo.
-- Se usan precios pico publicados, para que la estimación no subestime el gasto.
begin;

create or replace view agentes.costo_ejecucion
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
      greatest(coalesce(l.tokens_entrada, 0) - coalesce(l.tokens_cache, 0), 0) * p.entrada
      + coalesce(l.tokens_cache, 0) * p.cache
      + coalesce(l.tokens_salida, 0) * p.salida
    ) / 1000000.0
  end::numeric(14, 8) as usd_estimado,
  (p.modelo is null and l.proveedor in ('openai', 'deepseek')) as sin_precio
from agentes.agent_execution_log as l
left join (
  values
    ('gpt-6-luna', 0.10, 0.01, 0.50),
    ('gpt-6.1-terra', 1.00, 0.05, 5.00),
    ('gpt-6.1-sol', 2.00, 0.10, 10.00),
    ('gpt-6-astra', 10.00, 1.00, 50.00),
    ('deepseek-flash', 0.30, 0.006, 1.20)
) as p (modelo, entrada, cache, salida) on p.modelo = l.modelo;

revoke all on table agentes.costo_ejecucion from public, anon, authenticated;
grant select on table agentes.costo_ejecucion to authenticated;

-- La RPC ya consultaba esta vista, pero solo sumaba filas OpenAI. Actualiza de manera
-- acotada su filtro para que el resumen incluya proveedores con precio conocido.
do $$
declare
  v_definicion text;
begin
  v_definicion := pg_get_functiondef(
    'public.agentes_bitacora_consultas(timestamptz,timestamptz,text,text,text,integer,integer)'::regprocedure
  );
  if position('where k.proveedor = ''openai''' in v_definicion) = 0 then
    raise exception 'No se encontró el filtro de proveedor esperado en agentes_bitacora_consultas';
  end if;
  v_definicion := replace(
    v_definicion,
    'where k.proveedor = ''openai''',
    'where k.proveedor in (''openai'', ''deepseek'')'
  );
  execute v_definicion;
end;
$$;

comment on view agentes.costo_ejecucion is
  'Costo estimado (USD) por ejecución para modelos con precio configurado. La tarifa DeepSeek Flash es la tarifa pico publicada al 29 nov 2026; solo administración ve filas por RLS.';
comment on column agentes.costo_ejecucion.sin_precio is
  'Verdadero si una llamada real usa un modelo sin precio registrado; actualizar con los precios vigentes.';
comment on column agentes.costo_ejecucion.proveedor is
  'deepseek, openai, fake o ninguno.';

commit;

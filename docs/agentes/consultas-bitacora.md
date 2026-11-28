# Consultas sobre la bitácora de agentes

Consultas SQL listas para medir latencia, consumo, costo y calidad del asistente a partir de
`agentes.agent_execution_log`. Sirven para la evaluación de la Fase 8 (`F8-B1`, `F8-B2`) y para
revisar los criterios de adopción de LangGraph de [D-010](decisiones.md#d-010-flujo-propio-con-forma-de-grafo-langgraph-como-alternativa).

> Las columnas siguen la migración `20261115100000_add_agent_execution_log.sql`. Las consultas de
> costo (3 y 3 bis) usan la vista `agentes.costo_ejecucion` de la migración
> `20261127122000_agentes_costo_ejecucion.sql` (F8-A1), probada con pgTAP
> (`supabase/tests/agent_rpc_seguridad.test.sql`). Las demás se escribieron contra el esquema y
> aún no se han corrido con datos reales de evaluación.

## Cómo usarlas

- Se ejecutan como administración (la tabla solo es legible con el permiso de administración) en
  el stack local (`docker compose up`) o en Supabase Studio.
- Todas filtran por un rango de tiempo con dos parámetros. En `psql`:

  ```sql
  \set desde '2026-11-01'
  \set hasta '2026-12-01'
  ```

  En Studio, reemplazar `:'desde'` y `:'hasta'` por literales (`'2026-11-01'`).
- Para una corrida de evaluación concreta, filtrar además por los `trace_id` de esa corrida.

### Qué significa cada agente en la bitácora

| `agente` | Qué es | ¿Llama al modelo? |
|---|---|---|
| `comunicacion_entrada` | Filtro de alcance (prefiltro de temas denegados + modelo) | Sí, salvo que corte el prefiltro (`proveedor = 'ninguno'`) |
| `orquestador` | Elige dominios | Sí |
| `dominios` | Nodo que ejecuta los dominios en paralelo (envuelve a los `dominio_*`) | No |
| `dominio_inventario`, `dominio_ingresos`, `dominio_eventos` | Un agente de dominio (SQL + RPC) | Sí |
| `analista` | Interpreta las filas | Sí |
| `verificador` | Verificador de cifras (código) | No |
| `comunicacion_salida` | Formato final | Sí |
| `flujo` | Fila de cierre cuando el flujo corta con ESCALAR (motivo en `salida`) | No |

Un reintento por salida inválida deja **otra fila** del mismo agente (la primera con estado
`ERROR`). La duración del nodo `dominios` ya incluye a sus `dominio_*`: no sumar ambos.

## 1. Latencia p50/p95 por agente

```sql
select
  agente,
  count(*)                                                        as ejecuciones,
  round(percentile_cont(0.50) within group (order by ms)::numeric, 0) as p50_ms,
  round(percentile_cont(0.95) within group (order by ms)::numeric, 0) as p95_ms,
  round(max(ms)::numeric, 0)                                      as max_ms
from (
  select agente, extract(epoch from (fin - inicio)) * 1000 as ms
  from agentes.agent_execution_log
  where inicio >= :'desde' and inicio < :'hasta'
    and fin is not null
) t
group by agente
order by p95_ms desc;
```

Variante solo con llamadas reales al modelo (excluye cortes del prefiltro y nodos de código):
añadir `and proveedor = 'openai'` en el `where`.

## 2. Duración total por consulta (`trace_id`)

```sql
with por_traza as (
  select
    trace_id,
    min(inicio)                                             as inicio,
    max(fin)                                                as fin,
    extract(epoch from (max(fin) - min(inicio))) * 1000    as total_ms,
    count(*)                                                as filas,
    bool_or(agente = 'flujo')                               as escalo_el_flujo
  from agentes.agent_execution_log
  where inicio >= :'desde' and inicio < :'hasta'
  group by trace_id
)
select * from por_traza order by total_ms desc;

-- Resumen: p50/p95 de la consulta completa y cuántas superan el presupuesto de 120 s.
with por_traza as (
  select trace_id, extract(epoch from (max(fin) - min(inicio))) * 1000 as total_ms
  from agentes.agent_execution_log
  where inicio >= :'desde' and inicio < :'hasta'
  group by trace_id
)
select
  count(*)                                                              as consultas,
  round(percentile_cont(0.50) within group (order by total_ms)::numeric) as p50_ms,
  round(percentile_cont(0.95) within group (order by total_ms)::numeric) as p95_ms,
  count(*) filter (where total_ms >= 120000)                            as sobre_presupuesto
from por_traza;
```

Cortes por presupuesto (F8-B1): `agente = 'flujo' and salida like '%presupuesto_agotado%'`.

## 3. Tokens y costo estimado por consulta

Los precios son parámetros (USD por millón de tokens, de
[arquitectura/08-costos.md](arquitectura/08-costos.md#precios-de-referencia-por-millón-de-tokens));
actualizar la tabla `precios` cuando cambien. `tokens_entrada` **incluye** los tokens en caché y
`tokens_salida` **incluye** los de razonamiento (así los reporta la Responses API), por eso el costo
de entrada se calcula como `(entrada - cache) * precio_entrada + cache * precio_cache`.

```sql
with precios(modelo, entrada, cache, salida) as (
  values
    ('gpt-6-luna',     0.10, 0.01,  0.50),
    ('gpt-6.1-terra',  1.00, 0.05,  5.00),
    ('gpt-6.1-sol',    2.00, 0.10, 10.00)
),
costos as (
  select
    l.trace_id,
    l.agente,
    coalesce(l.tokens_entrada, 0)      as entrada,
    coalesce(l.tokens_cache, 0)        as cache,
    coalesce(l.tokens_salida, 0)       as salida,
    coalesce(l.tokens_razonamiento, 0) as razonamiento,
    (  (coalesce(l.tokens_entrada, 0) - coalesce(l.tokens_cache, 0)) * p.entrada
     +  coalesce(l.tokens_cache, 0) * p.cache
     +  coalesce(l.tokens_salida, 0) * p.salida) / 1e6 as usd,
    p.modelo is null and l.proveedor = 'openai'       as sin_precio
  from agentes.agent_execution_log l
  left join precios p on p.modelo = l.modelo
  where l.inicio >= :'desde' and l.inicio < :'hasta'
)
select
  trace_id,
  sum(entrada) as tokens_entrada,
  sum(cache)   as tokens_cache,
  sum(salida)  as tokens_salida,
  sum(razonamiento) as tokens_razonamiento,
  round(sum(usd)::numeric, 6) as usd_estimado,
  bool_or(sin_precio) as hay_modelo_sin_precio
from costos
group by trace_id
order by usd_estimado desc;
```

Las filas del proveedor `fake` traen tokens simulados (largo del texto / 4): sirven para probar
la consulta, no para estimar costo. Con la vista de abajo su costo sale nulo (no tienen precio).

### 3 bis. Con la vista `agentes.costo_ejecucion`

La vista ya aplica los precios (de [08-costos.md](arquitectura/08-costos.md)) y la RLS de la
bitácora: solo administración ve filas. Si aparece un modelo nuevo, `sin_precio` sale verdadero y
hay que actualizar la vista con una migración.

```sql
-- Costo por consulta (trace_id), de mayor a menor.
select
  trace_id,
  min(inicio)                          as inicio,
  count(*)                             as ejecuciones,
  sum(tokens_entrada)                  as tokens_entrada,
  sum(tokens_cache)                    as tokens_cache,
  sum(tokens_salida)                   as tokens_salida,
  round(sum(usd_estimado), 6)          as usd_estimado,
  bool_or(sin_precio)                  as hay_modelo_sin_precio
from agentes.costo_ejecucion
where inicio >= :'desde' and inicio < :'hasta'
  and proveedor = 'openai'
group by trace_id
order by usd_estimado desc nulls last;

-- Costo por agente: total, promedio por ejecución y por consulta, y participación.
select
  agente,
  modelo,
  count(*)                                                       as ejecuciones,
  count(distinct trace_id)                                       as consultas,
  round(sum(usd_estimado), 6)                                    as usd_total,
  round(avg(usd_estimado), 6)                                    as usd_por_ejecucion,
  round(sum(usd_estimado) / nullif(count(distinct trace_id), 0), 6) as usd_por_consulta,
  round(100.0 * sum(usd_estimado) / nullif(sum(sum(usd_estimado)) over (), 0), 1) as pct_del_total
from agentes.costo_ejecucion
where inicio >= :'desde' and inicio < :'hasta'
  and proveedor = 'openai'
group by agente, modelo
order by usd_total desc nulls last;

-- Resumen para el techo del proyecto (08-costos.md sugiere $150): costo total y promedio por consulta.
select
  count(distinct trace_id)                       as consultas,
  round(sum(usd_estimado), 4)                    as usd_total,
  round(sum(usd_estimado) / nullif(count(distinct trace_id), 0), 6) as usd_promedio_por_consulta
from agentes.costo_ejecucion
where inicio >= :'desde' and inicio < :'hasta'
  and proveedor = 'openai';
```

Contraste con el supuesto: 08-costos.md estima ~$0.024 por consulta (~$0.031 con margen) para la
configuración inicial sin contar caché. Si `usd_promedio_por_consulta` queda muy por encima, mirar
primero `tokens_razonamiento` y los reintentos (filas `ERROR` del mismo agente y traza).

## 4. Tasa de ESCALAR y RECHAZADO por agente

```sql
select
  agente,
  count(*)                                                   as ejecuciones,
  count(*) filter (where estado = 'ESCALAR')                 as escalar,
  count(*) filter (where estado = 'RECHAZADO')               as rechazado,
  count(*) filter (where estado = 'ERROR')                   as error,
  round(100.0 * count(*) filter (where estado = 'ESCALAR')   / count(*), 1) as pct_escalar,
  round(100.0 * count(*) filter (where estado = 'RECHAZADO') / count(*), 1) as pct_rechazado,
  round(100.0 * count(*) filter (where estado = 'ERROR')     / count(*), 1) as pct_error
from agentes.agent_execution_log
where inicio >= :'desde' and inicio < :'hasta'
group by agente
order by agente;

-- Por consulta: estado final (la última fila de cada traza; `flujo` si cortó con ESCALAR).
select estado_final, count(*) as consultas
from (
  select distinct on (trace_id) trace_id,
    case when agente = 'flujo' then 'ESCALAR' else estado end as estado_final
  from agentes.agent_execution_log
  where inicio >= :'desde' and inicio < :'hasta'
  order by trace_id, inicio desc, id desc
) t
group by estado_final
order by consultas desc;

-- Motivos de rechazo (prefiltro y modelo) y de corte del flujo.
select agente, estado, salida::jsonb ->> 'motivo' as motivo, count(*)
from agentes.agent_execution_log
where inicio >= :'desde' and inicio < :'hasta'
  and estado in ('RECHAZADO', 'ESCALAR')
  and salida is not null and salida ~ '^\s*\{'
group by 1, 2, 3
order by count(*) desc;
```

`salida` es texto JSON recortado a 2,000 caracteres por el ejecutor: el `::jsonb` puede fallar en
una fila recortada. Si pasa, cambiar `salida::jsonb ->> 'motivo'` por
`substring(salida from '"motivo":"([^"]*)"')`. El prefiltro deja `proveedor = 'ninguno'` y motivo
`tema_denegado:<id>`; el modelo deja `proveedor = 'openai'` y su propio motivo.

## 5. Aciertos de caché de prompts

La caché es la de prompts de OpenAI (prefijo estable del prompt de sistema), no una caché de
respuestas propia: `tokens_cache` cuenta los tokens de entrada servidos desde caché.

```sql
select
  agente,
  modelo,
  count(*)                                              as llamadas,
  count(*) filter (where tokens_cache > 0)              as llamadas_con_cache,
  round(100.0 * count(*) filter (where tokens_cache > 0) / count(*), 1) as pct_llamadas_con_cache,
  sum(tokens_cache)                                     as tokens_cache,
  sum(tokens_entrada)                                   as tokens_entrada,
  round(100.0 * sum(tokens_cache) / nullif(sum(tokens_entrada), 0), 1) as pct_tokens_en_cache
from agentes.agent_execution_log
where inicio >= :'desde' and inicio < :'hasta'
  and proveedor = 'openai'
group by agente, modelo
order by agente;
```

### Tasa de aciertos global y ahorro estimado

```sql
-- Tasa global y por modelo: qué parte de la entrada se sirvió desde caché y cuánto se ahorró.
with precios(modelo, entrada, cache) as (
  values ('gpt-6-luna', 0.10, 0.01), ('gpt-6.1-terra', 1.00, 0.05),
         ('gpt-6.1-sol', 2.00, 0.10), ('gpt-6-astra', 10.00, 1.00)
)
select
  l.modelo,
  count(*)                                                                as llamadas,
  round(100.0 * count(*) filter (where l.tokens_cache > 0) / count(*), 1) as pct_llamadas_con_cache,
  round(100.0 * sum(l.tokens_cache) / nullif(sum(l.tokens_entrada), 0), 1) as pct_tokens_en_cache,
  round(sum(l.tokens_cache * (p.entrada - p.cache)) / 1e6, 6)             as usd_ahorrados
from agentes.agent_execution_log l
join precios p on p.modelo = l.modelo
where l.inicio >= :'desde' and l.inicio < :'hasta'
  and l.proveedor = 'openai'
group by l.modelo
order by l.modelo;
```

Un `pct_tokens_en_cache` bajo en un agente con prompt largo indica que el prefijo cambia entre
llamadas (por ejemplo, datos variables antes del texto estable) o que el prompt está por debajo
del mínimo cacheable del proveedor.

## 6. Criterios de adopción de LangGraph (D-010) y qué dato responde cada uno

| Criterio de D-010 | Dato que lo responde | Consulta / fuente | Umbral sugerido para "se cumple" |
|---|---|---|---|
| La latencia medida obliga a emitir progreso por paso (SSE) y programarlo a mano resulta costoso | p50/p95 de la consulta completa y por agente | Consultas 1 y 2 | p95 de la consulta completa > 30 s, o > 10 % de consultas con `presupuesto_agotado`. Si se cumple, estimar el costo de SSE a mano (se usa el ejecutor actual) frente a LangGraph streaming |
| Se agrega un ciclo de autocorrección de SQL (validador → dominio) o aclaraciones de varios turnos con estado en el servidor | Tasa de rechazo del validador y de `ESCALAR` en `dominio_*`; motivos | Consulta 4 (filtrar `agente like 'dominio_%'`) y `herramientas` de esas filas | > 10 % de ejecuciones de dominio que escalan por SQL rechazado, lo que justificaría el ciclo. Decisión de producto, no solo de datos |
| El orquestador (transiciones + ejecutor) supera ~250 líneas o acumula casos especiales fuera de la tabla | Tamaño del código y casos especiales | `wc -l supabase/functions/chat/flujo/transiciones.ts supabase/functions/chat/flujo/ejecutor.ts` (sin comentarios: `grep -v '^\s*//'`) y revisión de casos fuera de la tabla | > 250 líneas de código o algún caso que no se pueda expresar como transición |

Datos de contexto (no son criterios, pero acompañan la decisión): costo por consulta (consulta 3),
tasa de reintentos por salida inválida (filas `ERROR` seguidas de `OK` del mismo agente en la misma
traza) y aciertos de caché (consulta 5).

Medición del tamaño en la rama `b/F6-B1-gobernanza-endurecimiento` (14 nov 2026), solo como
referencia: `transiciones.ts` 129 líneas y `ejecutor.ts` 289 (418 en total; 335 sin comentarios
ni líneas en blanco). Ojo: `ejecutor.ts` incluye también la medición y escritura de bitácora
(`medir`, `ejecutarRegistrado`) que reutiliza el nodo `dominios`; antes de concluir que se superó
el umbral, decidir si esas utilidades cuentan como "orquestador" o se separan a otro archivo.
La latencia (criterio 1) todavía no tiene datos reales: requiere una corrida con `LLM_PROVIDER=openai`.

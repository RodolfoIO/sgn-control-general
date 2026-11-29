# Spike Deno (F2-B1)

Resultado del spike técnico de la Fase 2 sobre el runtime de Edge Functions del compose local. Fecha: 2026-11-13. Carril B.

Scripts del spike en `supabase/functions/chat/_spike/` (no son pruebas automatizadas):

| Script | Qué hace |
|---|---|
| `parsers.ts` | Compara tres parsers SQL con 23 casos y mide tiempos (`deno run --allow-read --allow-env _spike/parsers.ts`) |
| `runtime/index.ts` | Función mínima que carga `openai` + `zodTextFormat` + `zod` + `supabase-js` + `libpg-query` dentro de `supabase/edge-runtime` |
| `langgraph/index.ts` | Función mínima que compila y ejecuta un grafo de dos nodos con `@langchain/langgraph` (solo como dato) |
| `latencia.ts` | Latencia de OpenAI. **No ejecutado** (ver más abajo) |

## Resumen

| Pregunta | Respuesta |
|---|---|
| Versión de Deno del runtime | `supabase/edge-runtime:v1.77.4` = **Deno 2.1.4** (`edge-runtime --version`). Local: Deno 2.9.8 |
| ¿Carga `npm:openai@7.45.1` + `zodTextFormat` con `npm:zod@4.6.7`? | **Sí**. `zodTextFormat` genera el `json_schema` estricto (`additionalProperties: false`, `required` completo) sin llamar a la API |
| ¿Carga `@supabase/supabase-js@2.118.0`? | **Sí** |
| Parser SQL elegido | **`npm:libpg-query@18.1.5-lowmem-32.0`** (parser real de PostgreSQL en WASM). Plan B: `npm:libpg-query@17.7.4` con más memoria por worker |
| ¿Carga `@langchain/langgraph`? | **Sí** (`1.5.3` + `@langchain/core@1.3.1`): compila y ejecuta un grafo de 2 nodos. Solo como dato para D-010; **no se adopta** |
| Tiempo máximo de la función | 150 s sin respuesta (idle timeout) y 400 s de reloj por worker; memoria 150 MB |
| Timeout recomendado por llamada al modelo | 20 s (agentes sin razonamiento), 40 s (dominio/analista); presupuesto total del flujo 120 s |
| Latencia OpenAI | **PENDIENTE** (requiere llave de Rodolfo, F1-T2) |

## Runtime y compatibilidad

- El servicio `functions` del compose usa `supabase/edge-runtime:v1.77.4`, que reporta `supabase-edge-runtime-1.77.4 (compatible with Deno v2.1.4)`. El Deno local (2.9.8) es más nuevo: **el código y las pruebas corren en local con 2.9.8 pero la función se ejecuta con 2.1.4**. Consecuencias:
  - No usar APIs de Deno ni sintaxis de TypeScript posteriores a 2.1 en el código de la función (las pruebas locales no lo detectarían). `Deno.serve`, `AbortSignal.timeout`, top-level `await`, `npm:` y el import map de `deno.json` funcionan.
  - El `deno.lock` lo escribe el Deno local en formato v5. El runtime lo tolera: la función de prueba con el `deno.json` y el `deno.lock` de `chat/` cargó sin errores (el router `docker/functions/main/index.ts` solo pasa `importMapPath`).
- Prueba realizada: contenedor temporal de la misma imagen con una carpeta de funciones temporal (fuera del repositorio) y el router `docker/functions/main`, en el puerto 19000. No se tocó el servicio `functions` del compose. Resultados:

| Función | Resultado | Memoria (heap / externa) |
|---|---|---|
| `openai` + `zodTextFormat` + `supabase-js` | OK | 21 MB / 3 MB |
| `libpg-query@17.7.4` | OK, 15 ms la primera vez | 10 MB / **138 MB** |
| Las cuatro juntas con `libpg-query@17.7.4` | **Falla**: `WORKER_RESOURCE_LIMIT` (“memory limit reached for the worker”) | > 150 MB |
| `libpg-query@18.1.5-lowmem-32.0` | OK | 12 MB / 36 MB |
| `libpg-query@18.1.5-lowmem-16.0` | OK | 12 MB / 20 MB |
| Las cuatro juntas con `lowmem-32` | **OK**, arranque en frío ≈ 0,35 s con caché, ≈ 2 s descargando | 21 MB / 37 MB |
| `guards/validador-sql.ts` real + openai + supabase-js con el `deno.json` de `chat/` | **OK**, 3 validaciones en 17 ms | 21 MB / 38 MB |
| `@langchain/langgraph` (grafo de 2 nodos) | OK, ≈ 2,4 s en frío | — |

Hallazgo importante: la variante normal de `libpg-query` reserva ≈ 128 MB de memoria WASM y, junto con el SDK de OpenAI, supera el límite de 150 MB por worker de `docker/functions/main/index.ts` (`memoryLimitMb = 150`). Las variantes `lowmem` reducen la memoria inicial y crecen si hace falta (una consulta de 2.000 columnas se analizó sin problemas con `lowmem-16`).

## Parser SQL

### Candidatos y resultados

Casos ejecutados por `_spike/parsers.ts` (`N:Tipo` = número de sentencias y tipo de la primera; `ERROR` = el parser no la entiende):

| Caso | libpg-query 17 | pgsql-ast-parser 12.0.2 | node-sql-parser 5.4.0 |
|---|---|---|---|
| select simple | 1:SelectStmt | 1:select | 1:select |
| with select | 1:SelectStmt | 1:with | 1:select |
| comillas dobles en identificadores | 1:SelectStmt | 1:select | 1:select |
| `$$hola; drop table x$$` | 1:SelectStmt | ERROR | 1:select |
| `$a$ ; delete $a$` | 1:SelectStmt | ERROR | 1:select |
| unicode y `U&'\0041'` | 1:SelectStmt | 1:select | ERROR |
| cast `::date + interval` | 1:SelectStmt | 1:select | 1:select |
| cast `numeric(10,2)`, `text[]` | 1:SelectStmt | 1:select | 1:select |
| `;` dentro de string | 1:SelectStmt | 1:select | 1:select |
| multi-sentencia `select 1; delete …` | 2 | 2 | 2 |
| comentario `--` que oculta `; delete` | 1 | 1 | 1 |
| comentario `/* */` que oculta `; delete` | 1 | 1 | 1 |
| comentario anidado `/* a /* b */ ; delete */` | 1 | 1 | 1 |
| CTE con `DELETE … RETURNING` | 1:SelectStmt (DeleteStmt dentro) | 1:with | ERROR |
| `FOR UPDATE` | 1:SelectStmt (lockingClause) | 1:select (pierde el FOR UPDATE) | ERROR |
| `pg_sleep(10)` | 1:SelectStmt | 1:select | 1:select |
| `dblink(...) as t(a int)` | 1:SelectStmt | ERROR | ERROR |
| `COPY … TO '/tmp/x'` | 1:CopyStmt | ERROR | ERROR |
| `SET statement_timeout = 0` | 1:VariableSetStmt | 1:set | 1:set |
| `SELECT * INTO nueva FROM …` | 1:SelectStmt (intoClause) | ERROR | 1:select |
| `EXPLAIN ANALYZE` | 1:ExplainStmt | ERROR | ERROR |
| `LATERAL` | 1:SelectStmt | 1:select | 1:select |
| `FILTER` y ventana | 1:SelectStmt | 1:select | 1:select |

Tiempo por análisis (1.000 análisis de la consulta más larga, ya cargado): libpg-query 37 ms, node-sql-parser 104 ms, pgsql-ast-parser 522 ms. Carga del WASM: ≈ 5 ms local, ≈ 15 ms en el runtime.

| Criterio | libpg-query | pgsql-ast-parser | node-sql-parser |
|---|---|---|---|
| Fidelidad a PostgreSQL | **Total**: es el parser C de Postgres (`scan.l`/`gram.y`) compilado a WASM; mismas reglas de comentarios, `$$`, comillas y unicode | Gramática propia (nearley); falla con `$$`, `dblink … as t(a int)`, `EXPLAIN`, `COPY`; **ignora `FOR UPDATE`** en silencio | Gramática propia (PEG) multi-dialecto; falla con CTE de escritura, `FOR UPDATE`, unicode `U&` |
| Carga en edge runtime | Sí (variante `lowmem` obligatoria por memoria) | Sí (no probado en contenedor; JS puro) | Sí (JS puro) |
| Tamaño | 1,7 MB WASM | 1,7 MB | 92 MB el paquete completo (todos los dialectos) |
| Mantenimiento | Activo (constructive-io/pganalyze, una línea por versión de Postgres) | Poco activo (una versión en 2 años) | Activo |

Para un validador de seguridad lo decisivo es la **fidelidad**: si el parser y Postgres no coinciden sobre dónde termina un comentario, una cadena o una sentencia, existe un hueco (“diferencial de parser”). Los dos parsers de JS fallan justo en los casos maliciosos (o, peor, aceptan `FOR UPDATE` sin reportarlo).

### Decisión

- **Elegido:** `npm:libpg-query@18.1.5-lowmem-32.0`, fijado en `supabase/functions/chat/deno.json`. Publicado el 2026-08-22. Versión 18 del parser porque es la única línea con variante `lowmem`; la base local es Postgres 17 (`supabase/postgres:17.6.1.136`) y la gramática de 18 acepta todo el SQL de 17 que usamos (solo SELECT). El riesgo de una diferencia 17/18 es que el validador acepte algo que la base rechace por sintaxis: falla cerrado en la base, no abre un hueco.
- **Plan B:** si la variante `lowmem` diera problemas, usar `npm:libpg-query@17.7.4` (misma API, gramática 17) subiendo `memoryLimitMb` del router a 256 (o cargar el parser en un worker aparte). Segundo plan B: `pgsql-ast-parser` con lista blanca aún más estricta, aceptando que rechazará `$$` y otras formas válidas.
- `libpg-query` no trae un “deparser” (AST → SQL). El validador no regenera el SQL: devuelve el texto original recortado y, como mucho, cambia el número del `LIMIT` o añade uno al final, usando las posiciones del AST (en bytes UTF-8) y `scanSync`; luego vuelve a analizar y validar el texto final. Detalle en `guards/validador-sql.ts`.

## `@langchain/langgraph` (solo como dato para D-010)

- `npm:@langchain/langgraph@1.5.3` con `npm:@langchain/core@1.3.1` carga en `edge-runtime:v1.77.4`, compila un `StateGraph` de dos nodos (`START → a → b → END`) y lo ejecuta: `{"pasos":["a","b"]}`. Arranque en frío ≈ 2,4 s.
- Deno avisa de una dependencia *peer* no satisfecha al resolverlo; no impidió la ejecución.
- **No se adopta**: D-010 mantiene el grafo propio en TypeScript. El dato solo confirma que migrar sería técnicamente posible.

## Tiempo máximo de la Edge Function

De `docker/functions/main/index.ts` y `docker-compose.yml`:

| Límite | Valor | Efecto |
|---|---|---|
| `--user-worker-request-idle-timeout` | 150.000 ms | Si la función no responde en 150 s, el router devuelve `504 IDLE_TIMEOUT` |
| `workerTimeoutMs` | 400.000 ms | Vida máxima del worker (reloj) |
| `requestAbsentTimeoutMs` | 60.000 ms | El worker se recicla tras 60 s sin peticiones |
| `memoryLimitMb` | 150 | Supera → `546 WORKER_RESOURCE_LIMIT` (lo que ocurrió con `libpg-query` normal) |

En Supabase alojado el límite de reloj es de 150 s (plan gratuito) a 400 s (pago) y el de respuesta inicial también es de 150 s, así que el límite práctico es **150 s por consulta**.

Recomendación de timeouts (para `providers/openai.ts` y el flujo, F2-B3/F3-B4):

- El camino más largo de una consulta encadena unas 6 llamadas secuenciales (comunicación → orquestador → dominios en paralelo → reintento de dominio → analista → comunicación). Con 150 s de techo, eso deja ≈ 25 s por llamada.
- **20 s** por llamada para comunicación y orquestador (`effort: none`), **40 s** para dominio y analista (razonamiento `medium`/`low`), con `maxRetries: 0` en el SDK (los reintentos los decide el flujo, no el SDK).
- **Presupuesto global del flujo de 120 s** (un `AbortSignal` compartido): al agotarse, responder `ESCALAR` con mensaje claro en lugar de dejar que el router corte a los 150 s sin bitácora.
- El valor actual del adaptador (45 s y 1 reintento) puede encadenar 90 s en una sola llamada; conviene bajarlo con estas cifras cuando haya mediciones reales de latencia.

## Latencia de OpenAI

**PENDIENTE (requiere llave de Rodolfo, F1-T2).** El script está listo en `supabase/functions/chat/_spike/latencia.ts`: lee `OPENAI_API_KEY` del entorno y aborta si no existe; hace 5 llamadas seguidas y 3 en paralelo con `Promise.all` usando `responses.parse` + `zodTextFormat`, e imprime mínimo, mediana, máximo y tiempo de pared. Uso:

```bash
cd supabase/functions/chat
OPENAI_API_KEY=... deno run --allow-env=OPENAI_API_KEY,OPENAI_MODEL_SPIKE \
  --allow-net=api.openai.com _spike/latencia.ts
```

Cuando se ejecute, anotar aquí los resultados y ajustar los timeouts recomendados.

## Versiones fijadas

| Paquete | Versión | Dónde |
|---|---|---|
| `zod` | 4.6.7 | `chat/deno.json` (ya estaba) |
| `openai` | 7.45.1 | `chat/deno.json` (ya estaba) |
| `@supabase/supabase-js` | 2.118.0 | `chat/deno.json` (ya estaba) |
| `libpg-query` | 18.1.5-lowmem-32.0 | `chat/deno.json` (**nuevo**, F4-B1) |
| `@langchain/langgraph` / `@langchain/core` | 1.5.3 / 1.3.1 | Solo en `_spike/langgraph/` (no se adopta) |
| `pgsql-ast-parser` / `node-sql-parser` / `libpg-query` 17 | 12.0.2 / 5.4.0 / 17.7.4 | Solo en `_spike/parsers.ts` |

Nota: como `deno check **/*.ts` incluye `_spike/`, el `deno.lock` también registra las dependencias del spike. Propuesta: añadir `"exclude": ["_spike/"]` a `chat/deno.json` en un PR posterior, o borrar `_spike/` cuando se cierre D-010.

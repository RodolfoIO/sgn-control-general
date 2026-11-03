# 3. Agentes y contrato

Qué hace cada agente, con qué herramientas y modelo, y el formato con que se comunican entre sí y con el frontend. Los contratos de esta página se congelan en los primeros días de trabajo paralelo (ver [09-equipo-y-ramas.md](09-equipo-y-ramas.md#contratos-que-desbloquean-el-trabajo-paralelo)); cambiarlos requiere acuerdo de los tres carriles y un PR propio.

## Agentes

| Agente | Rol | Herramientas | Datos | Límites | Modelo inicial (esfuerzo) |
|---|---|---|---|---|---|
| Comunicación | Interpreta la pregunta, detecta ambigüedad y temas fuera de alcance, da formato a la respuesta final | Memoria corta de la conversación | Historial del chat | No consulta datos. No responde temas ajenos a SGN Control | `gpt-6-luna` (`none` o `low`) |
| Orquestador | Decide qué dominios intervienen y si hace falta análisis. Propone el plan con salida estructurada (lista cerrada de dominios); el código lo valida y ejecuta el flujo | Catálogo de dominios | Descripción de cada dominio | No genera SQL. No accede a la base. No puede invocar dominios fuera del catálogo | `gpt-6-luna` (`none` o `low`) |
| Dominio ×3 (Inventario, Ingresos, Eventos) | Convierte una solicitud clara en SQL y obtiene los datos | Ejecución de SQL de solo lectura vía validador y RPC | Esquema de sus vistas únicamente | Solo sus vistas, solo `SELECT` | `gpt-6.1-sol` (`medium`) |
| Analista | Interpreta los resultados según la pregunta | Ninguna | Resultados ya obtenidos | No consulta la base. No usa cifras que no estén en los resultados | `gpt-6.1-sol` (`low`) |

La configuración final de modelos se decide con datos de la evaluación (Fase 8, decisión D-009). `gpt-6.1-terra` es la alternativa intermedia a evaluar para dominios y analista (ver [08-costos.md](08-costos.md)).

Los esquemas exactos de cada dominio se confirman con el dueño del producto en la Fase 1 (`docs/agentes/dominios.md`). Tablas de partida:

| Dominio | Tablas base de partida |
|---|---|
| Inventario | `inventario.*` (bienes, vales, mantenimientos) |
| Ingresos | `ingresos.ingresos_diarios` |
| Eventos | `eventos.*` (registros, solicitudes DAFA) |
| Catálogo compartido | `infraestructura.*` (regiones, tipos e instalaciones) |

## Contrato entre agentes

Todos los agentes devuelven el mismo sobre. Se impone con salidas estructuradas de la Responses API (`zodTextFormat`) y se vuelve a validar con Zod en la Edge Function. Si la validación falla, el paso se reintenta una vez y después se responde `ESCALAR`.

```json
{
  "estado": "OK | FALTA_INFO | SIN_DATOS | ESCALAR",
  "datos": {},
  "mensaje": "texto para el usuario o para el siguiente agente",
  "faltante": "qué información hace falta (solo si estado = FALTA_INFO)"
}
```

Nota para salidas estructuradas estrictas: el modo estricto exige que todas las propiedades estén declaradas como requeridas. `faltante` se declara como `string | null` (en Zod, `.nullable()`, no `.optional()`), y `datos` usa un esquema concreto por agente en lugar de un objeto libre.

| Agente | Forma de `datos` |
|---|---|
| Comunicación (entrada) | `{ en_alcance: boolean, motivo: string, pregunta_normalizada: string }` |
| Orquestador | `{ dominios: ("inventario" \| "ingresos" \| "eventos")[], requiere_analisis: boolean }` |
| Dominio | `{ sql: string, vistas: string[] }` (el código añade `filas` tras ejecutar) |
| Analista | `{ respuesta: string, cifras_usadas: number[] }` |
| Comunicación (salida) | `{ respuesta_formateada: string }` |

## Contrato de `/functions/v1/chat` (borrador a congelar en la Fase 2)

Petición:

```json
{
  "trace_id": "uuid generado por el frontend",
  "pregunta": "¿Cuántos bienes tiene el Estadio San Marcos?",
  "historial": [{ "rol": "usuario | asistente", "texto": "..." }]
}
```

Respuesta (HTTP 200 para todos los estados de negocio; 401/403 para autenticación o permiso):

```json
{
  "trace_id": "uuid",
  "estado": "OK | FALTA_INFO | SIN_DATOS | ESCALAR | FUERA_DE_ALCANCE",
  "respuesta": "texto para mostrar",
  "faltante": "string | null",
  "consultas": [{ "dominio": "inventario", "sql": "select ...", "filas": 12 }],
  "duracion_ms": 4200
}
```

`FUERA_DE_ALCANCE` es un estado solo de la respuesta de `/chat` (el agente de comunicación lo expresa internamente como `en_alcance = false`). La valoración del usuario se envía aparte, por `trace_id`, a una RPC `public.agentes_valorar(trace_id, util, comentario)`.

Los tipos y esquemas Zod viven en `supabase/functions/chat/contract.ts`, con una copia de tipos en `src/features/agents/` (el frontend no importa código de Deno).

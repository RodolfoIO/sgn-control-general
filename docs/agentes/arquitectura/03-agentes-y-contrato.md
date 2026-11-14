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

## Forma de los nodos y del flujo

Decisión D-010: el flujo es propio, pero se escribe como un grafo explícito. Esto lo hace fácil de probar por partes y permite migrar a LangGraph de forma mecánica si algún día se cumplen los criterios de [07-alternativas.md](07-alternativas.md#frameworks-de-orquestación-y-acceso-a-modelos). Los tipos se congelan en `F2-T1`. La tabla de transiciones y el ejecutor son el flujo del orquestador, tarea **[núcleo]** (`F3-B4`).

```typescript
// supabase/functions/chat/flujo/types.ts (firmas; la implementación es [núcleo])
export type NombreNodo =
  | "comunicacion_entrada" | "orquestador" | "dominios"
  | "analista" | "verificador" | "comunicacion_salida";

export interface EstadoFlujo {
  trace_id: string;
  pregunta: string;
  historial: { rol: "usuario" | "asistente"; texto: string }[];
  estado: "OK" | "FALTA_INFO" | "SIN_DATOS" | "ESCALAR" | "FUERA_DE_ALCANCE";
  faltante: string | null;
  plan: { dominios: Dominio[]; requiere_analisis: boolean } | null;
  resultados: ResultadoDominio[];      // sql, vistas, filas y estado por dominio
  analisis: { respuesta: string; cifras_usadas: number[] } | null;
  respuesta: string | null;
  intentos: Partial<Record<NombreNodo, number>>;
}

export interface ContextoNodo {        // único canal de efectos de un nodo
  llm: LLMProvider;
  rpc: ClienteRPC;                     // reenvía el JWT del usuario
  bitacora: Registrador;
  config: ConfigAgentes;
}

export type Nodo = (estado: Readonly<EstadoFlujo>, ctx: ContextoNodo) => Promise<Partial<EstadoFlujo>>;
export type Transicion = (estado: Readonly<EstadoFlujo>) => NombreNodo | "fin";
```

Reglas:

- **Nodos puros:** un nodo no lee variables globales ni de entorno y no llama a la red fuera de `ctx`. Se prueba aislado con un `ContextoNodo` falso.
- **Ejecutor genérico** (`flujo/ejecutor.ts`):
  - Arranca en `comunicacion_entrada` y aplica la tabla hasta llegar a `fin`.
  - Fusiona el estado parcial de cada nodo.
  - Registra una fila de bitácora por nodo.
  - Aplica el reintento uniforme: salida inválida → un reintento → `ESCALAR`.
  - Corta con `ESCALAR` si se pasa de un máximo de pasos (por ejemplo, 10).
- **Tabla de transiciones** (`flujo/transiciones.ts`), propuesta a confirmar en `F3-B4`:

| Desde | Condición | Hacia |
|---|---|---|
| `comunicacion_entrada` | `en_alcance = false` o estado distinto de `OK` | `fin` (`FUERA_DE_ALCANCE` o `FALTA_INFO`) |
| `comunicacion_entrada` | `OK` | `orquestador` |
| `orquestador` | Plan vacío o con dominios fuera del catálogo | `fin` (`FALTA_INFO` o `ESCALAR`) |
| `orquestador` | Plan válido | `dominios` |
| `dominios` | Resultado combinado distinto de `OK` | `fin` (`SIN_DATOS`, `FALTA_INFO` o `ESCALAR`) |
| `dominios` | `OK` y `requiere_analisis` | `analista` |
| `dominios` | `OK` sin análisis | `comunicacion_salida` |
| `analista` | `OK` | `verificador` |
| `verificador` | Todas las cifras están en los datos | `comunicacion_salida` |
| `verificador` | Cifra no encontrada e `intentos.analista < 2` | `analista` (único ciclo del grafo) |
| `verificador` | Cifra no encontrada tras regenerar | `fin` (`ESCALAR`) |
| `comunicacion_salida` | — | `fin` |

- **Dominios en paralelo:** el nodo `dominios` llama a cada agente de dominio del plan con `Promise.all`. Cada agente pasa por su propio validador y su propia llamada a la RPC. Regla de combinación (se congela en `F2-T1`):
  1. Si algún dominio devuelve `ESCALAR`, el resultado es `ESCALAR`.
  2. Si no, y alguno devuelve `FALTA_INFO`, el resultado es `FALTA_INFO`.
  3. Si todos devuelven `SIN_DATOS`, el resultado es `SIN_DATOS`.
  4. Si al menos uno devuelve `OK`, se sigue con los que tienen datos, y la respuesta indica qué dominios no tuvieron datos.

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

# Sistema multiagente para consultas en lenguaje natural en SGN Control

Documento de arquitectura, evaluación de alternativas, costos y plan de implementación.

- Fecha de elaboración: 21 de octubre de 2026
- Actualización: 26 de octubre de 2026 (arquitectura concreta sobre Supabase, herramientas y plan en paralelo para 3 personas: secciones 2.9, 2.10 y 6.4)
- Actualización: 28 de octubre de 2026 (revisión contra el programa del curso: proveedor cambiado a la API de Claude, orquestador como agente de IA, gobernanza sin Guardrails, política de datos, construcción propia y declaración de uso de IA, plan de adopción, Fase 0 con Docker Compose y datos sintéticos, rama de integración)
- Estado: propuesta (pendiente: línea base y definición de dominios, a cargo del dueño del producto)
- Los precios y estimaciones de este documento deben reverificarse antes de decidir (ver sección 5.6).

---

## 1. Contexto y objetivo

SGN Control es una aplicación interna con múltiples módulos, autenticación y autorización. Algunas consultas de datos requieren hoy acceso directo a la base de datos, lo que detiene reuniones y genera varias iteraciones.

**Tarea a automatizar:** consulta de información estructurada en SGN Control con lenguaje natural.

**Métrica de éxito:** que la organización adopte la herramienta y que cada consulta reduzca el tiempo y la cantidad de clicks necesarios para obtener el dato, frente a la línea base.

### 1.1 Línea base (pendiente de medir)

| Consulta común | Método actual | Clicks | Tiempo | Pasos / personas involucradas |
|---|---|---|---|---|
| (por completar) | | | | |

Se recomienda medir entre 5 y 8 consultas reales y frecuentes. La misma tabla se usará para medir el sistema final. Se sugiere añadir una métrica de calidad: porcentaje de respuestas correctas sobre un conjunto de preguntas de prueba.

### 1.2 Requisitos del curso y cómo se cubren

| Requisito del programa | Cómo se cubre |
|---|---|
| 1. Multiagente: mínimo 3 agentes con roles diferenciados | Seis agentes de IA: comunicación, orquestador, analista y tres agentes de dominio (Inventario, Ingresos, Eventos), sin solapamiento de funciones (sección 2.2) |
| 2. Gobernanza mínima | Prompt de sistema con alcance explícito por agente, lista cerrada de herramientas, salidas estructuradas validadas por código, filtro de temas fuera de alcance (sección 2.4) |
| 3. Sin alucinaciones ante falta de información | Estados estructurados (`FALTA_INFO`, `SIN_DATOS`, `ESCALAR`) impuestos por código, verificación de cifras, conjunto de preguntas sin respuesta posible |
| 4. Bitácora de ejecución | Tabla `agent_execution_log` con entrada, salida, herramientas, hora y consumo de cada ejecución de cada agente (sección 2.6) |
| 5. Interfaz en aplicación web o conocida | Chat dentro de SGN Control (sección 2.7) |
| 6. Construcción propia y declaración del uso de IA | Registro de uso de IA, revisión cruzada con explicación, rotación para que cada integrante construya un agente de dominio y componentes núcleo escritos por el equipo (sección 2.12) |
| Datos confidenciales: no subirlos a herramientas públicas | Desarrollo y evaluación con datos sintéticos en un entorno local (Fase 0); datos reales solo en un piloto con autorización escrita de la organización (sección 2.11) |

### 1.3 Entregables del curso y dónde se cubren

| Entregable | Contenido exigido | Sección o artefacto de este plan |
|---|---|---|
| Propuesta de proyecto | Tarea, línea base, métrica de éxito, diagrama de bloques con agentes, roles, herramientas, datos e interfaz | 1, 1.1, 2.1, 2.2, 2.9 |
| Documento final | Arquitectura final | 2.9 actualizado con lo construido |
| | Evidencia de los requerimientos | Tabla 1.2 con capturas, pruebas y enlaces a código |
| | Extracto de la bitácora | Consultas a `agent_execution_log` de corridas de evaluación (Fase 8) |
| | Medición del impacto antes y después | Tabla 1.1 repetida con el sistema y `docs/agentes/evaluacion.md` |
| | Riesgos | 6.6 |
| | Plan de adopción | 7 |
| Pitch | 10 minutos con demo en vivo y preguntas del panel | Fase 9: guion, demo sobre el entorno de la Fase 0 y video de respaldo |

---

## 2. Arquitectura seleccionada (Opción A)

**Backend propio que orquesta los agentes y llama a los modelos Claude mediante la Messages API de Anthropic (API de Claude).** El flujo entre agentes lo controla el código; los modelos solo deciden dentro del rol de cada agente.

### 2.1 Diagrama

```mermaid
flowchart TD
  U[Usuario en el chat de SGN Control] --> API[API /chat]
  subgraph BE[Backend propio]
    API --> COM[Agente de comunicación]
    COM --> ORQ[Agente orquestador]
    ORQ <--> ANA[Agente analista]
    ORQ --> D1[Agente dominio Inventario]
    ORQ --> D2[Agente dominio Ingresos]
    ORQ --> D3[Agente dominio Eventos]
    D1 --> VAL[Validador de SQL]
    D2 --> VAL
    D3 --> VAL
  end
  VAL --> DB[(Base de datos SGN Control, solo lectura)]
  BE <--> CL[API de Claude<br/>Haiku 5.5 / Sonnet 5.5]
  BE --> LOG[(Bitácora de ejecución)]
```

### 2.2 Agentes

| Agente | Rol | Herramientas | Datos | Límites |
|---|---|---|---|---|
| Comunicación | Interpreta la pregunta, detecta ambigüedad y temas fuera de alcance, da formato a la respuesta final | Memoria de la conversación | Historial del chat | No consulta datos. No responde temas ajenos a SGN Control |
| Orquestador | Decide qué dominios intervienen y si hace falta análisis. El modelo propone el plan con una salida estructurada (lista cerrada de dominios); el código valida el plan y ejecuta el flujo | Catálogo de dominios | Descripción de cada dominio | No genera SQL. No accede a la base. No puede invocar dominios fuera del catálogo |
| Dominio (×3: Inventario, Ingresos, Eventos) | Convierte una solicitud clara en SQL y obtiene los datos | Ejecución de SQL de solo lectura (vía validador) | Esquema de sus vistas únicamente | Solo sus vistas, solo `SELECT` |
| Analista | Interpreta los resultados según la pregunta | Ninguna | Resultados ya obtenidos | No consulta la base. No usa cifras que no estén en los resultados |

Los esquemas exactos de cada dominio se confirmarán con el dueño del producto (Fase 1). Las tablas de partida son `inventario.*` (bienes, vales, mantenimientos), `ingresos.ingresos_diarios` y `eventos.*` (registros, solicitudes DAFA), junto con el catálogo de `infraestructura.*`.

### 2.3 Contrato entre agentes

Todos los agentes devuelven el mismo formato, lo que simplifica la bitácora y los controles. El formato se impone con salidas estructuradas de la API y se valida con Zod en el backend.

```json
{
  "estado": "OK | FALTA_INFO | SIN_DATOS | ESCALAR",
  "datos": {},
  "mensaje": "texto para el usuario o para el siguiente agente",
  "faltante": "qué información hace falta (solo si estado = FALTA_INFO)"
}
```

### 2.4 Gobernanza y anti-alucinación

1. Cada agente tiene un prompt de sistema con su alcance explícito y la instrucción de rechazar lo que esté fuera de él.
2. Cada agente recibe solo las herramientas que necesita. Únicamente los agentes de dominio llegan a la base, y siempre a través del validador.
3. Si la consulta devuelve cero filas, o el esquema no contiene lo solicitado, el sistema no redacta cifras: responde que no hay datos, pide la información faltante o escala a una persona.
4. El analista solo usa cifras presentes en los resultados. El backend lo verifica extrayendo los números de la respuesta y comprobando que existan en los datos.
5. Consistencia sin parámetros de muestreo: los modelos actuales rechazan `temperature` y `top_p` con valores no predeterminados. La estabilidad se obtiene con `effort` bajo, salidas estructuradas, ejemplos en el prompt y validación por código.
6. Filtros propios en lugar de Bedrock Guardrails: el agente de comunicación clasifica cada pregunta con una salida estructurada (`en_alcance`, `motivo`) contra una lista de temas denegados versionada en el repositorio; los resultados de SQL se pasan al analista como datos delimitados y nunca como instrucciones; la respuesta final pasa por el verificador de cifras. Si en el futuro se usa Bedrock como proveedor (sección 3), Guardrails puede añadirse como capa adicional desde el adaptador.
7. Un conjunto de 30 a 50 preguntas de prueba incluye casos sin respuesta posible y preguntas fuera de alcance, para medir que el sistema diga "no sé" o rechace cuando corresponde.

### 2.5 Seguridad del SQL

- Usuario de base de datos de solo lectura, o vistas dedicadas.
- Lista de vistas permitidas por dominio.
- Validador que acepte únicamente `SELECT` (analizando la consulta con un parser de PostgreSQL, ver 2.10).
- Límite de filas y timeout por consulta.
- Filtro según los permisos del usuario que pregunta (reutilizando la autorización existente de SGN Control).

### 2.6 Bitácora de ejecución

Una fila por ejecución de cada agente. Adaptar tipos y sintaxis al motor de base de datos del proyecto.

```sql
CREATE TABLE agent_execution_log (
  id                BIGINT PRIMARY KEY,
  trace_id          VARCHAR(64) NOT NULL,   -- agrupa todos los agentes de una consulta
  usuario_id        VARCHAR(64) NOT NULL,
  agente            VARCHAR(40) NOT NULL,
  modelo            VARCHAR(80),
  inicio            TIMESTAMP NOT NULL,
  fin               TIMESTAMP,
  entrada           TEXT,                   -- enmascarar datos sensibles antes de guardar
  salida            TEXT,
  estado            VARCHAR(20),
  herramientas      TEXT,                   -- JSON: nombre, parámetros, SQL ejecutado
  tokens_in         INT,
  tokens_out        INT,
  tokens_cache      INT,                    -- tokens leídos de prompt caching
  error             TEXT
);
```

Los tokens registrados (`usage` de cada respuesta de la API) permiten calcular el costo real por consulta. La valoración del usuario (útil / no útil) se guarda aparte por `trace_id` para el plan de adopción (sección 7).

### 2.7 Interfaz

Chat embebido en SGN Control. Razones:

- La autenticación y la autorización ya están resueltas.
- Las consultas son auditables por usuario y los datos solo los ve quien tiene permiso.
- Facilita la adopción, que es la métrica de éxito.
- WhatsApp o Telegram requieren vincular números con cuentas, aprobar plantillas y asumir costos adicionales, sin aportar al objetivo.

Nota: el esquema de las vistas y los resultados de las consultas sí se envían al proveedor del modelo para que los agentes puedan trabajar. Por eso aplica la política de datos de la sección 2.11.

La interfaz debe mostrar la consulta ejecutada (para que el usuario confíe en el dato) y distinguir visualmente los estados: respuesta, falta información, sin datos y escalado a una persona.

### 2.8 Diseño para poder cambiar de opción

El código de agentes debe depender de una interfaz propia (por ejemplo, `LLMProvider` / `AgentRunner`) y no del SDK de un proveedor directamente. Si los costos o los requisitos obligan a cambiar de opción (sección 4), solo se reemplaza el adaptador. Se implementan dos adaptadores desde el inicio: Anthropic (API de Claude) y un proveedor falso para pruebas y para trabajar sin conexión.

Ejemplo de adaptador (TypeScript en Deno, SDK oficial `@anthropic-ai/sdk`):

```typescript
import Anthropic from "npm:@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

const response = await client.messages.create({
  model: "claude-haiku-5-5",
  max_tokens: 1024, // salidas cortas por diseño; ajustar por agente
  system: [
    // prompt y catálogo estables primero, para aprovechar prompt caching
    { type: "text", text: PROMPT_COMUNICACION, cache_control: { type: "ephemeral" } },
  ],
  output_config: { effort: "low" },
  messages: [{ role: "user", content: pregunta }],
});

// response.usage.input_tokens, output_tokens y cache_read_input_tokens van a la bitácora
```

Para el contrato JSON se usa `client.messages.parse` con `zodOutputFormat` (salidas estructuradas), reutilizando los esquemas Zod del proyecto.

### 2.9 Arquitectura recomendada para SGN Control (sobre Supabase)

Tras revisar el repositorio, SGN Control es una SPA React 19 + Vite desplegada en Netlify, con Supabase (Postgres 17, Auth, PostgREST, RLS, RPC y Edge Functions en Deno). **No existe un backend propio**, por lo que la Opción A se concreta así: el orquestador vive en una **Edge Function de Supabase** (`chat`, con `verify_jwt = true`) y las consultas se ejecutan **con el JWT del usuario**, de modo que las políticas RLS existentes se aplican al SQL generado por el modelo.

```mermaid
flowchart TD
  subgraph FE[Navegador: SGN Control, React en Netlify]
    CHAT[Componente Chat<br/>ruta /home/asistente<br/>PermissionRoute]
  end

  CHAT -- "POST /functions/v1/chat<br/>Authorization: JWT del usuario" --> EF

  subgraph SB[Supabase]
    subgraph EF[Edge Function chat - Deno / TypeScript]
      direction TB
      COM[Agente comunicación]
      ORQ[Agente orquestador<br/>plan validado por código]
      DOM[Agentes de dominio x3<br/>Inventario / Ingresos / Eventos]
      ANA[Agente analista]
      VER[Verificador de cifras]
      VAL[Validador SQL<br/>solo SELECT + vistas permitidas]
      LLM[LLMProvider<br/>adaptador Anthropic / falso]
      COM --> ORQ --> DOM --> VAL
      DOM --> ANA --> VER --> COM
      COM -.-> LLM
      ORQ -.-> LLM
      DOM -.-> LLM
      ANA -.-> LLM
    end

    subgraph PG[Postgres]
      RPC["public.agentes_ejecutar_consulta()<br/>SECURITY INVOKER, READ ONLY,<br/>statement_timeout, límite de filas"]
      VIEWS["Vistas agentes.* por dominio<br/>security_invoker = true"]
      BASE[("Tablas base con RLS<br/>inventario, ingresos, eventos...")]
      LOG[("agentes.agent_execution_log<br/>solo administración")]
      RRHH[("rrhh.* y datos personales<br/>FUERA del alcance del agente")]
      RPC --> VIEWS --> BASE
    end

    VAL -- "SQL validado + JWT del usuario" --> RPC
    EF -- "bitácora vía función SECURITY DEFINER" --> LOG
    SEC[("Supabase secrets<br/>ANTHROPIC_API_KEY")] -.-> EF
  end

  LLM -- "Messages API<br/>(SDK @anthropic-ai/sdk)" --> CL[API de Claude<br/>Haiku 5.5 / Sonnet 5.5]
  EF -- "estado ESCALAR" --> NOT[Notificación a una persona<br/>correo o ticket]
  LIM[Límites de gasto y alertas<br/>consola de Claude] -.-> CL
```

**Flujo de una consulta:**

1. El usuario escribe en el chat. El frontend envía la pregunta y el `trace_id` a `chat` con su JWT.
2. Comunicación interpreta la pregunta (ambigüedad → `FALTA_INFO`, tema ajeno → rechazo). El orquestador propone dominio(s) y si hace falta análisis; el código valida el plan contra el catálogo.
3. El agente de dominio genera SQL contra el catálogo de **vistas `agentes.*`** de su dominio. El validador lo revisa y el SQL se ejecuta mediante la RPC con el JWT del usuario: Postgres aplica RLS y alcance por instalación sin código adicional.
4. Con cero filas se responde `SIN_DATOS`. Con filas, el analista redacta y el verificador comprueba cada cifra contra los datos.
5. Comunicación da formato, el chat muestra respuesta, SQL ejecutado y estado. Cada paso queda en `agent_execution_log`.

**Decisiones de diseño y por qué:**

| Decisión | Motivo |
|---|---|
| Edge Function en lugar de un servidor nuevo | El proyecto ya usa Supabase y Edge Functions (`enviar-vale-inventario`). Sin infraestructura extra ni costo de cómputo adicional |
| API de Claude en lugar de Amazon Bedrock | Menor costo con los modelos vigentes, sin cuenta de AWS, IAM ni firma SigV4, y SDK oficial en TypeScript. Bedrock queda como adaptador alternativo (sección 3) |
| Orquestador con modelo y validación por código | Cuenta como agente de IA con rol propio, pero el flujo sigue siendo determinista: el modelo solo elige dentro de una lista cerrada |
| SQL ejecutado con el JWT del usuario | Reutiliza autorización y RLS existentes (alcance territorial, permisos por página). El agente nunca tiene más acceso que quien pregunta |
| Vistas `agentes.*` en lugar de tablas | Se exponen solo columnas útiles y no sensibles; el esquema que ve el modelo es pequeño y estable (cabe en el prompt con caching) |
| RRHH fuera de la primera versión | Contiene datos personales (hijos, contactos de emergencia, incidencias). Se evaluará después con vistas enmascaradas |
| RPC con `READ ONLY`, `statement_timeout` y `LIMIT` | Defensa en profundidad: aunque el validador falle, la base impide escribir |
| Bitácora escrita por función `SECURITY DEFINER` | El cliente no puede leer ni alterar la bitácora; solo administración la consulta |
| Esquema `agentes` no expuesto en la API REST | Solo se accede mediante la RPC `public.agentes_*`, igual que el patrón `public.inventario_*` actual |
| Fuentes de Google Sheets (presupuesto, mejoras) fuera del alcance | Los agentes solo ven lo que está en Postgres. Migrarlas a la base sería un trabajo aparte |
| Desarrollo sobre un entorno local con datos sintéticos | Cumple la regla de datos del curso y evita tocar el proyecto de Supabase en uso (Fase 0) |

**Puntos a verificar antes de construir:**

- Límites vigentes de tiempo de ejecución y memoria de las Edge Functions. Una consulta encadena de 5 a 6 llamadas al modelo; si el tiempo no alcanza, devolver progreso por *streaming* (SSE) o dividir en pasos.
- Que `@anthropic-ai/sdk` funcione en el runtime Deno de Supabase mediante el especificador `npm:`. Plan B: llamar a la API por HTTP con `fetch` desde el adaptador.
- Que un parser de SQL para PostgreSQL funcione en Deno (ver 2.10).

### 2.10 Herramientas externas y componentes por crear

**Servicios y librerías externas:**

| Herramienta | Para qué | Notas |
|---|---|---|
| Cuenta de la API de Claude (consola de Anthropic) | Modelos Haiku 5.5 y Sonnet 5.5 | Una sola organización para el equipo, con un *workspace* para el proyecto |
| Llave de API por entorno | Autenticar la Edge Function | Una llave para local y otra para el piloto. Van en `.env.docker` (local) o en *secrets* de Supabase, nunca en el repositorio ni en `VITE_*` |
| Límites de gasto y alertas de la consola | Techo de costo del proyecto | Configurar el primer día (ver 5.6) |
| `@anthropic-ai/sdk` | Cliente de la Messages API | Verificar compatibilidad con Deno (`npm:`) |
| Parser SQL de PostgreSQL (`libpg-query` WASM o `pgsql-ast-parser`) | Validador de SQL (solo `SELECT`, una sentencia, vistas permitidas) | Equivalente a `sqlglot` en TypeScript. Probar en Deno antes de elegir |
| Docker y Docker Compose | Entorno local completo (Fase 0) | Base: el `docker-compose` oficial de Supabase *self-hosting*, recortado a los servicios que usa SGN Control |
| `@faker-js/faker` | Generador de datos sintéticos reproducibles | Semilla fija y locale en español |
| Supabase CLI | Migraciones, `functions serve`, *secrets*, `db advisors` | Ya se usa en el proyecto |
| pgTAP (vía `supabase test db`) | Pruebas de RLS, permisos de la RPC y del rol del agente | No hay pruebas hoy |
| Vitest + Deno test | Pruebas de agentes con proveedor falso, enrutamiento y verificador de cifras; pruebas del componente de chat | El repositorio no tiene script de pruebas; agregarlo |
| GitHub Actions | CI con `lint`, `build`, pruebas y `supabase db advisors` | Evita regresiones al trabajar 3 personas en paralelo |
| `pg_cron` (opcional) | Retención y depuración de la bitácora | Para limitar datos sensibles almacenados |

**Componentes que el equipo debe crear:**

| Componente | Ubicación sugerida | Responsable (ver 6.4) |
|---|---|---|
| `docker-compose.yml`, configuración del *gateway* y `.env.docker.example` | raíz y `docker/` | A y B |
| Generador de datos sintéticos y usuarios de prueba | `supabase/seed/` (genera `supabase/seed.sql`) | A y C |
| Esquema `agentes`, rol `agente_lectura` y sus *grants* | `supabase/migrations/` | A |
| Vistas `agentes.*` por dominio (Inventario, Ingresos, Eventos) | `supabase/migrations/` | A |
| RPC `public.agentes_ejecutar_consulta(dominio, sql)` | `supabase/migrations/` | A |
| Tabla `agent_execution_log`, valoración del usuario y función de registro | `supabase/migrations/` | A |
| Pruebas pgTAP de seguridad | `supabase/tests/` | A |
| Permiso de página `asistente` en `paginas` y `acceso_paginas` | `supabase/migrations/` | A |
| Edge Function `chat` y módulos `agents/` | `supabase/functions/chat/` | B |
| Interfaz `LLMProvider`, adaptador Anthropic y proveedor falso | `supabase/functions/chat/providers/` | B |
| Contrato JSON (tipos y esquemas Zod compartidos) | `supabase/functions/chat/contract.ts` (copia de tipos en `src/features/agents/`) | B y C |
| Validador de SQL, verificador de cifras y filtro de alcance | `supabase/functions/chat/guards/` | B |
| Catálogos de esquema y ejemplos por dominio (para el prompt) | `supabase/functions/chat/domains/` | Un dominio por persona (ver 2.12) |
| Notificación del estado `ESCALAR` (correo o ticket) | Reutilizar patrón de `enviar-vale-inventario` o el módulo de tickets | B |
| Componente de chat, hook TanStack Query y ruta | `src/features/agents/`, `src/queries/agents/`, `src/portal/pages/assistant/` | C |
| Línea base, `docs/agentes/dominios.md`, `evaluacion/preguntas.json` | `docs/agentes/`, `evaluacion/` | C (con dueño del producto) |
| Script de evaluación (aciertos, rechazos, tiempo, costo) | `evaluacion/run.ts` | C |
| Registro de uso de IA | `docs/agentes/uso-ia.md` | todos |
| `AGENTS.md` ampliado con reglas de agentes y comandos | raíz | todos |

### 2.11 Política de datos y proveedores externos

El programa del curso prohíbe subir información confidencial de la organización a herramientas públicas, salvo datos sintéticos, anonimizados o autorización explícita. En este sistema el proveedor del modelo recibe el esquema de las vistas y los resultados de las consultas, por lo que se aplican estas reglas:

| Entorno | Datos | Condición |
|---|---|---|
| Local (Fase 0) y CI | Sintéticos, generados por `supabase/seed/` | Siempre. Es el entorno de desarrollo, pruebas, evaluación y demo |
| Piloto con usuarios reales | Reales, limitados a las vistas `agentes.*` | Solo con autorización escrita del dueño del producto u organización, que indique alcance, proveedor del modelo y retención de la bitácora |
| Asistentes de programación (por ejemplo, Claude Code) | Código del repositorio y datos sintéticos | Nunca conectar el asistente a la base de producción ni pegar datos reales en sus conversaciones |

Reglas complementarias:

- Ninguna llave del proyecto de producción entra en `.env.docker` ni en la máquina de desarrollo de quien no la necesite.
- RRHH y datos personales quedan fuera de las vistas `agentes.*` (probado con pgTAP).
- La bitácora enmascara datos sensibles y tiene retención limitada.
- Revisar los términos vigentes de uso de datos y retención de la API de Claude antes del piloto y anexarlos a la autorización.

### 2.12 Construcción propia y declaración del uso de IA

El programa exige que el proyecto no se resuelva completamente con IA, que su uso se declare y que cada integrante pueda explicar cualquier componente. Mecanismos:

1. **Registro de uso de IA** (`docs/agentes/uso-ia.md`): por componente, qué se generó o asistió con IA (herramienta y fecha), qué se modificó y quién lo revisó. Los commits asistidos llevan el *trailer* `Co-Authored-By` correspondiente. El registro se anexa al documento final.
2. **Componentes núcleo escritos por el equipo**: el validador de SQL, el verificador de cifras, el flujo del orquestador y los prompts de sistema se diseñan y escriben por el equipo. La IA puede sugerir pruebas o revisar, no entregar la implementación.
3. **Un agente de dominio por persona**: cada integrante construye uno de los tres agentes de dominio (Inventario, Ingresos, Eventos) con la misma plantilla. Así todos conocen el camino completo: prompt, vistas, validador, RPC y bitácora.
4. **Revisión cruzada con explicación**: cada PR describe qué hace y por qué; el revisor es de otro carril y debe poder explicarlo sin el autor.
5. **Sesión "explica mi carril"** en cada hito de integración (6.4): cada persona explica su parte y otra la repite con sus palabras.
6. **Ensayo del pitch con preguntas cruzadas**: cada integrante responde preguntas sobre componentes que no construyó.

### 2.13 Estrategia de ramas

Todo el trabajo del sistema de agentes vive fuera de `main`. `main` pertenece al dueño del producto, que decide si integra el sistema a SGN Control y hace el *merge*.

```mermaid
gitGraph
  commit id: "main"
  branch integracion/agentes-ia
  checkout integracion/agentes-ia
  commit id: "Fase 0: Docker + seed"
  branch a/vistas-rpc
  commit id: "vistas y RPC"
  checkout integracion/agentes-ia
  merge a/vistas-rpc
  branch b/chat-edge
  commit id: "Edge Function chat"
  checkout integracion/agentes-ia
  merge b/chat-edge
  checkout main
  commit id: "cambios del producto"
  checkout integracion/agentes-ia
  merge main id: "sincronizar main"
  checkout main
  merge integracion/agentes-ia id: "merge del dueño del producto"
```

| Regla | Detalle |
|---|---|
| Rama de integración | `integracion/agentes-ia`, creada desde `main`. Es la rama base de todo el proyecto y la que se demuestra en el pitch |
| Ramas de trabajo | Por carril y tarea, desde la rama de integración: `a/<tarea>`, `b/<tarea>`, `c/<tarea>` |
| Pull requests | Siempre hacia `integracion/agentes-ia`, nunca hacia `main`. Revisión cruzada obligatoria (2.12) |
| Sincronización con `main` | Al inicio de cada hito se trae `main` a la rama de integración (`merge`), para que el resultado final sea integrable sin conflictos |
| Migraciones | Con marca de tiempo posterior a la última migración de `main`; si `main` agrega migraciones nuevas, renombrar las propias antes de sincronizar |
| Entrega al dueño del producto | Un PR final de `integracion/agentes-ia` hacia `main` con descripción, configuración requerida (`ANTHROPIC_API_KEY`, permiso `asistente`), migraciones incluidas y evidencia de pruebas. El dueño del producto decide y hace el *merge* |
| Protección | Configurar en GitHub que `main` solo acepte *merge* del dueño del producto, y que la rama de integración exija PR con al menos una revisión |

---

## 3. Arquitecturas evaluadas

### Opción A: API de Claude (Messages API) + código propio (seleccionada)

- Ventajas: control total, orquestación determinista (fácil de explicar y auditar), menor costo con los modelos vigentes, configuración simple (una llave de API y el SDK oficial en TypeScript), sin dependencia de AWS.
- Desventajas: hay que programar el bucle de herramientas, la bitácora y los filtros de gobernanza (no hay Guardrails gestionados).

### Opción A': Amazon Bedrock (Converse API) + código propio

La misma arquitectura con otro adaptador de `LLMProvider`. Era la opción seleccionada en la versión anterior de este documento.

- Ventajas: Bedrock Guardrails gestionado, facturación dentro de AWS si la organización ya lo usa.
- Desventajas: cuenta de AWS, IAM y firma SigV4; riesgo de compatibilidad del AWS SDK con Deno; los precios de Claude en Bedrock se publican por separado y deben compararse antes de decidir; la disponibilidad de los modelos más recientes y de algunas funciones puede diferir de la API de Claude.

### Opción B: Claude Agent SDK

Librería (Python/TypeScript) basada en la misma tecnología que Claude Code. Ofrece subagentes, herramientas mediante MCP, listas de herramientas permitidas y hooks.

- Ventajas: prototipo más rápido, subagentes y hooks ya resueltos (los hooks sirven para la bitácora).
- Desventajas: el enrutamiento lo decide el modelo, no el código, lo que complica demostrar que un agente nunca hace algo concreto y explicar cada componente (requisito 6). Diseñado con foco en tareas de programación y con herramientas integradas que habría que deshabilitar. Debe autenticarse con llave de API, no con un inicio de sesión personal.
- Nota: el Claude CLI (Claude Code) interactivo no es adecuado como motor de un chat multiusuario. Esta opción se refiere al SDK.

### Opción C: Amazon Bedrock AgentCore

Plataforma gestionada para agentes: Runtime, Identity, Gateway, Memory, Policy y Observability, cada una con su propia facturación.

- Ventajas: infraestructura, identidad, políticas y observabilidad gestionadas. Ruta natural de escalamiento a producción en AWS.
- Desventajas: más piezas que configurar y explicar, más superficie de costo, y no es necesaria para el alcance del proyecto. Aviso: Bedrock Agents "clásico" está en mantenimiento para clientes nuevos desde julio de 2026, y AWS indica que los desarrollos nuevos usen AgentCore.

### Comparativa

| Criterio | A: API de Claude + código propio | A': Bedrock + código propio | B: Agent SDK | C: AgentCore |
|---|---|---|---|---|
| Control del flujo | Total (determinista) | Total (determinista) | Parcial (decide el modelo) | Total si la orquestación es propia |
| Esfuerzo inicial | Bajo a medio | Medio | Bajo a medio | Medio a alto |
| Facilidad para auditar y explicar | Alta | Alta | Media | Media |
| Costo | Más bajo | Según precios de Bedrock | Algo mayor (más tokens) | Similar a A' más servicios gestionados |
| Gobernanza gestionada | No (filtros propios) | Guardrails | Hooks | Policy |
| Escalabilidad a producción | Requiere trabajo propio | Requiere trabajo propio | Requiere trabajo propio | Alta |
| Recomendado para este proyecto | Sí | Si la organización exige AWS | Si se prioriza velocidad | Solo si se lleva a producción real en AWS |

---

## 4. Criterios para cambiar de opción

Revisar al cumplirse cada hito con los datos reales de la bitácora.

| Situación observada | Acción sugerida |
|---|---|
| Costo real por consulta superior a ~$0.04 | Pasar el analista a Haiku, reducir filas enviadas al analista, revisar prompt caching, bajar `effort` y `max_tokens` |
| Calidad del SQL insuficiente con Haiku | Mantener Sonnet solo en los agentes de dominio |
| Calidad del SQL insuficiente con Sonnet | Probar Sonnet con `effort` más alto en el dominio afectado antes de cambiar de modelo |
| El equipo no llega a tiempo con el bucle propio | Evaluar Opción B para acelerar, manteniendo el contrato JSON y la bitácora |
| La organización exige que los datos se queden en AWS | Cambiar al adaptador de la Opción A' |
| El sistema pasará a producción con muchos usuarios | Evaluar Opción C (Runtime, Identity, Policy, Observability) o un servicio propio |
| Costo total proyectado supera el presupuesto del equipo | Reducir alcance de pruebas, usar batch para evaluaciones, limitar consultas por usuario |

---

## 5. Costos

### 5.1 Supuestos

- Equipo de 3 personas, duración del curso.
- Volumen estimado: ~4,000 consultas en total (~1,000 de evaluación con 50 preguntas de prueba y ~20 corridas, ~2,700 de pruebas manuales, ~300 a 500 de demo y piloto).
- Tokens por consulta (estimados, deben medirse en el prototipo):

| Paso | Modelo | Entrada / salida (tokens) |
|---|---|---|
| Comunicación (entrada) | Haiku 5.5 | 1,500 / 300 |
| Orquestador | Haiku 5.5 | 2,500 / 300 |
| Dominio (SQL) | Sonnet 5.5 | 4,000 / 400 |
| Analista | Sonnet 5.5 | 3,000 / 500 |
| Comunicación (respuesta) | Haiku 5.5 | 1,000 / 300 |

Las salidas no incluyen tokens de razonamiento (*thinking*), que se cobran como salida. Para contenerlos: Haiku 5.5 con `effort: "low"` o razonamiento desactivado en comunicación y orquestador; Sonnet 5.5 con `effort: "medium"` en dominio y `low` o `thinking: {type: "between_tools"}` en el analista. Medir en el prototipo.

### 5.2 Precios de referencia (API de Claude, por millón de tokens, entrada / salida)

| Modelo | Precio |
|---|---|
| Claude Haiku 5.5 | $0.10 / $0.50 (prompts de hasta 100K tokens) |
| Claude Sonnet 5.5 | $2 / $10 |
| Claude Opus 5.5 (referencia, no se usa) | $4 / $20 |
| Claude Haiku 4.5 (referencia de la versión anterior del documento) | $1 / $5 |

Precios de referencia a octubre de 2026. Claude en Amazon Bedrock tiene su propia lista de precios: compararla antes de elegir la Opción A'. La API de Claude no tiene capa gratuita permanente.

### 5.3 Costo por configuración de modelos (Opción A)

| Configuración | Costo por consulta (base) | Con margen (~30%: razonamiento y reintentos) | Total (~4,000 consultas) | Por persona |
|---|---|---|---|---|
| Haiku en comunicación y orquestador, Sonnet en dominios y analista | ~$0.024 | ~$0.03 | ~$120 | ~$40 |
| Haiku en todo excepto Sonnet en dominios (SQL) | ~$0.014 | ~$0.018 | ~$70 | ~$23 |
| Haiku en todo | ~$0.002 | ~$0.003 | ~$12 | ~$4 |

Para comparar: la versión anterior de este documento estimaba ~$200, ~$140 y ~$100 con Bedrock y los precios de Haiku 4.5 y Sonnet 4.5. La mayor parte del ahorro viene de usar los modelos vigentes, no solo del cambio de proveedor.

### 5.4 Costo por arquitectura (configuración mixta, ~4,000 consultas)

| Concepto | A: API de Claude | A': Bedrock | B: Agent SDK | C: AgentCore |
|---|---|---|---|---|
| Tokens del modelo | ~$120 | Según precios de Bedrock para los mismos modelos | ~$140 a $170 (estimación propia: el bucle del agente suele consumir más tokens, no medido) | Según precios de Bedrock |
| Gobernanza | Filtros propios (incluidos en los tokens) | Guardrails (centavos a pocos dólares) | Hooks propios | Policy, facturado aparte |
| Cómputo del agente | $0 (Edge Function de Supabase y entorno local) | $0 | $0 | Runtime facturado por uso activo |
| Servicios adicionales | Ninguno | Ninguno | Ninguno | Memory, Gateway, Observability (CloudWatch) facturados aparte |
| Total estimado | ~$120 | A confirmar | ~$140 a $170 | A confirmar más servicios |

Solo la fila de tokens de A se deriva de los supuestos de 5.1. Las demás son estimaciones con incertidumbre y deben validarse con mediciones.

### 5.5 Proyección según volumen (Opción A, con margen)

| Escenario | Consultas totales | Haiku + Sonnet | Todo Haiku |
|---|---|---|---|
| Prototipo y demo | 3,000 | ~$90 | ~$9 |
| Piloto con usuarios reales | 10,000 | ~$300 | ~$30 |
| Uso intenso | 30,000 | ~$900 | ~$90 |

### 5.6 Cargos a evitar y cómo reducir costos

Evitar:

- Bases vectoriales o servicios de búsqueda gestionados: no son necesarios, el catálogo de esquemas cabe en el prompt.
- Llamadas al modelo en las pruebas automáticas de CI: usar el proveedor falso y reservar la API real para las corridas de evaluación.
- Si se usa la Opción A': OpenSearch Serverless (mínimo cercano a $350 al mes) y NAT gateway (~$33 al mes).

Reducir:

1. Desarrollar con el proveedor falso y con Haiku; usar Sonnet en los agentes que lo necesiten, en evaluaciones y demo.
2. Limitar filas que llegan al analista y `max_tokens` por agente.
3. Prompt caching para los prompts de sistema y el esquema de vistas, que se repiten en cada llamada. Verificar con `cache_read_input_tokens` en la bitácora.
4. Batch API (50% de descuento) para corridas de evaluación masivas.
5. Límite de gasto del *workspace* y alertas en la consola de Claude desde el primer día (por ejemplo, avisos a $30 y $100) y una sola organización para el equipo.
6. Consultar si la universidad o Anthropic ofrecen créditos para estudiantes o investigación.

**Presupuesto sugerido:** techo de $150 para el proyecto con la configuración mixta. Reverificar precios en la página oficial de precios de Claude antes de comprometerse.

---

## 6. Plan de implementación con Claude Code (Opción A)

Este plan está pensado para ejecutarse con apoyo de Claude Code dentro del repositorio de SGN Control, con acceso al contexto de frontend y backend, respetando las reglas de construcción propia de la sección 2.12 y la política de datos de la sección 2.11. Verificar en la documentación de Claude Code los detalles de configuración (AGENTS.md/CLAUDE.md, permisos, hooks, subagentes), que pueden cambiar.

### 6.1 Principios de trabajo

- Metodología antes que implementación: primero se entiende y se documenta, después se programa.
- Trabajo incremental: cambios pequeños, un commit por tarea, una rama por tarea desde `integracion/agentes-ia` (sección 2.13).
- No modificar las firmas de funciones existentes de SGN Control. Todo el código nuevo va en módulos nuevos (`supabase/functions/chat/`, `src/features/agents/`) y se conecta por puntos de extensión ya existentes.
- Todo cambio con pruebas y criterio de aceptación verificable.
- Nada de credenciales en el repositorio. Nada de datos reales fuera del piloto autorizado.
- Todo uso de IA queda en `docs/agentes/uso-ia.md`.

### 6.2 Preparación del entorno de Claude Code

1. Ampliar `AGENTS.md` en la raíz con: descripción del sistema de agentes, comandos de Docker Compose, build, prueba y lint, convenciones, y las reglas de la sección 6.1.
2. Añadir a `AGENTS.md` un resumen de este documento (secciones 2 y 4) o referenciarlo con una ruta, por ejemplo `docs/agentes/propuesta-arquitectura.md`.
3. Configurar permisos: permitir lectura del repositorio, ejecución de pruebas, lint y Docker Compose local. Pedir confirmación para escribir fuera de los directorios del proyecto, para comandos de red y para cualquier acceso a una base que no sea la local.
4. Iniciar cada fase en modo plan (revisar el plan antes de permitir edición).
5. Opcional: subagentes especializados (por ejemplo, uno de revisión de seguridad del SQL y otro de pruebas) y un hook que ejecute lint y pruebas tras cada edición.

Bloque sugerido para `AGENTS.md`:

```markdown
## Sistema multiagente de consultas

Chat en la app para consultar datos en lenguaje natural mediante agentes (comunicación,
orquestador, analista y dominios Inventario, Ingresos y Eventos).
Ver docs/agentes/propuesta-arquitectura.md.

### Reglas
- Trabajar en ramas desde integracion/agentes-ia. Nunca hacer PR ni push a main.
- No modificar firmas de funciones existentes. Código nuevo en supabase/functions/chat/
  y src/features/agents/.
- Los agentes dependen de la interfaz LLMProvider, nunca del SDK del proveedor directamente.
- Toda ejecución de agente escribe en agent_execution_log.
- El SQL pasa siempre por el validador: solo SELECT, vistas permitidas, límite de filas.
- Ante falta de datos: estados FALTA_INFO, SIN_DATOS o ESCALAR. Nunca inventar cifras.
- Desarrollo solo contra el entorno local (docker compose) con datos sintéticos.
- Sin secretos en el repositorio. Credenciales por variables de entorno.
- Registrar el uso de IA en docs/agentes/uso-ia.md.

### Comandos
- docker compose up: entorno local completo (app en :5173, API en :8000).
- docker compose down -v && docker compose up: base local desde cero.
- docker compose up migrate: aplica migraciones nuevas de supabase/migrations/.
- npm run seed:generate: regenera supabase/seed.sql (semilla fija).
- npm run lint / npm run build: antes de cada PR.
- (pruebas: agregar en la Fase 2)
```

### 6.3 Fases

#### Antecedente: descubrimiento del repositorio (completado)

El análisis inicial del repositorio ya se hizo (26 de octubre de 2026). Falta volcarlo en `docs/agentes/00-descubrimiento.md`. Hallazgos que condicionan el plan:

- La Edge Function `crear-usuario` tiene `verify_jwt = false` y usa la llave de servicio sin validar al llamador. Debe corregirse antes de exponer cualquier función nueva (Persona A).
- Las vistas `vw_perfil`, `vw_acceso_paginas`, `vw_colaboradores` y `vw_instalaciones_deportivas` son `SECURITY DEFINER` y las tablas de `visitas` no tienen RLS (ver `supabase/RLS_DESIGN_BASE_TABLES.md`). No bloquea el chat, porque los dominios iniciales (inventario, ingresos, eventos) ya tienen RLS, pero RRHH no debe entrar al agente hasta resolverlo.
- No hay pruebas automatizadas ni CI.
- `supabase/config.toml` declara `supabase/seed.sql` como semilla, pero el archivo no existe. La Fase 0 lo genera.
- Las Edge Functions actuales no usan Storage ni Realtime, por lo que el entorno local puede omitir esos servicios.

#### Fase 0: Entorno local con Docker Compose y datos sintéticos

Objetivo: que cualquier integrante levante SGN Control completo en su máquina con un solo comando, sobre una base local con datos generados, sin conectarse ni afectar el proyecto de Supabase existente. Es el entorno de desarrollo, de evaluación y de la demo del pitch, y la forma de cumplir la regla de datos del curso.

**Estado: implementada** (28 de octubre de 2026). Guía de uso en `docs/agentes/entorno-local.md`.

**Servicios de `docker-compose.yml`** (basado en el compose oficial de Supabase *self-hosting*, recortado; versiones de imagen fijas, con la misma versión mayor de Postgres que `config.toml`):

| Servicio | Imagen / base | Función |
|---|---|---|
| `db` | `supabase/postgres:17.6.1.136` | Postgres con roles `anon`, `authenticated` y `service_role` |
| `auth` | `supabase/gotrue:v2.197.0` | Inicio de sesión y emisión de JWT (crea el esquema `auth`) |
| `rest` | `postgrest/postgrest:v14.18` | API REST; `PGRST_DB_SCHEMAS=public,graphql_public,ingresos,eventos`, igual que `config.toml`. `agentes` no se expone |
| `functions` | `supabase/edge-runtime:v1.77.4` | Edge Functions montadas desde `supabase/functions/` (incluida `chat` cuando exista), con el router `main` del compose oficial en `docker/functions/main/` |
| `gateway` | `nginx:1.29-alpine` | Publica `/auth/v1`, `/rest/v1` y `/functions/v1` en `http://localhost:8000` y resuelve CORS. Sustituye a Kong/Envoy del compose oficial: más simple y suficiente en local |
| `migrate` | `psql` (ejecución única, `docker/migrate/run.sh`) | Aplica `supabase/migrations/` en orden, después de que `auth` cree su esquema, y las registra en `supabase_migrations.schema_migrations`. Omite la migración que importa ingresos reales |
| `seed` | `psql` (ejecución única, `docker/seed/load.sh`) | Carga `supabase/seed.sql` (datos sintéticos y usuarios de prueba) si la base está vacía |
| `web` | `node:22-alpine` | `npm run dev -- --host` con `VITE_SUPABASE_URL=http://localhost:8000` |
| `studio`, `meta` | Opcionales (`profile: tools`) | Inspección visual de la base local |

**Uso:** un solo comando. Compose encadena `db` → `auth` → `migrate` → `seed` y `rest` → `gateway` → `web` con `depends_on`.

```bash
docker compose up        # http://localhost:5173 (app) y http://localhost:8000 (API)
docker compose down -v   # borra todo; el siguiente `up` recrea los mismos datos
```

Los valores locales (JWT secret, llaves `anon` y `service_role` firmadas con ese secreto, `LLM_PROVIDER=fake`) están versionados en `docker/local.env`, porque no sirven fuera de la máquina. `.env.docker` es opcional y sobrescribe valores, por ejemplo `ANTHROPIC_API_KEY` y `LLM_PROVIDER=anthropic`; queda ignorado por la regla `.env.*` del `.gitignore`, y `.env.docker.example` se versiona como plantilla. Las variables `VITE_*` de APIs externas (Google Sheets, tickets, viáticos) quedan vacías: esos módulos no son parte del alcance de los agentes.

**Datos sintéticos (`supabase/seed/`):**

- Generador `supabase/seed/generate.mjs` con `@faker-js/faker`, locale `es_MX`, **semilla fija** y fecha de corte fija, para que todos tengan exactamente los mismos datos y las respuestas esperadas de `evaluacion/preguntas.json` sean reproducibles. Escribe `supabase/seed.sql` (versionado, `npm run seed:generate`), que carga el servicio `seed` y que también usan `supabase start` y `supabase db reset` como alternativa al compose.
- Catálogos: 4 regiones, 3 tipos de instalación y 13 instalaciones ficticias (3 por región y el Palacio de los Deportes, cuyo nombre activa el alcance global en la lógica existente).
- Inventario: 800 bienes, 149 vales de traslado en todos los estados y 120 mantenimientos.
- Ingresos: un año de ingresos diarios por instalación (4,715 filas), con estacionalidad mensual y de fin de semana.
- Eventos: 200 registros y 60 solicitudes DAFA; las 22 atendidas están ligadas a un evento. También 30 trabajos programados.
- **Huecos intencionales** para probar `SIN_DATOS` y `FALTA_INFO`: *Estadio San Marcos* sin ingresos en junio de 2026, la Región Oriente sin eventos, 680 bienes sin mantenimiento.
- RRHH: solo unos pocos registros ficticios, para probar con pgTAP que los agentes no pueden leerlos.
- **Usuarios de prueba** insertados en `auth.users` y `auth.identities` (equivalente a la API de administración, pero reproducible desde `seed.sql`), con su perfil, rol, área y plaza en `autorizacion.*` y `rrhh.*`. Contraseña local: `sgn-local-123`.

| Usuario | Perfil | Para probar |
|---|---|---|
| `admin@sgn.test` | Administración, todas las instalaciones | Acceso completo y lectura de la bitácora |
| `region@sgn.test` | Alcance a una sola región | RLS territorial en las respuestas del chat |
| `inventario@sgn.test` | Solo páginas de inventario | Que el chat no devuelva ingresos ni eventos |
| `sinasistente@sgn.test` | Sin permiso de página `asistente` | Que la ruta y la Edge Function rechacen el acceso |

**Salvaguardas:**

- La carga del seed se niega a ejecutarse si el host no es local (`db`, `localhost` o `127.0.0.1`) o si falta `SEED_TARGET=local`.
- El compose no lee `.env` ni `.env.local`, solo `docker/local.env` y `.env.docker`, para que no se mezclen llaves del proyecto existente. El contenedor `web` vacía las `VITE_*` de APIs externas aunque existan en `.env`.
- La migración `20261012223945_import_ingresos_diarios_2026` contiene ingresos reales: el migrador local la marca como aplicada sin ejecutarla.
- Ningún servicio del compose apunta al proyecto de Supabase en la nube.

**Aceptación:**

- Desde un clon limpio, un integrante levanta el entorno siguiendo `docs/agentes/entorno-local.md` en menos de 15 minutos.
- Los cuatro usuarios inician sesión en `http://localhost:5173` y ven datos distintos según su alcance.
- `chat` responde con `LLM_PROVIDER=fake` sin llave de API.
- `docker compose down -v` seguido de `docker compose up` produce exactamente los mismos datos (verificado con sumas MD5 por tabla; solo cambian los UUID de `paginas`, que generan las migraciones).
- Se verifica que no hay ninguna conexión al proyecto de Supabase existente.

Plan B si mantener el compose resulta costoso: `supabase start` (también usa Docker y ya está configurado en `config.toml`) con el mismo `seed.sql`.

#### Fase 1: Línea base y dominios (con el dueño del producto)

Insumos humanos, no de Claude Code: tabla de línea base, definición de los tres dominios con sus vistas, y 30 a 50 preguntas de prueba con respuesta esperada (incluyendo casos sin respuesta posible y fuera de alcance). Las respuestas esperadas se calculan con SQL sobre los datos sintéticos de la Fase 0. Claude Code puede ayudar a generar el catálogo de esquemas por dominio y a crear el archivo de preguntas en un formato estructurado.

También en esta fase: solicitar la autorización escrita para el piloto con datos reales (sección 2.11).

Aceptación: `docs/agentes/dominios.md` y `evaluacion/preguntas.json` aprobados.

#### Fase 2: Esqueleto del backend

Prompt sugerido:

```text
En modo plan, propón la implementación de la Edge Function supabase/functions/chat con:
(1) interfaz LLMProvider con un adaptador para la API de Claude (@anthropic-ai/sdk) y un
proveedor falso, (2) el contrato JSON de la sección 2.3 con esquemas Zod,
(3) la tabla agent_execution_log como migración y un registrador que escriba una fila por
ejecución de agente, (4) verify_jwt = true y validación del permiso de página asistente.
No modifiques firmas de funciones existentes. Incluye pruebas con el proveedor falso.
Todo debe funcionar en el entorno de docker compose de la Fase 0.
```

Aceptación: el endpoint responde con un agente de eco simulado, y cada ejecución queda registrada con trace_id, hora, entrada, salida y tokens.

#### Fase 3: Comunicación y orquestador

- Agente de comunicación con prompt de alcance, detección de ambigüedad (`FALTA_INFO`) y clasificación de temas fuera de alcance.
- Agente orquestador que propone dominios y necesidad de análisis con salida estructurada; el código valida el plan contra el catálogo y ejecuta el flujo.

Aceptación: pruebas unitarias del enrutamiento con respuestas simuladas, rechazo de planes con dominios inexistentes, y casos fuera de alcance rechazados.

#### Fase 4: Agentes de dominio y validador de SQL

- Un agente por dominio (Inventario, Ingresos, Eventos), cada uno construido por un integrante distinto (sección 2.12), con el esquema de sus vistas en el prompt (con prompt caching) y ejemplos de consultas.
- Validador de SQL (solo `SELECT`, vistas permitidas, límite de filas, timeout, filtro por permisos del usuario).
- Rol de base de datos de solo lectura (lo crea una persona, no Claude Code).

Pruebas obligatorias del validador: `INSERT`, `UPDATE`, `DELETE`, `DROP`, múltiples sentencias, comentarios, subconsultas hacia tablas no permitidas y funciones peligrosas deben ser rechazadas.

Aceptación: todas las pruebas de seguridad del validador pasan. Se puede usar un subagente de revisión para auditar el validador.

#### Fase 5: Analista y estados de "no sé"

- Analista que solo recibe resultados ya obtenidos.
- Verificación por código de que las cifras de la respuesta existen en los datos.
- Manejo de `SIN_DATOS`, `FALTA_INFO` y `ESCALAR` de extremo a extremo, incluida la notificación a una persona.

Aceptación: en el conjunto de preguntas sin respuesta posible (incluidos los huecos intencionales del seed), el sistema nunca inventa cifras.

#### Fase 6: Gobernanza reforzada (sustituye a Guardrails)

- Lista de temas denegados versionada y aplicada por el agente de comunicación.
- Pruebas adversarias: preguntas ajenas, intentos de hacer que un agente ignore su alcance, instrucciones escondidas en los datos (por ejemplo, en una descripción de bien sintética).
- Registro en la bitácora de cada rechazo y su motivo.

Aceptación: preguntas ajenas a SGN Control y pruebas adversarias son rechazadas, y no se degrada la tasa de aciertos.

#### Fase 7: Frontend del chat

Prompt sugerido:

```text
Siguiendo las convenciones del frontend (AGENTS.md), crea un componente de chat nuevo que
consuma /functions/v1/chat. Debe mostrar: la respuesta, la consulta ejecutada (desplegable),
estados diferenciados para FALTA_INFO (con campo para responder), SIN_DATOS y ESCALAR, y un
control de valoración (útil / no útil). No modifiques componentes existentes salvo el punto de
montaje del chat y la ruta protegida por el permiso asistente. Incluye estados de carga y de
error, y pruebas.
```

Aceptación: flujo completo desde el navegador con cada usuario de prueba de la Fase 0, respetando permisos.

#### Fase 8: Evaluación y costos

- Script que ejecute el conjunto de preguntas y mida aciertos, rechazos correctos, tiempo y costo por consulta (a partir de los tokens de la bitácora).
- Comparación contra la línea base: clicks y tiempo por consulta.
- Informe de costo real por configuración de modelos (sección 5.3) y decisión sobre cambio de opción según la sección 4.
- Extracto de la bitácora para el documento final.

Aceptación: informe en `docs/agentes/evaluacion.md` con tablas de resultados.

#### Fase 9: Cierre

- Documentación técnica y de usuario, diagrama final, límites conocidos, registro de uso de IA y plan de adopción.
- Pitch: guion de 10 minutos, demo en vivo sobre el entorno de la Fase 0 y video de respaldo por si falla la conexión.
- PR final de `integracion/agentes-ia` hacia `main` para el dueño del producto (sección 2.13).

### 6.4 Ejecución en paralelo con 3 personas

Las fases de 6.3 se pueden recorrer en secuencia, pero con tres personas conviene dividirlas en **tres carriles** que tocan directorios distintos (menos conflictos de *merge*) y se unen en hitos de integración. La Fase 0 se hace en conjunto. Los agentes de dominio se reparten uno por persona (sección 2.12).

| Carril | Enfoque | Directorios que posee | Fases de 6.3 que cubre |
|---|---|---|---|
| **A: Datos y seguridad** | Base de datos, permisos, RLS, bitácora, datos sintéticos, pruebas de seguridad | `supabase/migrations/`, `supabase/tests/`, `supabase/seed/` | 0 (servicio `db`, `migrate` y seed), corrección de `crear-usuario`, parte de 2 (migración de bitácora), 4 (rol, vistas y RPC), pruebas de seguridad y RLS pendiente |
| **B: Backend de agentes** | Edge Function `chat`, agentes, validador, adaptador de la API de Claude, gobernanza | `supabase/functions/chat/`, `docker/` | 0 (servicios `functions` y `gateway`), 2, 3, 4 (validador), 5, 6 |
| **C: Frontend, producto y evaluación** | Chat, línea base, dominios, preguntas de prueba, evaluación, costos y adopción | `src/features/agents/`, `src/queries/agents/`, `src/portal/pages/assistant/`, `docs/agentes/`, `evaluacion/` | 0 (servicio `web` y guía de entorno), 1, 7, 8, 9 |

**Acuerdos que desbloquean el trabajo paralelo (congelar en los primeros 3 días):**

| Contrato | Lo definen | Lo consumen |
|---|---|---|
| Contrato JSON de agentes y forma de la petición/respuesta de `/chat` (sección 2.3) | B y C | B, C |
| Firma de `public.agentes_ejecutar_consulta` y estructura de `agent_execution_log` | A y B | A, B |
| Formato de `evaluacion/preguntas.json` (pregunta, dominio, respuesta esperada, `estado` esperado) | C | B, C |
| Volúmenes, semilla y huecos intencionales del generador de datos | A y C | todos |

Con los contratos fijos, cada carril trabaja contra un doble del otro: C usa un `/chat` simulado que devuelve cada estado; B usa el proveedor falso y un cliente de base falso hasta que la RPC exista; A prueba la RPC con SQL escrito a mano sobre los datos sintéticos.

```mermaid
gantt
  title Plan de 12 semanas en 3 carriles (inicio 26 oct 2026)
  dateFormat YYYY-MM-DD
  axisFormat %d %b
  section Todos
  Fase 0 y contratos congelados          :t0, 2026-10-26, 3d
  Entorno Docker y datos sintéticos       :t1, 2026-10-26, 5d
  H1 Eco de extremo a extremo             :milestone, h1, 2026-11-09, 0d
  H2 Primera consulta real (1 dominio)    :milestone, h2, 2026-12-07, 0d
  H3 Flujo completo (3 dominios)          :milestone, h3, 2026-12-21, 0d
  H4 Evaluación y decisión de opción      :milestone, h4, 2027-01-08, 0d
  section A Datos y seguridad
  Corregir crear-usuario                  :a0, 2026-10-26, 3d
  Esquema agentes, rol y bitácora         :a1, 2026-10-29, 8d
  Vistas por dominio y RPC de consulta    :a2, 2026-11-09, 14d
  Pruebas pgTAP de seguridad              :a3, 2026-11-16, 14d
  Permiso de página y notificación        :a4, 2026-12-01, 7d
  RLS pendiente (tablas base y vistas)    :a5, 2026-12-08, 14d
  Costos y ajustes con la bitácora        :a6, 2027-01-04, 10d
  section B Backend de agentes
  Edge Function y LLMProvider con mock    :b1, 2026-10-29, 8d
  Comunicación y orquestador              :b2, 2026-11-09, 14d
  Validador de SQL                        :b3, 2026-11-16, 14d
  Agentes de dominio                      :b4, 2026-11-30, 14d
  Analista y verificador de cifras        :b5, 2026-12-07, 12d
  Gobernanza reforzada                    :b6, 2026-12-14, 10d
  Endurecimiento y reintentos             :b7, 2027-01-04, 10d
  section C Frontend y evaluación
  Línea base y dominios (dueño producto)  :c1, 2026-10-26, 10d
  preguntas.json (30 a 50 casos)          :c2, 2026-11-09, 14d
  Chat con /chat simulado                 :c3, 2026-11-09, 14d
  Script de evaluación                    :c4, 2026-11-23, 10d
  Integración del chat con backend real   :c5, 2026-12-01, 10d
  Evaluación completa y comparación       :c6, 2026-12-21, 14d
  Documentación y demo                    :c7, 2027-01-04, 12d
```

Nota: las fechas se ajustarán a las que fijen los catedráticos para el documento final y el pitch.

**Hitos de integración (todos juntos, 1 a 2 horas, incluyen la sesión "explica mi carril"):**

| Hito | Criterio de aceptación |
|---|---|
| H1: Eco de extremo a extremo | En el entorno de la Fase 0, un usuario de prueba escribe en el chat, `chat` responde con un agente simulado y la fila queda en `agent_execution_log` con `trace_id`, hora y tokens |
| H2: Primera consulta real (1 dominio) | Una pregunta de un dominio llega a Postgres por la RPC con el JWT del usuario, respeta RLS y el chat muestra la respuesta y el SQL ejecutado |
| H3: Flujo completo (3 dominios) | Los tres dominios, orquestador, analista, verificador y los estados `FALTA_INFO`, `SIN_DATOS` y `ESCALAR` funcionan de extremo a extremo; todas las pruebas de seguridad del validador pasan |
| H4: Evaluación | Informe de `docs/agentes/evaluacion.md` con aciertos, rechazos correctos, tiempo y costo por consulta, y decisión según la sección 4 |

**Dependencias que sí obligan a esperar:**

- Todos dependen del entorno de la Fase 0 para probar contra una base real.
- B no puede ejecutar SQL real hasta que A entregue la RPC y las vistas. Mientras tanto usa el cliente falso.
- Los agentes de dominio necesitan `dominios.md` (C) y las vistas de cada dominio (A). Empezar por **un solo dominio** (Inventario es el de esquema más maduro) y añadir los otros dos con la misma plantilla.
- El script de evaluación (C) necesita `preguntas.json` y un `/chat` que responda, aunque sea parcialmente.
- Las pruebas de seguridad del validador (B) y las de RLS y rol (A) son independientes, pero deben ejecutarse juntas en la integración.

**Reglas para trabajar en paralelo:**

- Ramas por carril y tarea desde `integracion/agentes-ia`; *pull requests* pequeños hacia esa rama con revisión cruzada (A revisa el SQL de B, B revisa el contrato de C, C revisa la RPC de A). Nunca PR hacia `main` (sección 2.13).
- Solo se modifica el contrato compartido con un acuerdo de los tres y un PR propio.
- Los cambios de esquema salen siempre como migraciones con marca de tiempo, no como SQL manual.
- CI con `lint`, `build`, pruebas (proveedor falso) y `supabase db advisors` en cada PR hacia la rama de integración.
- Reunión corta de sincronización 2 veces por semana y revisión de la bitácora de costos cada hito.
- Si una persona no está disponible, el carril C puede absorber la corrección de `crear-usuario` y el carril A el catálogo de esquemas, que son las tareas más independientes.

### 6.5 Si se decide cambiar de opción

| Cambio | Qué se toca | Qué se mantiene |
|---|---|---|
| A a A' (Bedrock) | Un nuevo adaptador de `LLMProvider` (Converse API), credenciales de AWS y, opcionalmente, Guardrails | Agentes, contrato JSON, validador, bitácora, frontend, preguntas de prueba |
| A a B (Agent SDK) | Un nuevo adaptador de `AgentRunner` y los hooks que escriben la bitácora | Contrato JSON, validador de SQL, bitácora, frontend, preguntas de prueba |
| A a C (AgentCore) | Despliegue del backend en Runtime, identidad y políticas, observabilidad | Agentes, contrato, validador, bitácora, frontend |
| Cambio de modelo | Configuración del modelo y del `effort` por agente | Todo lo demás |

Solicitar en cada caso a Claude Code un plan en modo plan que describa el adaptador nuevo, las pruebas de equivalencia con la evaluación de la Fase 8 y el impacto en costos antes de editar.

### 6.6 Riesgos

| Riesgo | Mitigación |
|---|---|
| Dominios y línea base tardan en definirse | Empezar con el entorno local, comunicación, orquestador, bitácora y validador, que no dependen de ellos |
| SQL generado incorrecto o peligroso | Validador, rol de solo lectura, conjunto de pruebas, auditoría con subagente de revisión |
| Costos por encima de lo previsto | Medición con la bitácora desde el primer agente real, límites de gasto en la consola, criterios de la sección 4 |
| Datos reales enviados al proveedor del modelo sin autorización | Desarrollo y evaluación solo con datos sintéticos (Fase 0); piloto solo con autorización escrita (2.11) |
| Un integrante no puede explicar un componente (requisito 6) | Un agente de dominio por persona, revisión cruzada, sesiones "explica mi carril" y ensayo del pitch (2.12) |
| El entorno Docker diverge de producción | Fijar versiones de imagen alineadas con Supabase, aplicar las mismas migraciones y validar en H2 contra `supabase start` |
| Datos sintéticos poco realistas que inflan los aciertos | Revisar volúmenes y distribuciones con el dueño del producto; incluir preguntas con fechas, agregados y filtros por alcance |
| Datos sensibles en la bitácora | Enmascarar antes de guardar y restringir el acceso a la tabla |
| Dependencia de precios de modelos que cambian | Reverificar precios antes de decidir y abstraer el proveedor con `LLMProvider` |
| Función `crear-usuario` abierta (sin `verify_jwt` ni validación del llamador) | Corregirla antes de publicar `chat` |
| Límite de tiempo de las Edge Functions frente a 5 o 6 llamadas al modelo | Medir en H1; usar *streaming* o dividir en pasos; plan B con un servicio propio |
| Datos personales de RRHH alcanzables por el agente | Excluir `rrhh.*` de las vistas `agentes.*` y probarlo con pgTAP sobre los registros ficticios |
| Librerías (SDK de Anthropic, parser SQL) incompatibles con Deno | Spike de 1 día al inicio; alternativas en 2.9 y 2.10 |
| Conflictos entre carriles o con cambios nuevos en `main` | Directorios por carril, contratos congelados, revisión cruzada y sincronización de `main` en cada hito (2.13) |
| Falla de conexión durante la demo del pitch | Demo sobre el entorno local y video de respaldo |

---

## 7. Plan de adopción

La métrica de éxito es la adopción, por lo que el documento final debe mostrar cómo pasará el sistema del prototipo al uso real.

| Elemento | Propuesta |
|---|---|
| Usuarios piloto | 5 a 10 personas de 2 o 3 áreas que hoy piden datos de inventario, ingresos o eventos, elegidas con el dueño del producto |
| Habilitación | Permiso de página `asistente` asignado solo a los usuarios piloto; los demás no ven la ruta |
| Capacitación | Sesión de 30 minutos y una guía con 10 preguntas de ejemplo, qué puede y qué no puede responder el asistente y cómo leer los estados |
| Retroalimentación | Valoración útil / no útil en cada respuesta y comentario opcional, revisados semanalmente junto con la bitácora |
| Métricas de adopción | Usuarios activos por semana, consultas por usuario, porcentaje de respuestas útiles, porcentaje de `ESCALAR`, tiempo y clicks frente a la línea base |
| Criterio para ampliar | Más de 80% de respuestas correctas en la evaluación y valoración útil mayoritaria en el piloto antes de abrir a más usuarios o dominios |
| Responsable después del curso | Dueño del producto, con un responsable técnico designado para prompts, vistas y costos |
| Integración al sistema | El dueño del producto revisa el PR de `integracion/agentes-ia` hacia `main` y decide si lo integra (2.13) |
| Siguientes dominios | RRHH con vistas enmascaradas, visitas una vez resuelta su RLS, y fuentes de Google Sheets si se migran a Postgres |

---

## 8. Pendientes

- [ ] Medir la línea base (dueño del producto).
- [ ] Definir los tres dominios y sus vistas.
- [ ] Confirmar la interfaz (propuesta: chat en la app).
- [ ] Solicitar la autorización escrita para el piloto con datos reales (2.11).
- [ ] Verificar precios vigentes de la API de Claude y, si aplica, de Bedrock.
- [ ] Crear la organización y el *workspace* del equipo en la consola de Claude, generar llaves por entorno y configurar límites de gasto y alertas.
- [x] Montar el entorno de la Fase 0 (Docker Compose, generador de datos y usuarios de prueba) y documentarlo en `docs/agentes/entorno-local.md`.
- [ ] Crear el rol de base de datos de solo lectura.
- [ ] Preparar el conjunto de preguntas de prueba sobre los datos sintéticos.
- [ ] Corregir `crear-usuario` (`verify_jwt` y validación del llamador) antes de publicar nuevas funciones.
- [ ] Spike de compatibilidad con Deno: `@anthropic-ai/sdk` y parser SQL de PostgreSQL.
- [ ] Verificar límites vigentes de las Edge Functions (tiempo y memoria).
- [ ] Asignar carriles A, B y C, repartir un agente de dominio por persona y congelar los contratos de 6.4.
- [x] Crear la rama `integracion/agentes-ia` desde `main`.
- [ ] Publicar la rama de integración y configurar la protección de `main` y de la rama de integración en GitHub.
- [ ] Configurar CI (`lint`, `build`, pruebas, `supabase db advisors`).
- [ ] Crear `docs/agentes/uso-ia.md` y mantenerlo durante todo el proyecto.
- [ ] Volcar el análisis del repositorio en `docs/agentes/00-descubrimiento.md` y ampliar `AGENTS.md`.

## Fuentes consultadas

- Claude pricing (Anthropic): https://platform.claude.com/docs/en/about-claude/pricing.md
- Supabase self-hosting con Docker: https://supabase.com/docs/guides/self-hosting/docker
- Amazon Bedrock pricing: https://aws.amazon.com/bedrock/pricing/
- Amazon Bedrock AgentCore pricing: https://aws.amazon.com/bedrock/agentcore/pricing/
- Programa del curso Data Science at Work, Cuarto Ciclo 2026 (`Programa_DSatWork2026.pdf`).
- Comparativas y calculadoras de terceros (CloudBurn, ManageEngine, AWS Builder Center), usadas solo como referencia y sujetas a verificación.

# 4. Gobernanza, seguridad y datos

Cómo se evita que el sistema invente cifras, salga de su alcance, escriba en la base o exponga datos, y qué queda registrado de cada ejecución.

## Gobernanza y anti-alucinación

1. **Alcance por agente:** cada agente tiene un prompt de sistema con su alcance explícito y la instrucción de rechazar lo que esté fuera de él.
2. **Herramientas mínimas:** cada agente recibe solo las herramientas que necesita. Únicamente los agentes de dominio llegan a la base, y siempre a través del validador.
3. **Estados en lugar de cifras inventadas:** si la consulta devuelve cero filas, o el esquema no contiene lo solicitado, el sistema no redacta cifras: responde `SIN_DATOS`, pide lo que falta (`FALTA_INFO`) o escala a una persona (`ESCALAR`). Lo impone el código, no el prompt.
4. **Verificador de cifras:** el analista solo usa cifras presentes en los resultados. El código extrae los números de la respuesta (con normalización de separadores de miles, decimales, porcentajes y montos) y comprueba que existan en los datos o sean derivables por operaciones declaradas (suma, conteo, promedio, porcentaje). Si no, la respuesta se regenera una vez y después se escala.
5. **Consistencia sin depender de `temperature`:** los modelos de razonamiento de OpenAI se controlan con `reasoning.effort`; no se usan `temperature` ni `top_p` (verificar en la página del modelo si los admite; el diseño no los necesita). La estabilidad se obtiene con salidas estructuradas estrictas, esfuerzo bajo donde basta, ejemplos en el prompt y validación por código.
6. **Filtros propios:** el agente de comunicación clasifica cada pregunta con salida estructurada (`en_alcance`, `motivo`) contra una lista de temas denegados versionada en el repositorio (`supabase/functions/chat/guards/temas-denegados.json`). Opcionalmente, una llamada previa al endpoint de moderación de OpenAI como capa adicional (verificar costo y disponibilidad antes de añadirla).
7. **Datos como datos:** los resultados de SQL se pasan al analista delimitados y marcados como datos no confiables, nunca como instrucciones (defensa contra inyección de instrucciones escondidas en campos de texto).
8. **Conjunto de evaluación:** de 30 a 50 preguntas con respuesta esperada, incluidos casos sin respuesta posible, fuera de alcance y adversarios, para medir que el sistema diga "no sé" o rechace cuando corresponde.

## Seguridad del SQL

Defensa en profundidad, en tres capas:

| Capa | Control |
|---|---|
| Validador (Deno, carril B) [núcleo] | Parser de PostgreSQL; una sola sentencia; solo `SELECT` (incluido `WITH ... SELECT`); solo vistas de la lista del dominio; sin funciones fuera de una lista permitida (agregados, fechas, texto); sin `pg_*`, `dblink`, `COPY`, `SET`, `FOR UPDATE`; límite de filas obligatorio |
| RPC `public.agentes_ejecutar_consulta(dominio text, sql text)` (Postgres, carril A) | `SECURITY INVOKER` (corre como el usuario); `SET LOCAL transaction_read_only = on`; `SET LOCAL statement_timeout`; `search_path = agentes`; vuelve a comprobar el dominio; ejecuta el SQL envuelto en `select coalesce(jsonb_agg(t), '[]') from (<sql> limit N) t`, lo que además rompe cualquier intento de varias sentencias |
| Base de datos | Vistas `agentes.*` con `security_invoker = true` sobre tablas con RLS; `authenticated` solo con `USAGE` en `agentes` y `SELECT` en sus vistas; esquema `agentes` fuera de `PGRST_DB_SCHEMAS` |

El mecanismo de solo lectura quedó definido en D-007: sin rol nuevo, con RPC
`SECURITY INVOKER`, transacción de solo lectura y vistas `security_invoker`
sujetas a RLS (ver [../decisiones.md](../decisiones.md)).

Pruebas obligatorias (ver [11-estrategia-de-pruebas.md](11-estrategia-de-pruebas.md)): el validador rechaza `INSERT`, `UPDATE`, `DELETE`, `DROP`, `TRUNCATE`, múltiples sentencias, comentarios que oculten sentencias, subconsultas hacia vistas de otro dominio o tablas no permitidas, funciones peligrosas y `SELECT ... FOR UPDATE`; la RPC rechaza escrituras aunque el validador se omita (pgTAP).

## Bitácora de ejecución

Una fila por ejecución de cada agente, en Postgres:

```sql
create schema if not exists agentes;

create table agentes.agent_execution_log (
  id                 bigint generated always as identity primary key,
  trace_id           uuid        not null,          -- agrupa todos los agentes de una consulta
  usuario_id         uuid        not null references auth.users (id),
  agente             text        not null,          -- comunicacion, orquestador, dominio_inventario, ...
  proveedor          text        not null,          -- openai | fake
  modelo             text,
  esfuerzo           text,                          -- reasoning.effort usado
  inicio             timestamptz not null default now(),
  fin                timestamptz,
  entrada            text,                          -- enmascarada antes de guardar
  salida             text,
  estado             text check (estado in ('OK','FALTA_INFO','SIN_DATOS','ESCALAR','RECHAZADO','ERROR')),
  herramientas       jsonb,                         -- nombre, parámetros, SQL ejecutado, filas
  tokens_entrada     int,                           -- usage.input_tokens
  tokens_cache       int,                           -- usage.input_tokens_details.cached_tokens
  tokens_salida      int,                           -- usage.output_tokens (incluye razonamiento)
  tokens_razonamiento int,                          -- usage.output_tokens_details.reasoning_tokens
  respuesta_id       text,                          -- id de la respuesta de OpenAI, para soporte
  error              text
);

create index on agentes.agent_execution_log (trace_id);
create index on agentes.agent_execution_log (inicio);
alter table agentes.agent_execution_log enable row level security;
-- Escritura solo vía public.agentes_registrar_ejecucion() (SECURITY DEFINER).
-- Lectura solo para administración (política basada en el permiso existente).
```

Los tokens permiten calcular el costo real por consulta con los precios de [08-costos.md](08-costos.md). La valoración del usuario (útil / no útil y comentario) se guarda en `agentes.agent_feedback` por `trace_id`. Retención limitada (por ejemplo, 90 días) con `pg_cron` o un script manual documentado.

## Política de datos y proveedores externos

El programa del curso prohíbe subir información confidencial de la organización a herramientas públicas, salvo datos sintéticos, anonimizados o con autorización explícita. OpenAI recibe el esquema de las vistas y los resultados de las consultas, por lo que:

| Entorno | Datos | Condición |
|---|---|---|
| Local (Fase 0) y CI | Sintéticos, generados por `supabase/seed/` | Siempre. Es el entorno de desarrollo, pruebas, evaluación y demo. CI usa el proveedor falso |
| Piloto con usuarios reales | Reales, limitados a las vistas `agentes.*` | Solo con autorización escrita del dueño del producto u organización que indique alcance, proveedor (OpenAI), retención de la bitácora y términos del proveedor |
| Asistentes de programación (Claude Code, Codex u otros) | Código del repositorio y datos sintéticos | Nunca conectarlos a la base de producción ni pegar datos reales en sus conversaciones |

Reglas complementarias:

- Ninguna llave del proyecto de producción entra en `.env.docker` ni en la máquina de quien no la necesite.
- `OPENAI_API_KEY` solo en `.env.docker` (local) o en *secrets* de Supabase; nunca en el repositorio ni en variables `VITE_*`.
- Llamadas a la Responses API con `store: false`.
- RRHH y datos personales fuera de las vistas `agentes.*` (probado con pgTAP).
- La bitácora enmascara datos sensibles y tiene retención limitada.
- Antes del piloto, revisar y anexar a la autorización los términos vigentes de OpenAI. Referencia verificada el 2 nov 2026: los datos de la API no se usan para entrenar por defecto y los registros de monitoreo de abuso se conservan hasta 30 días; *Zero Data Retention* requiere aprobación previa de OpenAI.

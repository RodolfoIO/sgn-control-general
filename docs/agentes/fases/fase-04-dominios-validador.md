# Fase 4: Vistas, RPC, validador de SQL y agentes de dominio

| Ficha | |
|---|---|
| Responsable | A (vistas, RPC, pgTAP) y B (validador) |
| Agentes de dominio | Inventario → B (plantilla), Ingresos → A, Eventos → C |
| Estado | Hecha con proveedor falso (27 nov); [núcleo] pendientes de explicación y revisión de seguridad |
| Fechas | 16 nov–21 dic 2026 (Inventario completo para H2, 7 dic) |
| Depende de | Fase 1 (`dominios.md`), Fase 3 (orquestador) |
| Desbloquea | Fase 5, integración real de la Fase 7 |
| Cierra con | **H2: primera consulta real** (Inventario) |

## Objetivo

Que cada agente de dominio convierta una solicitud clara en SQL seguro sobre sus vistas, y que ese SQL se ejecute con el JWT del usuario respetando RLS, sin posibilidad de escribir ni de leer fuera de su dominio.

## Lecturas obligatorias

- [../arquitectura/04-gobernanza-y-seguridad.md](../arquitectura/04-gobernanza-y-seguridad.md#seguridad-del-sql)
- [../decisiones.md](../decisiones.md) (D-007)
- `docs/agentes/dominios.md`

## Tareas

### Carril A

- [x] `F4-A1` **[humano]** Decidir D-007 (mecanismo de solo lectura) y registrarlo.
- [x] `F4-A2` Migración de vistas `agentes.inventario_*` con `security_invoker = true`, solo columnas aprobadas en `dominios.md`, comentarios (`comment on`) en vistas y columnas para el catálogo. — *Hecho 27 nov con IA; migración `20261127120000_agentes_vistas_dominios.sql`; columnas pendientes de aprobación del dueño del producto (D-008); pendiente revisión de Rodolfo*
- [x] `F4-A3` Migración de la RPC `public.agentes_ejecutar_consulta(dominio text, sql text)` según la tabla de capas de seguridad; `grant execute` solo a `authenticated`. — *Hecho 27 nov con IA; migración `20261127121000_agentes_ejecutar_consulta.sql`; decisiones propuestas D-014 a D-018; pendiente revisión de Rodolfo*
- [x] `F4-A4` Pruebas pgTAP de seguridad: escritura imposible por la RPC aunque el SQL sea malicioso; timeout; límite de filas; dominio inválido; RLS por usuario de prueba; ninguna vista expone `rrhh.*`; `agentes` no está en PostgREST. — *Hecho 27 nov con IA; 67 pruebas pgTAP nuevas (92 en total) en `supabase/tests/agent_rpc_seguridad.test.sql`; pendiente revisión de Rodolfo*
- [x] `F4-A5` Vistas de Ingresos y agente de dominio Ingresos (siguiendo la plantilla de Inventario). — *Hecho 27 nov con IA; vistas y agente Ingresos con la plantilla de Inventario; pendiente revisión de Rodolfo*

### Carril B

- [ ] `F4-B1` **[núcleo]** Validador de SQL en `guards/validador-sql.ts` con el parser elegido en el spike. — *Código y pruebas listos (14 nov); se cierra cuando Angel confirme la explicación [núcleo].*
- [x] `F4-B2` Batería de pruebas del validador (la IA puede proponer casos): tabla de SQL aceptado/rechazado con motivo.
- [x] `F4-B3` Cliente de la RPC que reenvía el JWT del usuario (cliente de Supabase con el encabezado `Authorization` de la petición).
- [ ] `F4-B4` **[núcleo]** Agente de dominio Inventario como plantilla: prompt con el catálogo de vistas (estable, al inicio para caché), ejemplos de consultas, salida `{ sql, vistas }`, validación, ejecución y bitácora de la herramienta. Se escribe como función pura que recibe el `ContextoNodo` y que el nodo `dominios` invoca en paralelo con los demás dominios (D-010). Ingresos (`F4-A5`) y Eventos (`F4-C1`) siguen la misma firma. — *Código y pruebas listos (14 nov); se cierra cuando Angel confirme la explicación [núcleo].*

### Carril C

- [x] `F4-C1` Vistas de Eventos (con revisión de A) y agente de dominio Eventos. — *Hecho 27 nov con IA; vistas de Eventos y agente `dominio-eventos`; pendiente revisión de Cristian y de A*
- [x] `F4-C2` Escenarios del proveedor falso con SQL real para preguntas de cada dominio; casos Playwright de la Fase 4. — *Hecho 27 nov con IA; 83 escenarios con SQL real que cubren las 49 preguntas de evaluación; pendiente revisión de Cristian*

## Pruebas automatizadas

| Capa | Casos |
|---|---|
| Deno | Validador rechaza `INSERT`, `UPDATE`, `DELETE`, `DROP`, `TRUNCATE`, varias sentencias, comentarios que ocultan sentencias, vistas de otro dominio, tablas base, funciones no permitidas, `FOR UPDATE`; acepta `SELECT` y `WITH` válidos y añade `LIMIT` si falta. El agente de dominio con salida simulada pasa por validador y cliente falso |
| pgTAP | Ver `F4-A4` |
| Playwright | Inventario con `admin` muestra respuesta y SQL; mismo escenario con `region` devuelve menos filas; pregunta de ingresos con `inventario@sgn.test` no devuelve datos |

## Criterios de aceptación

- [x] H2: una pregunta de Inventario llega a Postgres por la RPC con el JWT del usuario; `admin` y `region` obtienen cifras distintas y correctas según el seed. — *Cumplido el 27 nov con proveedor falso: `admin` y `region` obtienen cifras distintas (ING-001 y ING-007) por la RPC real con su JWT*
- [ ] Todas las pruebas de seguridad (Deno y pgTAP) pasan; revisión de seguridad registrada en el PR. — *Deno y pgTAP pasan; falta registrar la revisión de seguridad en el PR*
- [x] Los tres dominios funcionan antes de H3 con la misma plantilla. — *Hecho 27 nov con la plantilla de Inventario*
- [ ] Cada integrante construyó y puede explicar su agente de dominio. — *Pendiente: depende de las explicaciones [núcleo] y de que cada persona explique su agente*

## Fuera de alcance

- Redacción de la respuesta (Fase 5). RRHH y visitas.

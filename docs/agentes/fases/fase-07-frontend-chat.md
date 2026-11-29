# Fase 7: Frontend del chat integrado

| Ficha | |
|---|---|
| Responsable | Carril C |
| Participa | B (contrato y errores del backend) |
| Estado | Hecha con proveedor falso (27 nov); evidencia E2E en revisión |
| Fechas | 9 nov–11 dic 2026 (simulado hasta H2; integración real después) |
| Depende de | Fase 2 (chat simulado); H2 para integrar |
| Desbloquea | Fase 8, demo |

## Objetivo

Un chat completo, accesible y coherente con el resto de SGN Control, que muestre respuesta, SQL ejecutado y estados, y recoja la valoración del usuario.

## Lecturas obligatorias

- `AGENTS.md` (convenciones del frontend)
- [../arquitectura/02-arquitectura.md](../arquitectura/02-arquitectura.md#interfaz)
- [../arquitectura/03-agentes-y-contrato.md](../arquitectura/03-agentes-y-contrato.md#contrato-de-functionsv1chat-borrador-a-congelar-en-la-fase-2)

## Tareas

- [x] `F7-C1` Componente de conversación con historial de la sesión, envío con teclado, estado de carga y cancelación. — *Hecho 27 nov con IA; pendiente revisión de Cristian*
- [x] `F7-C2` Presentación por estado: `OK` con SQL desplegable y número de filas; `FALTA_INFO` con campo para responder; `SIN_DATOS`; `ESCALAR` con aviso de que una persona dará seguimiento; `FUERA_DE_ALCANCE` con explicación. — *Hecho 27 nov con IA; pendiente revisión de Cristian*
- [x] `F7-C3` Valoración útil / no útil con comentario opcional, vía `public.agentes_valorar`. — *Hecho 27 nov con IA; valoración vía `agentes_valorar`; pendiente revisión de Cristian*
- [x] `F7-C4` Errores de red, 401/403 y tiempo de espera con mensajes claros; reintento. — *Hecho 27 nov con IA; errores 401/403/red/timeout con reintento y cancelación; pendiente revisión de Cristian*
- [x] `F7-C5` Integración con el backend real (después de H2) y retiro del modo simulado de la configuración por defecto. — *Hecho 27 nov con IA; cliente real por defecto, verificado contra el compose; pendiente revisión de Cristian*
- [x] `F7-C6` Accesibilidad: foco, etiquetas, contraste en tema claro y oscuro, anuncio de respuestas nuevas (`aria-live`). — *Hecho 27 nov con IA; `aria-live` y contraste en tema claro y oscuro; pendiente revisión de Cristian*

Reglas: usar componentes existentes de `src/components/ui/`; no modificar componentes existentes salvo el punto de montaje (ruta y menú).

## Pruebas automatizadas

| Capa | Casos |
|---|---|
| Vitest | Cada estado se presenta correctamente; valoración envía la petición; errores 401/403/timeout |
| Playwright | Flujo completo con cada usuario de prueba (admin, region, inventario, sinasistente); valoración guardada; SQL desplegable visible |

## Criterios de aceptación

- [ ] Flujo completo desde el navegador con los cuatro usuarios de prueba, respetando permisos. — *Specs de permisos y estados escritos; la confirmación del verde y la evidencia están en `../evidencias/2026-11-27/`*
- [ ] Capturas de cada estado en el PR (claro y oscuro). — *Las genera otro agente en `../evidencias/2026-11-27/`; se marca al revisarlas*
- [ ] `npm run lint`, `npm run build`, Vitest y Playwright en verde. — *Vitest en verde y `lint:agentes` limpio; el lint global arrastra 50 errores previos del código heredado de `src/`; Playwright (21) en verde el 27 nov*

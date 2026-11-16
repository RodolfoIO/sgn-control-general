# Fase 9: Documentación final, pitch y entrega

| Ficha | |
|---|---|
| Responsable | Carril C |
| Participan | Todos |
| Estado | Por iniciar |
| Fechas | 4–15 ene 2027 (ajustar a fechas del curso) |
| Depende de | H4 |

## Objetivo

Entregar el documento final, el pitch con demo y el PR para el dueño del producto.

## Tareas

- [ ] `F9-C1` Actualizar [../arquitectura/02-arquitectura.md](../arquitectura/02-arquitectura.md) con lo construido y la tabla de requisitos de [01](../arquitectura/01-contexto-y-objetivo.md) con evidencia (capturas, pruebas, enlaces a código).
- [ ] `F9-C2` Guía de usuario `docs/agentes/guia-usuario.md` (10 preguntas de ejemplo, qué puede y qué no, cómo leer los estados).
- [ ] `F9-T1` Límites conocidos, riesgos actualizados y plan de adopción revisado.
- [ ] `F9-T2` `uso-ia.md` completo y revisado por los tres.
- [ ] `F9-T3` **[humano]** Pitch de 10 minutos: guion, demo en vivo sobre el compose, video de respaldo y ensayo con preguntas cruzadas.
- [ ] `F9-T4` Prueba de humo con el modelo real el día anterior a la demo (modelo disponible, llave válida, presupuesto).
- [ ] `F9-T5` PR de `integracion/agentes-ia` hacia `main` con descripción, configuración requerida (`OPENAI_API_KEY`, `LLM_PROVIDER=openai`, permiso `asistente`), migraciones incluidas y evidencia de pruebas. **El *merge* lo decide y lo hace el dueño del producto.**

## Criterios de aceptación

- [ ] Documento final entregado con todos los apartados de [01](../arquitectura/01-contexto-y-objetivo.md#entregables-del-curso-y-dónde-se-cubren).
- [ ] Demo ensayada y video de respaldo grabado.
- [ ] PR hacia `main` abierto, con CI en verde y sin conflictos.

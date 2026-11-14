# 10. Riesgos y plan de adopción

Riesgos conocidos con su mitigación y cómo pasa el sistema del prototipo al uso real.

## Riesgos

| Riesgo | Mitigación | Fase |
|---|---|---|
| Dominios y línea base tardan en definirse | Empezar con bitácora, `/chat` de eco, comunicación, orquestador y validador, que no dependen de ellos | 1 a 3 |
| SQL generado incorrecto o peligroso | Validador, RPC de solo lectura, pruebas de seguridad, revisión cruzada y revisión automática en la skill | 4 |
| Costos por encima de lo previsto | Bitácora con tokens desde el primer agente real, presupuesto y alertas en OpenAI, criterios de [07-alternativas.md](07-alternativas.md) | 2, 8 |
| Datos reales enviados a OpenAI sin autorización | Solo datos sintéticos en local y CI; piloto con autorización escrita; `store: false` | Todas |
| Un integrante no puede explicar un componente | Un agente de dominio por persona, revisión cruzada, "explica mi carril" y ensayo del pitch | Todas |
| El entorno Docker diverge de producción | Versiones de imagen alineadas, mismas migraciones, validación en H2 contra `supabase start` | 0, 4 |
| Datos sintéticos poco realistas que inflan los aciertos | Revisar volúmenes y distribuciones con el dueño del producto; preguntas con fechas, agregados y alcance | 1, 8 |
| Datos sensibles en la bitácora | Enmascarar antes de guardar, RLS en la tabla, retención limitada | 2 |
| Precios o modelos de OpenAI cambian | Reverificar antes de decidir; modelos en `config.ts`; `LLMProvider` | 8 |
| Modelo retirado o renombrado | Modelos configurables por variable; prueba de humo con el modelo real antes de cada demo | 8, 9 |
| `crear-usuario` abierta (sin `verify_jwt` ni validación del llamador) | Corregirla antes de publicar `chat` | 2 |
| Límite de tiempo de las Edge Functions frente a 5 o 6 llamadas | Medir en el spike y en H1; dominios en paralelo; *streaming* o pasos; LangGraph si el *streaming* por paso resulta costoso (D-010); plan B con servicio propio | 2, 3, 8 |
| El orquestador propio crece y se vuelve difícil de seguir | Nodos puros y tabla de transiciones; criterios de adopción de LangGraph revisados en `F3-B4` y `F8-B2` (D-010) | 3, 8 |
| Datos personales de RRHH alcanzables por el agente | Excluir `rrhh.*` de `agentes.*` y probarlo con pgTAP | 4 |
| SDK `openai`, `zodTextFormat` o parser SQL incompatibles con Deno | Spike de 1 día; plan B con `fetch` y validación Zod propia | 2 |
| Pruebas E2E inestables | Proveedor falso determinista con escenarios, datos de seed fijos, esperas por estado y no por tiempo | 2, 7 |
| Conflictos entre carriles o con `main` | Directorios por carril, contratos congelados, sincronización de `main` en cada hito | Todas |
| Calendario: H1 a una semana con la Fase 1 y los contratos pendientes (estado al 2 nov) | Congelar contratos el 4 nov; H1 se limita al eco con proveedor falso | 2 |
| Falla de conexión durante el pitch | Demo sobre el entorno local y video de respaldo | 9 |

## Plan de adopción

La métrica de éxito es la adopción; el documento final debe mostrar cómo pasa el sistema al uso real.

| Elemento | Propuesta |
|---|---|
| Usuarios piloto | 5 a 10 personas de 2 o 3 áreas que hoy piden datos de inventario, ingresos o eventos, elegidas con el dueño del producto |
| Habilitación | Permiso de página `asistente` asignado solo a los usuarios piloto; los demás no ven la ruta |
| Capacitación | Sesión de 30 minutos y una guía (`docs/agentes/guia-usuario.md`) con 10 preguntas de ejemplo, qué puede y qué no puede responder el asistente y cómo leer los estados |
| Retroalimentación | Valoración útil / no útil y comentario opcional, revisados semanalmente junto con la bitácora |
| Métricas de adopción | Usuarios activos por semana, consultas por usuario, porcentaje de respuestas útiles, porcentaje de `ESCALAR`, tiempo y clicks frente a la línea base |
| Criterio para ampliar | Más de 80% de respuestas correctas en la evaluación y valoración útil mayoritaria en el piloto |
| Responsable después del curso | Dueño del producto, con un responsable técnico para prompts, vistas, modelos y costos |
| Integración al sistema | El dueño del producto revisa el PR de `integracion/agentes-ia` hacia `main` y decide si lo integra |
| Siguientes dominios | RRHH con vistas enmascaradas, visitas una vez resuelta su RLS, y fuentes de Google Sheets si se migran a Postgres |

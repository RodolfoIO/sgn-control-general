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

## Límites conocidos

Borrador de `F9-T1` (27 nov 2026). Lo que el sistema no hace o no se ha demostrado todavía; se actualiza al cerrar la Fase 8.

| Límite | Detalle | Cómo se cierra |
|---|---|---|
| Sin pruebas con el modelo real | Todo se verificó con `LLM_PROVIDER=fake`. La corrida `fake-rpc` (49 de 49) mide la tubería, no la calidad del modelo. Prompts, esquemas estructurados con Zod y adaptador OpenAI no se han ejecutado contra la API | `F1-T2` (cuenta y llave) y `F8-T1` (corridas con OpenAI) |
| Latencia real desconocida | Los 68 ms de p50 y 630 ms de p95 de `fake-rpc` no incluyen al modelo. Una consulta encadena 5 o 6 llamadas; falta medir el total y el límite de tiempo de la Edge Function | `F2-B1` (spike con llave), `F8-T1` y `F8-B2` |
| `dominios.md` sin aprobar | Las vistas y columnas son un borrador del carril A. Incluye la excepción de `descripcion` (D-018). Si cambia algo, deben cambiar a la vez la migración, `catalogo.ts` y el documento | Aprobación del dueño del producto (D-008) |
| Decisiones D-014 a D-024 son propuestas | Nadie las ha aprobado; algunas divergen de D-007 | Aprobación por las personas indicadas en [decisiones.md](../decisiones.md) |
| Timeout depende del rol de base de datos | La RPC falla cerrada si `statement_timeout` es 0 o mayor de 30 s, y el límite efectivo es el del rol `authenticated` (8 s en el compose). En producción no se ha comprobado el valor del rol | Comprobar el valor en el proyecto de Supabase antes del piloto |
| Tareas [núcleo] sin explicar | Validador de SQL, verificador de cifras, orquestador, prompts y plantilla de dominio tienen código y pruebas, pero ninguna persona ha confirmado que los entiende | Sesión de explicación por tarea y persona ([pendientes-humanos.md](../pendientes-humanos.md)) |
| Lint heredado | `npm run lint` global falla con 50 errores previos del código de `src/` ajeno al asistente; el asistente se comprueba con `npm run lint:agentes` | Decisión del equipo: corregir o aislar el lint heredado |
| Modo oscuro parcial | El menú lateral y el fondo de la página siguen claros en tema oscuro (se ve en `evidencias/2026-11-27/`) | Extender los tokens de tema al layout del portal |
| Notificación de `ESCALAR` sin probar con correo real | Por defecto el notificador está en `ninguno`; el envío por Google Apps Script solo se probó con dobles | Prueba manual con `GOOGLE_APPS_SCRIPT_*` en el entorno del piloto |
| Datos sintéticos | Las cifras de evaluación son del seed (semilla `20261028`); no hay medición con datos reales ni autorización del piloto | `F1-T1` |
| Línea base sin medir | No se puede afirmar una mejora de tiempo ni de clicks | `F1-C1` y `F8-C2` |
| Alcance | Solo inventario, ingresos y eventos, y solo lectura. RRHH, visitas y Google Sheets quedan fuera (D-005) | Siguientes dominios del plan de adopción |
| Revisión cruzada pendiente | Los PR de los tres carriles no se han revisado por una persona de otro carril | Revisión por carril |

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

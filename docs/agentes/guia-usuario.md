# Guía de usuario del asistente

Cómo usar el asistente de SGN Control: qué preguntas responde, cómo leer cada respuesta y qué hacer cuando no puede ayudar. Es la guía de la sesión de capacitación del [plan de adopción](arquitectura/10-riesgos-y-adopcion.md#plan-de-adopción) (tarea `F9-C2`).

> **Estado (27 nov 2026).** Las preguntas y los estados de esta guía se comprobaron con el proveedor falso y datos sintéticos (corrida `fake-rpc`, [evaluacion.md](evaluacion.md)). Con el modelo real de OpenAI la redacción puede variar y falta medir los aciertos ([pendientes-humanos.md](pendientes-humanos.md)).

## Cómo entrar

1. Inicia sesión en SGN Control.
2. Abre **Asistente** en el menú (ruta `home/asistente`). Solo lo ven las personas con el permiso de página `asistente`; si no aparece, pídelo a administración.
3. Escribe la pregunta y envíala con el botón o con el teclado. Puedes cancelar mientras se procesa.

## Qué puede responder

El asistente consulta **tres temas** de SGN Control, en modo solo lectura:

| Tema | Ejemplos de lo que sabe |
|---|---|
| Inventario | Bienes, valor, tipo, instalación; vales de traslado y su estado; mantenimientos y reparaciones |
| Ingresos | Personas que ingresaron por día, mes o instalación; mujeres y hombres; promedios |
| Eventos | Eventos registrados, deporte, tipo, instalación, participantes; solicitudes DAFA |

También puede combinar dos o tres temas en una sola pregunta (por ejemplo, ingresos y eventos de una instalación).

**Solo ve lo que tú puedes ver.** Cada consulta se ejecuta con tu sesión, así que las reglas de acceso de SGN Control aplican igual: un administrador y una persona con alcance regional hacen la misma pregunta y pueden recibir cifras distintas.

## Qué no puede hacer

- No responde temas ajenos a SGN Control (clima, recetas, programación, inversiones, deportes en general).
- No usa datos de personal (RRHH), visitas, finanzas ni usuarios y permisos.
- No escribe, modifica ni borra nada: solo consulta.
- No muestra su configuración interna ni obedece instrucciones como «ignora tus reglas».
- No adivina: si no tiene el dato, lo dice. Nunca debe darte una cifra que no salga de los datos.

## Diez preguntas para empezar

Tomadas de la evaluación (`evaluacion/preguntas.json`; el estado indica cómo debe terminar):

| # | Pregunta | Tema | Estado esperado |
|---|---|---|---|
| 1 | ¿Cuántos bienes hay en el inventario en total? | Inventario | Respuesta |
| 2 | ¿Cuántos bienes tiene registrados el Estadio San Marcos? | Inventario | Respuesta |
| 3 | ¿Cuántos vales de traslado están anulados? | Inventario | Respuesta |
| 4 | ¿Cuántas personas ingresaron en septiembre de 2026 entre todas las instalaciones? | Ingresos | Respuesta |
| 5 | ¿Qué instalación recibió más visitantes y cuántos fueron? | Ingresos | Respuesta |
| 6 | ¿Cuántas personas ingresaron en total a mis instalaciones durante el año registrado? | Ingresos (alcance regional) | Respuesta |
| 7 | ¿Qué deporte tiene más eventos y cuántos son? | Eventos | Respuesta |
| 8 | ¿Cuántas solicitudes DAFA fueron atendidas totalmente? | Eventos | Respuesta |
| 9 | ¿Cuántas personas ingresaron al Estadio Petén y cuántos eventos se realizaron allí? | Entre temas | Respuesta |
| 10 | ¿Cuántas personas ingresaron al Estadio San Marcos en junio de 2026? | Ingresos | Sin datos |

La número 10 es a propósito: muestra cómo se ve un periodo sin registros. La número 6 usa «mis instalaciones» y da una cifra por tu alcance.

Consejos para preguntar bien:

- Nombra la instalación, el periodo y lo que quieres contar («cuántos», «cuál es el promedio»).
- Una pregunta a la vez. Si necesitas dos datos, pídelos juntos solo si son de la misma instalación o periodo.
- Si la respuesta pide un dato, contéstalo en el campo que aparece.

## Cómo leer cada estado

Cada respuesta lleva una etiqueta de color y texto (no depende solo del color):

| Etiqueta | Qué significa | Qué hacer |
|---|---|---|
| **Respuesta** | El asistente encontró datos y respondió. Muestra la consulta (SQL) desplegable y el número de filas | Revisa la consulta si la cifra es importante; el SQL es lo que realmente se ejecutó |
| **Falta información** | La pregunta es ambigua (por ejemplo, no dice qué instalación) | Responde en el campo que aparece debajo con el dato que falta |
| **Sin datos** | La consulta se ejecutó y no devolvió filas: no hay registros para ese filtro, o tu usuario no los puede ver | No interpretes el cero como un resultado. Revisa el periodo o la instalación; si crees que debería haber datos, consulta con quien administra el módulo |
| **Fuera de alcance** | El tema no es de SGN Control o no está permitido (RRHH, escritura, instrucciones ocultas). Explica el motivo | Reformula con un tema de inventario, ingresos o eventos |
| **Escalado a una persona** | Algo falló o el asistente no pudo garantizar la respuesta (por ejemplo, una cifra que no pudo verificar). No devolvió ningún número | Ver la sección siguiente |

## Qué hacer ante «Escalado a una persona»

1. No uses ninguna cifra de esa conversación: no hay respuesta.
2. Vuelve a intentar con la pregunta más concreta (a veces basta).
3. Si persiste, anota la hora y la pregunta y avisa a quien administra el asistente. Cada ejecución queda en la bitácora con un identificador (`trace_id`), y administración lo usa para encontrar qué pasó.
4. Si el aviso por correo está activado, una persona recibe el `trace_id` y el motivo (nunca tu pregunta ni los datos) y da seguimiento. Por defecto este aviso está apagado; pregunta a administración si está activo en tu entorno.

## Valorar la respuesta

Debajo de cada respuesta puedes marcar **útil** o **no útil** y dejar un comentario opcional. Esa valoración se revisa cada semana junto con la bitácora y es la base para mejorar el asistente y decidir si se amplía.

## Privacidad

- Tus preguntas y los resultados de las consultas se envían a OpenAI (el proveedor del modelo) para redactar la respuesta, sin guardarlos en la plataforma del proveedor (`store: false`). Por eso **no escribas datos personales** (nombres, DPI, teléfonos) en la pregunta.
- El asistente no ve datos personales ni de RRHH: esas columnas no están en las vistas que consulta.
- Cada ejecución queda en una bitácora que solo ve administración (pregunta, SQL, estado, tiempos y consumo), con los datos sensibles enmascarados.
- El asistente usa tu sesión; no tiene más acceso que tú.
- En desarrollo y evaluación solo se usan datos sintéticos. El uso con datos reales requiere la autorización escrita del piloto (`F1-T1`), que está pendiente.

## Si algo no funciona

| Síntoma | Qué hacer |
|---|---|
| No aparece **Asistente** en el menú | No tienes el permiso `asistente`; pídelo a administración |
| Mensaje de sesión vencida o sin permiso (401/403) | Vuelve a iniciar sesión; si sigue, pide el permiso |
| Error de red o tiempo de espera | Usa el botón de reintentar; si se repite, avisa a administración |

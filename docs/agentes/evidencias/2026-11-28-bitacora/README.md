# Bitácora del asistente: cómo validarla (2026-11-28)

Generado contra el stack Docker local, con datos sintéticos y `LLM_PROVIDER=fake`. Las cifras de
volumen, tiempos y valoraciones incluyen ejecuciones de las pruebas automáticas.

## Entrar

Con un usuario `heroe` o `admin` (en local, `admin@sgn.test`): menú **Asistente → Bitácora del
asistente**.

## Qué revisar

1. Cada pregunta aparece con quién la hizo, cuándo, el resultado y la duración.
2. En **Ver detalle**: la respuesta entregada, la valoración, el SQL ejecutado y cada paso.
3. Filtro **Resultado → Escalada**: el motivo y el paso que rechazó las cifras.
4. Filtro **Valoración → No útil**: las respuestas que conviene revisar.
5. Un usuario sin rol de administración ve «Acceso denegado».

## Límites

- Con el proveedor falso se valida el recorrido y los controles, no la calidad del modelo real.
- En consultas escaladas o sin datos la bitácora no guarda el texto mostrado, solo el motivo
  cuando existe.
- La bitácora recorta entradas y salidas a 2000 caracteres.
- El tema oscuro no es legible: el diseño general de la aplicación no lo soporta.

## Evidencia

- [Video del recorrido](bitacora-recorrido.webm)
- [Listado y resumen](01-listado-y-resumen.png)
- [Detalle: respuesta y valoración](02-detalle-respuesta.png)
- [Detalle: SQL ejecutado](03-detalle-sql.png)
- [Filtro de escaladas](04-filtro-escaladas.png)
- [Detalle de una escalada](05-detalle-escalada.png)
- [Filtro de no útiles](06-filtro-no-utiles.png)
- [Sin permiso](07-sin-permiso.png)

Para regenerarla: `npx playwright test --project=evidencias bitacora-evidencias`.

-- Diagnóstico de la inconsistencia detectada durante la migración de vales.
-- No modifica datos.

WITH bienes_en_conflicto AS (
  SELECT
    detalle.bien_id,
    vale.id AS vale_id,
    vale.correlativo,
    vale.fecha_traslado AS fecha_traslado_vale,
    vale.origen_responsable_id AS responsable_esperado_id,
    vale.origen_instalacion_id AS instalacion_esperada_id,
    bien.responsable_id AS responsable_actual_id,
    bien.instalacion_id AS instalacion_actual_id
  FROM inventario.vales_traslado AS vale
  JOIN inventario.vales_bienes AS detalle ON detalle.vale_id = vale.id
  JOIN inventario.bienes AS bien ON bien.id = detalle.bien_id
  WHERE vale.id = '24ebb28b-dece-43bf-b5bc-85fba6cc8923'::uuid
    AND (
      bien.responsable_id IS DISTINCT FROM vale.origen_responsable_id
      OR bien.instalacion_id IS DISTINCT FROM vale.origen_instalacion_id
    )
)
SELECT
  conflicto.vale_id,
  conflicto.correlativo AS vale_en_conflicto,
  conflicto.fecha_traslado_vale,
  conflicto.bien_id,
  conflicto.responsable_esperado_id,
  conflicto.instalacion_esperada_id,
  conflicto.responsable_actual_id,
  conflicto.instalacion_actual_id,
  historial.id AS vale_relacionado_id,
  historial.correlativo AS vale_relacionado,
  historial.estado AS estado_vale_relacionado,
  historial.fecha_traslado AS fecha_traslado_relacionado
FROM bienes_en_conflicto AS conflicto
LEFT JOIN inventario.vales_bienes AS detalle_historial ON detalle_historial.bien_id = conflicto.bien_id
LEFT JOIN inventario.vales_traslado AS historial ON historial.id = detalle_historial.vale_id
ORDER BY conflicto.bien_id, historial.fecha_traslado NULLS LAST, historial.correlativo;

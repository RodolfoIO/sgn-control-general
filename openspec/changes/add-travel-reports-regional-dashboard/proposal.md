## Why

La sección de Visitas permite seguir reportes en un cronograma, pero no ofrece una lectura ejecutiva por región e instalación. Directores y personal del Palacio de los Deportes necesitan comparar rápidamente el volumen y cumplimiento de los reportes confirmados, incluyendo los vencimientos calculados a la fecha de consulta.

## What Changes

- Agregar una vista de solo lectura en Visitas que agrupe las instalaciones disponibles por región y muestre, para cada instalación, el total de reportes, finalizados, en proceso y fuera de tiempo.
- Permitir consultar un mes específico de un año o todos los meses; el filtro mensual incluirá los reportes cuyo período planificado se superponga con el mes seleccionado.
- Calcular “fuera de tiempo” durante la consulta cuando el reporte no esté finalizado y su fecha efectiva de fin sea anterior al día local de consulta, sin depender de que ese estado haya sido persistido.
- Consolidar como “en proceso” los reportes no finalizados y no vencidos, incluidos los estados pendiente, en curso y en ejecución, de modo que las tres categorías sean excluyentes y sumen el total.
- Reutilizar los informes de visita confirmados y el alcance de instalaciones del Cronograma: directores ven sus instalaciones asignadas o su región cuando son regionales, y el personal del Palacio de los Deportes ve todas las regiones. El rol `heroe` conserva su excepción global; `admin` no recibe acceso automático.
- Proteger tanto la ruta como la opción de navegación con permiso de visualización y con la elegibilidad por rol/instalación, sin habilitar edición desde esta vista.
- Permitir que el usuario seleccione una instalación del resumen y sea redirigido al Cronograma de reportes con esa instalación preseleccionada.

## Capabilities

### New Capabilities

- `travel-report-regional-summary`: Consulta regional de métricas de reportes de visita por instalación, con clasificación calculada, filtros temporales y acceso restringido.

### Modified Capabilities

Ninguna.

## Impact

- Afecta la navegación, rutas y control de acceso de la sección Visitas.
- Reutiliza las consultas de informes confirmados, el catálogo de instalaciones y las reglas de alcance existentes del Cronograma.
- Requiere componentes y helpers de agregación para la nueva vista, sin cambios previstos en dependencias externas ni operaciones de escritura sobre reportes.
- Requiere que el Cronograma acepte una instalación inicial enviada desde el resumen regional y la aplique dentro del alcance permitido del usuario.
- Puede requerir registrar o reutilizar el permiso de página correspondiente en la configuración de autorizaciones, según la estrategia definida en el diseño.

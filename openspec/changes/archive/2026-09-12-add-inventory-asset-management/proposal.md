## Why

La aplicación necesita un registro centralizado y auditable para conocer la ubicación, el responsable, el valor y el historial técnico de los bienes inventariables. La implementación base debe refinarse para que las altas sean legibles, los bienes conserven marca y modelo, y cada vale represente inequívocamente una entrega entre un emisor y un receptor.

## What Changes

- Agregar un módulo “Inventario” identificado visualmente como “Control de bienes muebles y activos fijos”, con resumen operativo, búsqueda paginada de bienes, detalle con historiales, vales de traslado y mantenimientos.
- Permitir altas masivas atómicas que compartan tipo, descripción, marca opcional, modelo opcional y requisición, conservando número de inventario, serie, valor, responsable e instalación por cada bien.
- Presentar el alta de bienes en secciones espaciosas y responsivas, con la descripción en un área de texto multilínea y separación clara entre datos comunes y filas individuales.
- Incorporar un catálogo administrable de tipos de bien, con nombres únicos y desactivación en lugar de eliminación.
- Implementar vales con un emisor y un receptor obligatorios, uno o varios bienes del emisor, instalaciones derivadas automáticamente de ambos colaboradores, correlativo anual transaccional, borrador editable/anulable, confirmación atómica del traslado y seguimiento documental hasta el cierre.
- Filtrar los bienes seleccionables por el responsable e instalación vigentes del emisor, y cambiar la instalación y el responsable exclusivamente al confirmar el vale, preservando el origen de cada bien y evitando traslados concurrentes sobre un estado obsoleto.
- Registrar y corregir mantenimientos o reparaciones ya realizados, con costo y evidencia digital opcionales, sin eliminación física.
- Exponer consultas seguras para búsqueda global, detalle, historiales y agregados; la fecha de entrega de un bien será la última fecha de traslado confirmada.
- Crear el esquema interno `inventario`, vistas de invocador y funciones transaccionales públicas, con RLS y privilegios explícitos solo para usuarios autenticados.
- Registrar tres páginas con permisos independientes —bienes inventariables, vales de inventario y mantenimientos de bienes— y proteger menú, rutas, consultas y acciones; solo `heroe` conservará la excepción global existente.
- Validar enlaces de evidencia y cierre como URLs HTTPS de OneDrive o SharePoint; la integración no cargará archivos ni utilizará Microsoft Graph.

## Capabilities

### New Capabilities

- `inventory-assets`: Catálogo de tipos, alta masiva atómica y responsiva con marca/modelo opcionales, validación de datos y conservación de la situación vigente.
- `inventory-transfers`: Ciclo de vida de vales emisor–receptor, instalaciones derivadas, selección filtrada de bienes, correlativos anuales, confirmación atómica y seguimiento documental.
- `inventory-maintenance`: Registro, corrección y consulta de mantenimientos o reparaciones asociados a bienes.
- `inventory-search-and-reporting`: Búsqueda paginada, detalle e historial de activos, resumen operativo y alertas de documentación pendiente.
- `inventory-access-control`: Registro de páginas, permisos independientes, protección de navegación y operaciones, RLS y exposición segura mediante vistas y funciones.

### Modified Capabilities

Ninguna.

## Impact

- Requiere una migración de Supabase para el esquema `inventario`, tablas, restricciones, índices, vistas, funciones transaccionales, privilegios, RLS y páginas del sistema de autorización, además de una migración correctiva para los campos y las invariantes incorporadas después de la implementación base.
- Agrega tipos, API clients, mappers y hooks de TanStack Query para bienes, tipos, vales, mantenimientos, historiales y agregados.
- Agrega rutas y componentes React bajo la sección Inventario, reutilizando React Hook Form, Zod, los componentes UI y los catálogos actuales de colaboradores, instalaciones y requisiciones.
- **BREAKING** Cambia las firmas internas de las RPC de creación y edición de vales: el cliente enviará emisor, receptor y bienes, mientras el servidor derivará las instalaciones y rechazará orígenes incompatibles.
- Afecta la configuración de rutas, el menú administrativo y las constantes de permisos, sin introducir nuevas dependencias de ejecución ni integrar APIs adicionales.
- Exige invalidar de forma coordinada resumen, búsquedas, listados y detalle después de cada mutación y validar el despliegue de base de datos fuera de producción antes de promoverlo.

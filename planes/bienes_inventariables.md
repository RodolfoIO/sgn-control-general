# Módulo de control de bienes inventariables

## Resumen

Implementar una sección “Inventario” con tres permisos independientes: bienes, vales de traslado y mantenimientos. El módulo permitirá altas masivas, búsqueda global, resumen operativo, traslado controlado de varios bienes y consulta del historial completo de cada activo.

La instalación y el responsable vigentes solo cambiarán mediante la confirmación de un vale. La “fecha de entrega” mostrada en las búsquedas será la última `fecha_traslado`, separada de las fechas de seguimiento documental.

## Modelo de datos, seguridad e interfaces

- Crear un esquema interno `inventario`, no expuesto directamente al Data API, con:

  - `tipos_bien`: catálogo administrable con nombre único y estado activo/inactivo.
  - `bienes`: UUID, grupo de ingreso, número de inventario único, tipo, descripción, serie opcional, valor, operador, responsable actual, instalación actual, referencia externa de requisición y timestamps.
  - `vales_traslado`: correlativo, destino común, fecha de traslado, fechas documentales, enlace OneDrive, estado y usuario creador.
  - `vales_bienes`: relación de múltiples bienes por vale y copia inmutable de responsable e instalación de origen.
  - `mantenimientos_bien`: bien, tipo mantenimiento/reparación, fecha realizada, descripción, proveedor/taller, costo, observaciones y evidencia digital opcional.
  - `correlativos_vale`: contador anual transaccional para generar `SGN-001-2026`, `SGN-002-2026`, etc.; los números anulados no se reutilizan.

- Normalizar `nombre_responsable_id` como `responsable_id`, relacionado con `rrhh.colaboradores`; `instalacion_id` apuntará a `infraestructura.instalaciones_deportivas` y `operador_id` será automáticamente `auth.uid()`.

- Guardar la requisición como referencia externa estable: clave mostrada, año, número global, correlativo y acción. No se creará una llave foránea porque la fuente actual es una API externa sin UUID local.

- Aplicar restricciones:

  - Número de inventario obligatorio y único ignorando espacios y mayúsculas.
  - Valor obligatorio, no negativo y con dos decimales.
  - Serie opcional.
  - Tipo, responsable e instalación activos al registrar.
  - Un bien no puede repetirse dentro del mismo vale.
  - Cada traslado debe cambiar responsable, instalación o ambos.
  - Fechas documentales en orden: envío digital, recepción física y entrega a Compras.
  - URL HTTPS perteneciente a OneDrive o SharePoint para cerrar el vale.
  - Mantenimientos con fecha no futura y costo opcional no negativo.

- Exponer vistas `security_invoker` para bienes, vales e historial, incluyendo nombres relacionados y última fecha de traslado. Agregar funciones transaccionales públicas para:

  - Crear un lote de bienes desde tipo, descripción, requisición y filas individuales.
  - Crear/editar/anular un vale en borrador.
  - Confirmar un traslado bloqueando los bienes, insertando el historial y actualizando responsable e instalación de forma atómica.
  - Actualizar las fechas documentales y cerrar el vale.
  - Registrar o corregir mantenimientos.
  - Obtener los agregados del resumen operativo.

- Habilitar RLS en todas las tablas y conceder privilegios explícitos únicamente a `authenticated`. Esto considera el [cambio de Supabase sobre exposición automática del Data API](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically).

- Registrar las páginas `bienes inventariables`, `vales de inventario` y `mantenimientos de bienes`. Las políticas consultarán `vw_perfil` y `vw_acceso_paginas`; inicialmente no se otorgarán permisos, salvo la excepción global existente para `heroe`.

- No permitir eliminación física de bienes, traslados ni mantenimientos. Los tipos se desactivan y los vales solo pueden anularse mientras estén en borrador; una corrección posterior al traslado se realiza mediante un nuevo vale inverso.

## Experiencia de usuario

- Agregar un grupo “Inventario” al menú y proteger rutas y acciones con `PermissionRoute` y `useGetPermissionsByPage`:

  - `/home/inventario`: resumen operativo.
  - `/home/inventario/bienes`: búsqueda y alta.
  - `/home/inventario/bienes/:id`: detalle e historiales.
  - `/home/inventario/vales`: listado y seguimiento.
  - `/home/inventario/mantenimientos`: historial técnico general.

- Alta masiva:

  - Seleccionar requisición desde la API existente, tipo y descripción comunes.
  - Indicar cantidad y generar esa cantidad de filas.
  - Capturar por fila número de inventario, serie, valor, responsable e instalación.
  - Validar todas las filas antes de enviar y guardar el lote completo de forma atómica.
  - Permitir administrar tipos desde la página de bienes usando los permisos de edición/eliminación de esa página.

- Vales:

  - Crear un borrador con destino único y múltiples bienes seleccionados.
  - Generar automáticamente el correlativo anual.
  - Confirmar con `fecha_traslado`; en ese momento se actualizan los bienes.
  - Completar posteriormente envío digital, recepción física, entrega a Compras y enlace OneDrive.
  - Manejar estados `borrador`, `trasladado`, `cerrado` y `anulado`; solo cerrar cuando estén completos los tres hitos y el enlace.

- Mantenimientos:

  - Registrar únicamente trabajos ya realizados.
  - Consultarlos en una lista general y dentro del detalle del bien.
  - Permitir evidencia opcional mediante URL de OneDrive/SharePoint.

- Resumen operativo:

  - Total de bienes y valor acumulado.
  - Cantidad y valor por tipo e instalación.
  - Últimos traslados confirmados.
  - Vales trasladados con documentación pendiente.

- Búsqueda general paginada en servidor por número de inventario, serie, descripción, tipo, responsable, instalación o requisición. Cada resultado mostrará situación actual y última fecha de traslado; si no existe movimiento indicará “Sin traslados”.

- Reutilizar React Hook Form, Zod, TanStack Query, componentes UI existentes y los catálogos actuales de colaboradores, instalaciones y requisiciones. Invalidar resumen, búsquedas y detalle después de cada mutación.

## Plan de pruebas

- Base de datos y seguridad:

  - Comprobar permisos de lectura, edición y eliminación con usuario sin acceso, lector, editor y `heroe`.
  - Verificar que `anon` no acceda a vistas, funciones ni tablas.
  - Forzar un duplicado dentro de un lote y confirmar rollback completo.
  - Confirmar que dos vales sobre el mismo estado de origen no puedan aplicarse concurrentemente.
  - Validar correlativos concurrentes sin duplicados.
  - Comprobar que ninguna operación parcial deje bienes y movimientos inconsistentes.

- Flujos funcionales:

  - Alta de varios bienes compartiendo tipo, descripción y requisición, pero con datos individuales diferentes.
  - Serie vacía, valor inválido, inventario repetido y catálogos inactivos.
  - Vale con varios bienes, destino común, confirmación y actualización inmediata de su situación.
  - Seguimiento documental parcial, fechas desordenadas, URL inválida y cierre correcto.
  - Historial de varios traslados y visualización de la fecha más reciente.
  - Registro y corrección de mantenimiento/reparación con y sin evidencia.
  - Búsqueda por todos los campos, paginación, estados vacíos y errores remotos.
  - Matriz de visibilidad del menú, acceso directo a rutas y botones por permiso.

- Ejecutar `npm run lint`, `npm run build` y recorridos manuales responsivos de los tres submódulos.

## Supuestos y despliegue

- OneDrive se integra únicamente mediante captura y validación del enlace; no se usará Microsoft Graph ni se subirán archivos desde la aplicación.
- `created_at` representa el alta en el sistema, mientras que la entrega efectiva se obtiene exclusivamente del último vale confirmado.
- La migración se generará con la CLI de Supabase y se validará primero fuera de producción.
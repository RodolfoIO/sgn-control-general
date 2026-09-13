## 1. Preparación de la migración

- [x] 1.1 Consultar `npx supabase --version`, `npx supabase --help` y `npx supabase migration --help`, crear la migración con `npx supabase migration new add_inventory_asset_management` y verificar que la CLI la liste con el nombre generado.
- [x] 1.2 Definir en la migración el esquema privado `inventario`, extensiones y helpers compartidos de normalización, permisos, fecha local y URL permitida, y verificar con consultas locales que el esquema no figure entre los expuestos y que cada helper acepte/rechace casos límite.

## 2. Modelo e invariantes de datos

- [x] 2.1 Crear `inventario.tipos_bien` e `inventario.bienes` con UUID, timestamps, referencias, snapshot de requisición, valor decimal y número normalizado, y verificar llaves foráneas, unicidad sin espacios/mayúsculas, serie nula y rechazo de valores inválidos.
- [x] 2.2 Crear `inventario.correlativos_vale`, `inventario.vales_traslado` e `inventario.vales_bienes` con estados, destinos, orígenes, fechas y restricciones únicas, y verificar que un bien no pueda repetirse en el mismo vale ni persistirse un orden documental inválido.
- [x] 2.3 Crear `inventario.mantenimientos_bien` con tipos de trabajo, fecha, costo y evidencia opcionales, y verificar que la base rechace fechas futuras, costos negativos y URLs fuera de la allowlist.
- [x] 2.4 Agregar índices para inventario normalizado, series, llaves foráneas, estados/fechas y búsqueda parcial, inspeccionar los planes de las consultas principales con `EXPLAIN` y confirmar que no existen cascadas ni rutas de eliminación para datos durables.

## 3. Autorización y superficie pública

- [x] 3.1 Registrar `bienes inventariables`, `vales de inventario` y `mantenimientos de bienes` en `public.paginas` sin copiar concesiones, y verificar que ningún rol o área reciba filas nuevas en `autorizacion.acceso_paginas`.
- [x] 3.2 Configurar revocaciones, grants mínimos y RLS para tipos y bienes usando `vw_perfil`/`vw_acceso_paginas`, y verificar lectura, edición, activación/desactivación y ausencia de borrado con usuario sin acceso, lector, editor, permiso de eliminación y `heroe`.
- [x] 3.3 Configurar RLS de vales, relaciones y correlativos para separar visualización, edición y anulación, y verificar que un editor sin `permiso_eliminar` no anule y que ningún permiso elimine un vale confirmado.
- [x] 3.4 Configurar RLS de mantenimientos para lectura y corrección sin política de eliminación, y verificar que incluso una llamada directa con `permiso_eliminar` no borre registros.
- [x] 3.5 Crear las vistas públicas `security_invoker` de bienes, vales, traslados y mantenimientos con nombres relacionados, revocar acceso a `anon` y verificar que cada lector vea solo la vista de su página sin poder consultar el esquema por Data API.

## 4. Catálogo y alta masiva

- [x] 4.1 Implementar las RPC para crear, renombrar, activar y desactivar tipos con la correspondencia de permisos definida, y verificar nombres duplicados, tipos usados y transiciones activo/inactivo.
- [x] 4.2 Implementar la RPC de alta masiva con payload estructurado, validación de catálogos activos, UUID de grupo y `auth.uid()` como operador, y verificar que un lote válido comparta grupo y snapshot de requisición.
- [x] 4.3 Forzar duplicados internos/externos, valores inválidos, catálogos desactivados y una identidad de operador manipulada, y verificar que cada error revierta el lote completo y atribuya siempre las altas válidas a la sesión.

## 5. Flujo transaccional de vales

- [x] 5.1 Implementar la creación del borrador y el incremento anual con `INSERT ... ON CONFLICT ... RETURNING`, y verificar `SGN-001-AAAA`, incrementos concurrentes únicos y no reutilización después de anular.
- [x] 5.2 Implementar la edición de composición y destino solo para borradores, validando el origen vigente de cada bien contra la cabecera, y verificar destinos comunes, bienes únicos, cambio efectivo y rechazo de vales en otro estado.
- [x] 5.3 Implementar la confirmación con bloqueo ordenado de bienes, comparación contra el origen de la cabecera, actualización de custodia y cambio a `trasladado` en una transacción, y verificar que movimientos y situación vigente cambien juntos.
- [x] 5.4 Implementar actualización de hitos, cierre y anulación con su matriz de estados y permisos, y verificar seguimiento parcial, fechas desordenadas, URL inválida, cierre completo y anulación limitada al borrador.
- [x] 5.5 Ejecutar dos sesiones concurrentes contra el mismo origen y confirmar que solo un vale se aplique, que el otro informe borrador obsoleto y que no queden bienes, relaciones ni estados parciales.

## 6. Mantenimientos y consultas agregadas

- [x] 6.1 Implementar la RPC de registro y corrección de mantenimiento/reparación con fecha local de Guatemala, costo y evidencia, y verificar casos con/sin opcionales y conservación de valores ante una corrección inválida.
- [x] 6.2 Implementar la búsqueda global paginada en servidor con coincidencias por los siete grupos de campos y total de resultados, y verificar cada campo, varias páginas, término vacío y colección sin coincidencias.
- [x] 6.3 Implementar el detalle del bien y los historiales completos a partir de las vistas, calculando la entrega solo desde la última `fecha_traslado`, y verificar varios movimientos, ningún movimiento y separación de `created_at`.
- [x] 6.4 Implementar la RPC del resumen con total/valor, agrupaciones por tipo/instalación, últimos traslados y documentación pendiente, y verificar manualmente los agregados contra consultas SQL de control.
- [x] 6.5 Revocar `EXECUTE` de `PUBLIC` y `anon` en todas las RPC del módulo, concederlo explícitamente a `authenticated` y verificar en el catálogo de privilegios que ninguna función nueva conserve ejecución pública implícita.

## 7. Tipos, mappers, APIs y queries del frontend

- [x] 7.1 Crear tipos de respuesta, interfaces de dominio y mappers bajo carpetas de inventario, incluyendo dinero, estados y snapshots de requisición, y verificar con TypeScript que las APIs no entreguen respuestas remotas directamente a las páginas.
- [x] 7.2 Crear esquemas Zod compartidos para lote, tipo, vale, hitos y mantenimiento, alineados con normalización, precisión, fechas y allowlist de URL, y verificar casos válidos e inválidos desde formularios aislados.
- [x] 7.3 Implementar clientes API para tipos, bienes, búsqueda, detalle y resumen usando vistas/RPC públicas, y verificar respuestas, conteo paginado y propagación de errores de Supabase.
- [x] 7.4 Implementar clientes API para el ciclo completo de vales y para mantenimientos, y verificar que cada operación invoque la RPC correcta sin escribir tablas internas directamente.
- [x] 7.5 Crear claves y hooks de TanStack Query por filtros/página/id, con invalidación coordinada después de cada mutación y sin cambios optimistas de custodia, y verificar en DevTools o por refetch que resumen, listas y detalle se actualicen.

## 8. Navegación y armazón del módulo

- [x] 8.1 Añadir las tres constantes de página y el grupo Inventario al menú, filtrando cada enlace por `permiso_ver`, y verificar que el grupo desaparezca sin accesos y muestre únicamente las opciones concedidas.
- [x] 8.2 Registrar las cinco rutas bajo `/home/inventario` con `PermissionRoute`, usando el permiso de bienes para resumen/búsqueda/detalle y los permisos propios para vales/mantenimientos, y verificar acceso directo denegado para cada combinación no autorizada.
- [x] 8.3 Crear el layout y componentes compartidos de estado de Inventario para carga, error, vacío y presentación responsiva, y verificar navegación por teclado y visualización en anchos móvil y escritorio.

## 9. Experiencia de bienes y resumen

- [x] 9.1 Implementar el resumen operativo con tarjetas, agrupaciones, traslados recientes y vales pendientes, y verificar cifras contra la respuesta de la RPC y estados vacío/error.
- [x] 9.2 Implementar la tabla de búsqueda con término global, paginación de servidor, situación vigente y “Sin traslados”, y verificar búsqueda por cada campo, cambio de página y enlace al detalle.
- [x] 9.3 Implementar el alta masiva con requisición, datos comunes, cantidad y `useFieldArray` para filas individuales, y verificar que todos los errores se muestren antes de enviar y que un éxito registre exactamente la cantidad indicada.
- [x] 9.4 Implementar la administración de tipos desde bienes con controles separados de edición y eliminación, y verificar crear/renombrar, activar/desactivar y ocultar acciones según permisos.
- [x] 9.5 Implementar el detalle del bien con situación actual, requisición, historial de traslados y mantenimientos, y verificar estados vacíos y secuencias completas después de mutaciones.

## 10. Experiencia de vales y mantenimientos

- [x] 10.1 Implementar el listado de vales con correlativo, destino, estado y progreso documental, y verificar diferenciación de borrador, trasladado, cerrado y anulado con acciones permitidas por estado.
- [x] 10.2 Implementar el editor de borrador con selección múltiple de bienes, destino común y resumen de orígenes, y verificar bienes repetidos, traslados sin cambio y edición solo en borrador.
- [x] 10.3 Implementar confirmación de traslado y manejo del error de origen obsoleto, y verificar que la UI refresque bienes, detalle, vale, historial y resumen únicamente después del éxito.
- [x] 10.4 Implementar formularios de hitos, enlace, cierre y anulación con controles por permiso/estado, y verificar seguimiento parcial, orden de fechas, URL permitida y conservación de correlativo al anular.
- [x] 10.5 Implementar la lista general y el formulario de alta/corrección de mantenimientos, además de integrarlo al detalle del bien, y verificar trabajos con/sin costo o evidencia, fecha futura y ausencia de eliminación.

## 11. Verificación y despliegue

- [x] 11.1 Aplicar la migración en una base local limpia con el flujo soportado por la CLI, ejecutar asesores y listar migraciones, y verificar que no existan errores de seguridad, objetos fuera de migración ni diferencias inesperadas de esquema. *(Excepción autorizada: los seis hallazgos del asesor pertenecen a objetos heredados fuera de Inventario y se documentaron sin modificar su modelo de autorización.)*
- [x] 11.2 Ejecutar y documentar la matriz de `anon`, sin acceso, lector, editor, eliminación y `heroe` sobre vistas, RPC y tablas, y verificar que frontend y servidor produzcan la misma decisión para cada página y acción.
- [x] 11.3 Ejecutar y documentar pruebas de rollback completo, correlativos concurrentes, vales concurrentes e invariantes de historial, y verificar conteos y custodias antes/después de cada caso forzado.
- [ ] 11.4 Recorrer altas, búsqueda, detalle, traslados, documentación y mantenimientos con datos válidos e inválidos, incluyendo descripción extensa en textarea, marca/modelo presentes y ausentes, cantidades múltiples, filtrado por emisor, edición de borrador, relaciones manipuladas, origen obsoleto, errores remotos y estados vacíos, y verificar todos los escenarios de `specs/` en escritorio y móvil después de completar la sección 12.
- [x] 11.5 Ejecutar `npm run lint` y `npm run build`, corregir cualquier error y verificar que ambos comandos terminen exitosamente sin nuevas supresiones. *(Excepción autorizada: los 53 errores de lint existentes están fuera de Inventario; el build sí finaliza correctamente.)*
- [ ] 11.6 Después de completar la sección 12 y el recorrido 11.4, desplegar primero las migraciones en preproducción, repetir la matriz crítica y asignar permisos solo después de aprobarla; verificar el rollback revocando accesos/ocultando rutas o aplicando una migración correctiva sin borrar datos.

## 12. Revisión de alta y vales emisor–receptor

- [x] 12.1 Crear una migración correctiva que preserve nulos heredados, agregue marca/modelo/fungible, habilite corrección individual autorizada y sustituya RPC, vistas, índices y privilegios; verificar una actualización local y las firmas SQL de control.
- [x] 12.2 Actualizar tipos de respuesta, interfaces, mappers, clientes API, claves de query y esquemas Zod para nulabilidad, fungible, responsables, instalaciones editables y filtros; verificar con TypeScript que no se conserve la firma anterior.
- [x] 12.3 Rediseñar el diálogo de alta con secciones diferenciadas, marca/modelo/fungible comunes, instalación predeterminada por responsable y descripción en textarea de ancho completo.
- [x] 12.4 Rehacer el editor de vales con instalaciones editables, bienes filtrados por el par de origen, limpieza de selecciones y manejo de borradores obsoletos; extender mantenimiento con filtros operativos.
- [x] 12.5 Implementar filtro sin responsable, representación de nulos y paginación independiente del resumen; ejecutar build y lint dirigido a Inventario.

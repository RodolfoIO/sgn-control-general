## 1. Migración y contrato de base de datos

- [ ] 1.1 Consultar en una base con el esquema vigente las discrepancias entre `fecha_traslado` y `fecha_envio_digital`, crear la migración correctiva con la CLI de Supabase y verificar que la migración aparezca en el listado con un nombre y timestamp únicos.
- [ ] 1.2 Agregar `observaciones` anulable a la cabecera, retirar `fecha_envio_digital` y reemplazar las restricciones cronológicas para usar `fecha_traslado`, verificando que una actualización desde datos existentes conserve estados, recepción física, entrega a Inventario, enlaces y asociaciones vale–bien.
- [ ] 1.3 Actualizar las RPC de creación y edición para normalizar observaciones, mantener la confirmación con una sola fecha y sustituir el reemplazo documental por una RPC discriminada de un hito, verificando guardados y correcciones individuales, preservación de campos omitidos y rechazo de secuencias inválidas.
- [ ] 1.4 Ajustar el cierre para exigir traslado, recepción física, entrega a Inventario y enlace válido, y verificar que el vale permanezca `trasladado` cuando falta cualquiera y pase a `cerrado` sin volver a mover bienes cuando está completo.
- [ ] 1.5 Reconstruir `vw_inventario_vales`, el resumen y el detalle del vale sin envío digital y con observaciones, puestos, serie y valor necesarios para imprimir; restablecer grants/revokes y verificar con lector, editor, `anon` y llamada directa que se conserva la matriz de permisos.

## 2. Contratos y acceso a datos del frontend

- [ ] 2.1 Actualizar respuestas, interfaces y mappers para eliminar `digitalSentDate`, incorporar observaciones y ampliar el detalle imprimible, verificando con TypeScript que ningún consumidor conserve el campo retirado ni entregue respuestas remotas directamente a la UI.
- [ ] 2.2 Actualizar los esquemas de formulario para las observaciones y para validar cada hito por separado contra sus predecesores, verificando manualmente fechas ordenadas/desordenadas, cadenas vacías y enlaces HTTPS permitidos y rechazados.
- [ ] 2.3 Reemplazar el cliente de documentación por la mutación discriminada e invalidar listado, detalle y resumen después de cada éxito, verificando que tres guardados sucesivos refresquen la pantalla sin borrar avances anteriores.
- [ ] 2.4 Actualizar el cálculo de progreso para contar traslado/envío, recepción física, entrega a Inventario y enlace como cuatro pasos, verificando los resultados 1/4, 2/4, 3/4 y 4/4 con vales de seguimiento parcial.

## 3. Creación, seguimiento y listado de vales

- [ ] 3.1 Incorporar observaciones opcionales al diálogo de borrador y fijar su ancho máximo con envoltura multilínea de descripciones, verificando una descripción extensa y el formulario completo en viewport de escritorio y móvil sin desplazamiento horizontal.
- [ ] 3.2 Agregar “Seleccionar todos” para unir los bienes elegibles del resultado filtrado y “Deseleccionar todos” para limpiar la selección completa, verificando búsqueda activa, ausencia de duplicados, conteo inmediato y exclusión de bienes obsoletos.
- [ ] 3.3 Rediseñar el diálogo de seguimiento para guardar o corregir un hito por operación, mostrar los valores persistidos y habilitar los sucesores en orden, verificando que pueda cerrarse y reabrirse después de cada avance sin perder información.
- [ ] 3.4 Mantener el cierre como acción separada visible solo con documentación completa y verificar que guardar el enlace no cierre automáticamente el vale.
- [ ] 3.5 Invertir la jerarquía tipográfica de emisor y receptor en la tabla, actualizar el contador documental y añadir la acción de impresión solo a vales con traslado, verificando que colaborador, instalación, columnas y acciones existentes sigan mostrando los mismos datos.

## 4. Vista HTML imprimible SGN-FOR-13

- [ ] 4.1 Registrar una ruta de impresión por identificador bajo el permiso de visualización de vales, con estados de carga, error y vale sin traslado, y verificar acceso permitido a lector/editor y denegado a un usuario sin permiso.
- [ ] 4.2 Construir el formulario SGN-FOR-13 en JSX con el logotipo local, metadatos fijos, correlativo, lugar/fecha, filas de bienes, firmas, puestos, instalaciones y observaciones, verificando contra el HTML adjunto un vale con uno y otro con varios bienes.
- [ ] 4.3 Formatear fechas, valores y datos opcionales para impresión, verificando que no aparezcan `null`/`undefined`, que cada bien tenga ordinal y cantidad uno y que el total de filas termine con “ULTIMA LÍNEA”.
- [ ] 4.4 Agregar estilos de pantalla e impresión tamaño carta que oculten controles, repitan encabezados de tabla y eviten cortes internos en filas/firmas, verificando la previsualización del navegador con descripciones extensas y contenido de más de una página.

## 5. Verificación integral y entrega

- [ ] 5.1 Aplicar la migración tanto sobre una base local con el esquema actual como sobre una base limpia y verificar mediante consultas de control que no quedan columnas, firmas, vistas ni dependencias de `fecha_envio_digital`.
- [ ] 5.2 Recorrer crear borrador con/sin observaciones, confirmar traslado, registrar recepción, registrar entrega a Inventario, adjuntar enlace, cerrar e imprimir, verificando después de cada paso el estado, progreso, datos del bien y persistencia al recargar.
- [ ] 5.3 Forzar fechas fuera de orden, enlace no permitido, hito sin predecesor, bien obsoleto y usuario sin permiso, verificando que cada error conserve íntegros el vale y los avances anteriores.
- [ ] 5.4 Ejecutar `npm run build`, `npm run lint` y una revisión dirigida de los archivos de Inventario, corrigiendo regresiones introducidas por el cambio y documentando por separado cualquier hallazgo preexistente fuera del alcance.
- [ ] 5.5 Revisar visualmente listado, diálogo y vista de impresión en escritorio y móvil, y verificar que el SGN-FOR-13 impreso conserve legibilidad, bordes, firmas, logo y contenido sin controles de navegación.

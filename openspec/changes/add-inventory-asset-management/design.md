## Context

La aplicación usa React 19, TypeScript, React Router, TanStack Query, React Hook Form, Zod y `@supabase/supabase-js`. Los catálogos de colaboradores e instalaciones ya se consultan desde vistas públicas y las requisiciones provienen de una API externa configurada con `VITE_REQUISICIONES_API`. El control de acceso combina `PermissionRoute`, `useGetPermissionsByPage`, `AdminSideBar`, `public.vw_perfil` y `public.vw_acceso_paginas`, con una excepción global para `heroe`.

El repositorio no tiene todavía un dominio de inventario ni una suite automatizada. Las migraciones recientes muestran el patrón de registrar páginas, habilitar RLS y comprobar `permiso_ver`, `permiso_editar` o `permiso_eliminar` por rol y área. Véase `proposal.md` para la motivación y `specs/` para los contratos de comportamiento.

Supabase distingue la exposición de un esquema en Data API, los privilegios SQL y RLS. El esquema `inventario` permanecerá fuera de los esquemas expuestos; la API del navegador se limitará a vistas y RPC públicas con concesiones explícitas. Las vistas usarán `security_invoker = true` para conservar RLS sobre las tablas subyacentes.

## Goals / Non-Goals

**Goals:**

- Mantener una única fuente de verdad en Postgres para custodia, ubicación, traslados y mantenimientos.
- Hacer atómicas las altas y confirmaciones que afectan varias filas, incluso bajo concurrencia.
- Definir una superficie pública pequeña, auditable y protegida por permisos de página y RLS.
- Separar tipos de respuesta remota, modelos de dominio, mappers, APIs y queries siguiendo la estructura existente.
- Reflejar cada mutación confirmada en las consultas relacionadas sin usar actualizaciones optimistas para operaciones transaccionales.
- Desplegar primero la base de datos y validar la matriz de seguridad antes de habilitar las rutas.

**Non-Goals:**

- Importar o depurar inventarios históricos que no se hayan proporcionado.
- Cargar archivos, navegar OneDrive o integrar Microsoft Graph; solo se almacenan enlaces.
- Sincronizar cambios posteriores de la API de requisiciones ni crear una llave foránea hacia ella.
- Permitir edición directa de custodia, eliminación de registros históricos o corrección destructiva de traslados.
- Añadir funcionamiento sin conexión, tiempo real o un nuevo sistema de autenticación.
- Cambiar el modelo general de permisos fuera de las tres páginas nuevas.

## Decisions

### 1. Mantener tablas privadas y publicar un contrato mínimo

Las tablas residirán en `inventario`, que no se agregará a los esquemas expuestos de Data API. En `public` se crearán vistas de lectura con `security_invoker = true` y funciones RPC con nombres prefijados para evitar colisiones:

- `vw_inventario_bienes`: bien, tipo, nombres relacionados, requisición y última `fecha_traslado`.
- `vw_inventario_vales`: cabecera, destino, estado, hitos y conteo de bienes.
- `vw_inventario_historial_traslados`: una fila por bien y vale confirmado, con origen y destino.
- `vw_inventario_mantenimientos`: historial técnico con identificación del bien.
- RPC de lote, catálogo, creación/edición/anulación/confirmación/cierre de vales, mantenimiento, búsqueda y resumen.

Se revocará `EXECUTE` de `PUBLIC` y `anon` para cada función pública y se concederá solo a `authenticated`. Del mismo modo, `anon` no recibirá `SELECT` en vistas ni `USAGE` sobre `inventario`. `authenticated` recibirá únicamente los privilegios internos necesarios para que las vistas y funciones `SECURITY INVOKER` operen; RLS decidirá qué filas y acciones están permitidas. Todas las referencias SQL se calificarán por esquema y las funciones fijarán un `search_path` seguro.

Se prefiere `SECURITY INVOKER` porque mantiene la identidad y RLS del llamador. La alternativa de RPC `SECURITY DEFINER` simplificaría privilegios, pero se descarta porque ampliaría el impacto de cualquier omisión en las comprobaciones y podría eludir RLS.

### 2. Representar el dominio con seis tablas y restricciones de base de datos

El modelo será:

| Tabla | Responsabilidad y claves principales |
| --- | --- |
| `tipos_bien` | UUID, nombre, `es_activo`, timestamps; nombre único normalizado. |
| `bienes` | UUID, UUID de grupo de ingreso, inventario y versión normalizada, tipo, descripción, serie, `numeric(...,2)`, operador, responsable e instalación vigentes, snapshot de requisición y timestamps. |
| `vales_traslado` | UUID, año/número/correlativo, responsable e instalación de destino, fecha de traslado, tres fechas documentales, URL, estado, creador y timestamps. |
| `vales_bienes` | Vale y bien como clave única, más responsable e instalación de origen capturados al agregar el bien. |
| `mantenimientos_bien` | UUID, bien, tipo de trabajo, fecha realizada, descripción, proveedor/taller, costo, observaciones, evidencia, creador y timestamps. |
| `correlativos_vale` | Año como clave primaria y último número asignado. |

`vales_bienes`, unido a la cabecera inmutable después de confirmar, será también el historial de traslados; no se duplicará la misma relación en una séptima tabla. Los nombres relacionados se resolverán al consultar, mientras los identificadores de origen y destino permanecen como la evidencia estable.

Los estados y tipos cerrados se protegerán con restricciones `CHECK` en lugar de tipos enum de Postgres para facilitar cambios mediante migraciones: estados `borrador`, `trasladado`, `cerrado`, `anulado`; trabajos `mantenimiento`, `reparacion`. Las llaves foráneas cubrirán tipos, bienes, colaboradores, instalaciones y usuarios. La requisición conservará clave mostrada, año, número global, correlativo y acción sin llave foránea.

Se usará un valor normalizado generado o mantenido por la base para el número de inventario, eliminando espacios y plegando mayúsculas, con índice único. El valor y costo usarán `numeric` y restricciones no negativas; la precisión de dos decimales se validará también en la entrada RPC. No habrá `ON DELETE CASCADE` sobre registros durables ni políticas de `DELETE` para bienes, vales o mantenimientos.

La alternativa de guardar tipos, responsables e instalaciones como texto se descarta porque perdería integridad referencial y haría ambiguo el estado vigente. La alternativa de referenciar la requisición se descarta porque su fuente no posee un UUID local estable.

### 3. Centralizar las escrituras compuestas en RPC transaccionales

El navegador no insertará directamente en las tablas del dominio. Las RPC recibirán argumentos tipados o `jsonb` estructurado cuando la cantidad de filas sea variable y devolverán identificadores y datos mínimos para refrescar queries.

La RPC de alta masiva realizará, dentro de la misma transacción implícita de la función:

1. comprobar autenticación y `permiso_editar` de `bienes inventariables`;
2. validar que tipo, colaboradores e instalaciones sigan activos;
3. validar y normalizar todas las filas, incluida la unicidad dentro del lote;
4. generar un UUID de grupo y tomar `auth.uid()` como operador;
5. insertar todas las filas o propagar el error para revertirlas todas.

Las validaciones de Zod mejorarán la respuesta inmediata, pero las restricciones y RPC serán la autoridad frente a clientes manipulados y carreras. No se enviará `operador_id` desde el cliente.

Se descarta insertar fila por fila desde React porque una falla intermedia dejaría un lote incompleto y multiplicaría viajes de red.

### 4. Tratar el vale como una máquina de estados y bloquear bienes al confirmar

Las transiciones permitidas serán:

```text
borrador ──confirmar──> trasladado ──cerrar──> cerrado
    └──────anular────> anulado
```

Solo el borrador permite cambiar composición, origen capturado o destino. Al agregar o reemplazar bienes se toma la situación vigente como origen. La confirmación bloqueará los bienes con `SELECT ... FOR UPDATE` en orden estable por UUID para reducir interbloqueos; después comparará cada origen guardado con el responsable e instalación vigentes. Ante una diferencia se aborta toda la operación como borrador obsoleto.

Si todos coinciden, la misma función fija `fecha_traslado`, actualiza todos los bienes y cambia el vale a `trasladado`. Las filas de relación y la cabecera relevante quedarán inmutables desde ese momento. Una corrección utilizará otro vale, por lo que el historial original no cambia.

La alternativa de actualizar primero los bienes y crear después el historial se descarta porque cualquier falla o petición concurrente podría separar ambos hechos.

### 5. Generar correlativos con una actualización anual atómica

`correlativos_vale` tendrá una fila por año. La creación de un borrador ejecutará un `INSERT ... ON CONFLICT ... DO UPDATE ... RETURNING` para incrementar el contador dentro de la misma transacción, y formateará `SGN-` más el número con al menos tres dígitos y el año. `vales_traslado` tendrá restricciones únicas para el correlativo completo y para `(anio, numero)`.

El año se tomará en el servidor al crear el borrador, usando la fecha de calendario configurada para Guatemala. El contador aumenta al asignar el borrador y nunca disminuye al anularlo.

Se descarta calcular `max(numero) + 1` porque dos transacciones podrían producir el mismo valor. También se descarta reciclar anulados porque rompería la trazabilidad documental.

### 6. Validar hitos, fechas y enlaces en dos capas

Las fechas se almacenarán como `date`. La base aplicará restricciones que permitan seguimiento parcial pero impidan saltos: recepción requiere envío; entrega a Compras requiere recepción; cada fecha posterior debe ser igual o posterior a la anterior. La RPC de cierre volverá a verificar las tres fechas y el enlace antes de pasar a `cerrado`.

Una función interna común validará URLs HTTPS por host, no por una coincidencia de texto libre. La lista inicial admitirá `1drv.ms`, `onedrive.live.com` y hosts cuyo límite de dominio termine en `.sharepoint.com`; la misma regla se reflejará en Zod para vales y mantenimientos. Guardar una URL no disparará llamadas externas.

Para mantenimientos, la fecha máxima será el día actual en `America/Guatemala`, calculado por el servidor. Esto evita que el reloj del navegador acepte trabajos futuros cerca del cambio de día.

Se descarta confiar solo en validaciones del formulario porque las RPC pueden invocarse directamente.

### 7. Aplicar permisos por página en RLS y en cada RPC

La migración insertará únicamente las tres filas de `public.paginas`; no copiará concesiones desde otras páginas. Las políticas consultarán el perfil cuyo `user_id` sea `auth.uid()` y aceptarán una acción si el rol normalizado es `heroe` o existe la combinación vigente de rol, área, página y permiso en `vw_acceso_paginas`.

La asignación será:

| Página | `permiso_ver` | `permiso_editar` | `permiso_eliminar` |
| --- | --- | --- | --- |
| `bienes inventariables` | resumen, búsqueda, detalle y tipos | crear lotes; crear/renombrar tipos | activar/desactivar tipos |
| `vales de inventario` | listar y consultar vales/historial | crear, editar, confirmar, documentar y cerrar | anular solo borradores |
| `mantenimientos de bienes` | lista general e historial técnico | registrar y corregir | sin operación destructiva |

El resumen usa `bienes inventariables` porque no se registra una cuarta página y sus métricas principales exponen cantidades y valores de bienes. El grupo del menú aparece si alguna de las tres páginas es visible, pero cada enlace conserva su autorización independiente.

Las políticas de lectura son necesarias también para actualizaciones RLS. Las RPC comprobarán explícitamente el permiso al inicio además de depender de RLS, para devolver errores claros y asegurar que una función no amplíe acceso accidentalmente. Las tablas durables no tendrán política de `DELETE`; solo la composición de un vale aún en borrador podrá reemplazarse dentro de la función autorizada.

Se descarta confiar únicamente en `PermissionRoute` y botones ocultos porque eso no protege llamadas directas al Data API.

### 8. Construir lecturas de servidor orientadas a cada pantalla

`vw_inventario_bienes` resolverá nombres y calculará la última entrega como el máximo `fecha_traslado` de vales en `trasladado` o `cerrado`. `created_at` se expondrá por separado y nunca participará en ese cálculo. El cliente traducirá una última fecha nula a “Sin traslados”.

Una RPC de búsqueda aplicará el mismo término a inventario, serie, descripción, tipo, responsable, instalación y campos de requisición, y devolverá página, tamaño y total. Los índices cubrirán la normalización del inventario, serie, llaves foráneas, estado/fecha de vales y texto de búsqueda donde las mediciones lo justifiquen. Para búsquedas parciales amplias se usará `pg_trgm` e índices GIN en los campos base relevantes, evitando descargar todo el inventario.

La RPC de resumen devolverá una estructura única con totales, agrupaciones por tipo e instalación, últimos traslados y vales pendientes. Las listas de vales e historiales usarán las vistas y paginación del servidor. Todos los resultados incluirán identificadores además de rótulos para conservar navegación estable.

Se prefiere la agregación en Postgres porque valor, agrupaciones y documentación pendiente deben ser consistentes con la misma fotografía de datos y crecer sin transferir todas las filas al navegador.

### 9. Separar el frontend por dominio y reutilizar catálogos existentes

El frontend añadirá carpetas `src/api/inventory/`, `src/queries/inventory/`, `src/interfaces/inventory/`, `src/mappers/inventory/` y `src/portal/pages/inventory/`. Las páginas se dividirán en resumen, bienes, detalle, vales y mantenimientos, con componentes de formulario y tabla cercanos a cada página.

El alta masiva usará `useFieldArray` de React Hook Form y un esquema Zod con datos comunes y un arreglo cuyo tamaño coincida con la cantidad. Los selectores reutilizarán `useRequisicionesQuery`, `useFacilitiesQuery` y `useCollaboratorsQuery`, filtrando instalaciones y colaboradores activos; la RPC repetirá esa validación al guardar.

Las queries definirán claves centralizadas por dominio, filtros, página e identificador. Una mutación exitosa invalidará selectivamente:

- lote o tipo: bienes, tipos, detalle y resumen;
- vale: vales, bienes seleccionados, sus detalles, historiales y resumen;
- mantenimiento: lista general, detalle del bien y resumen solo si en el futuro incorpora métricas técnicas.

No habrá actualizaciones optimistas de custodia ni historial. La UI mostrará carga, vacío y error remoto de forma diferenciada, y las tablas permitirán desplazamiento horizontal o presentación apilada en pantallas estrechas.

Se descarta mantener el módulo en un único archivo de página porque mezclaría formularios, autorización y consultas de cinco rutas y dificultaría invalidaciones correctas.

### 10. Verificar primero invariantes de base de datos y luego flujos de UI

La verificación de la migración usará una base local o de preproducción con identidades representativas para `anon`, usuario sin acceso, lector, editor, usuario con eliminación y `heroe`. Los casos concurrentes se ejecutarán desde sesiones separadas y se comprobarán saldos antes y después de cada error.

En frontend se validarán permisos de menú/ruta/botón, formularios con datos inválidos, paginación, estados vacíos, errores remotos e invalidación posterior a mutaciones. Al no existir actualmente un runner de pruebas de aplicación, los escenarios quedarán documentados como recorridos reproducibles; los helpers puros y esquemas se mantendrán aislados para facilitar una futura suite.

## Risks / Trade-offs

- [Una política RLS incompleta puede filtrar datos o bloquear silenciosamente un `UPDATE`] → Combinar privilegios mínimos, políticas `SELECT` y `UPDATE` con `USING`/`WITH CHECK`, comprobaciones explícitas en RPC y una matriz de pruebas por rol.
- [Las vistas `security_invoker` dependen de privilegios y RLS de todos sus objetos subyacentes] → Verificar cada vista con usuario real y `anon`, y unir catálogos a través de fuentes ya legibles o conceder el mínimo acceso requerido.
- [Dos confirmaciones pueden bloquear bienes en distinto orden] → Bloquear siempre por UUID ordenado y mantener la transacción corta.
- [Un borrador puede quedar obsoleto mientras otro vale mueve un bien] → Comparar el snapshot de origen bajo bloqueo y abortar todo el vale con un error específico.
- [La búsqueda global puede degradarse al crecer el inventario] → Paginar siempre en servidor, crear índices sobre normalizaciones/FK/fechas y medir el plan de la consulta antes de decidir más índices trigram.
- [La desactivación posterior de tipos o catálogos no debe romper el historial] → Mantener llaves existentes y limitar la regla de activo a nuevas altas o nuevas asignaciones.
- [La allowlist de OneDrive puede rechazar un host corporativo legítimo] → Centralizar la lista de hosts y ampliarla mediante una migración revisada, sin relajar la comprobación a subcadenas.
- [Los permisos se registran sin concesiones y el módulo puede parecer ausente después del despliegue] → Documentar la asignación administrativa como paso explícito posterior, manteniendo el acceso de `heroe` para validación.
- [Una respuesta externa de requisiciones puede cambiar] → Mapear la respuesta en el límite, validar los cinco campos persistidos y guardar el snapshot seleccionado.
- [Una migración extensa aumenta el costo de rollback] → Validarla localmente y en preproducción, desplegar base antes que UI y preferir una migración correctiva que preserve datos después de producción.

## Migration Plan

1. Confirmar la versión y ayuda de Supabase CLI; crear la migración con `supabase migration new add_inventory_asset_management` en lugar de inventar su nombre temporal.
2. Implementar esquema, tablas, restricciones, índices y helpers; después agregar RLS, políticas, vistas `security_invoker`, RPC y concesiones/revocaciones explícitas en la misma migración.
3. Registrar las tres páginas sin sembrar accesos para otros roles o áreas.
4. Aplicar la migración en una base local limpia, ejecutar asesores disponibles y comprobar que `anon` no alcanza ningún objeto, que cada permiso habilita solo sus acciones y que `heroe` conserva acceso.
5. Ejecutar pruebas transaccionales y concurrentes de lotes, correlativos y confirmación de vales; comparar conteos, custodias e historiales antes y después de errores forzados.
6. Implementar y validar el frontend contra esa base, incluyendo pantallas responsivas, estados de consulta y matriz de permisos.
7. Desplegar la migración en preproducción, repetir los recorridos y promover la base antes del bundle de frontend. Asignar permisos reales únicamente después de la aprobación funcional.
8. Ejecutar `npm run lint`, `npm run build` y los recorridos manuales finales antes de producción.

Antes de producción, el rollback consiste en restablecer la base de validación y retirar las rutas. Después de almacenar datos reales, no se eliminarán las tablas: se ocultarán las rutas o se revocarán permisos y se aplicará una migración correctiva hacia adelante que preserve los registros.

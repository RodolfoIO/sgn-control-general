# Evidencia de verificación

## Estado al 1 de septiembre de 2026

La implementación de base de datos y frontend está preparada, pero la matriz
transaccional/RLS sigue pendiente de ejecución con identidades de prueba.

Verificaciones completadas:

- Supabase CLI `2.116.0` consultada junto con la ayuda general y de migraciones.
- Migración creada con `supabase migration new` y listada como
  `20260901192442_add_inventory_asset_management`.
- `supabase db push --linked --dry-run --skip-vault` confirmó que no realizó
  escrituras y que la migración se incluiría después de las migraciones locales
  pendientes `20260824000000` y `20260826000000`.
- `npm run build` completó correctamente.
- ESLint focalizado sobre todos los archivos nuevos de Inventario y los archivos
  de navegación modificados completó sin errores ni advertencias.
- `git diff --check` completó correctamente.
- La revisión estática confirmó 25 funciones con bloques delimitados, ausencia
  de `SECURITY DEFINER`, `ON DELETE CASCADE` y escrituras directas a tablas
  internas desde `src/api/inventory/`.
- Se extrajo en modo solo lectura el esquema remoto de los dominios compartidos
  para crear los baselines históricos `20260815000000` (autorización, RR. HH. e
  infraestructura) y `20260816000000` (visitas), sin copiar datos.
- PostgreSQL local aplicó correctamente las once migraciones, incluida
  `20260901192442_add_inventory_asset_management`.
- `supabase migration list --local` confirmó que las once versiones locales se
  registraron en la base local y `supabase db lint --local` no reportó errores
  de esquema.
- La inspección local confirmó 6 tablas internas, 16 políticas RLS, 5 vistas
  públicas y 16 funciones públicas de Inventario; las seis tablas internas
  tienen RLS activo.
- `inventario` no figura en `api.schemas` de `supabase/config.toml` (solo
  `public` y `graphql_public`). En PostgreSQL local, los helpers normalizaron
  ` Ab C  123 ` a `abc123`, aceptaron hosts HTTPS de OneDrive/SharePoint y
  rechazaron protocolo HTTP, hosts impostores y URL nula; una sesión sin
  autorización no obtuvo permiso de lectura.
- Una prueba transaccional local, revertida al finalizar, creó un bien con
  llaves foráneas válidas y serie nula; confirmó la normalización persistida y
  el rechazo de un número equivalente duplicado y de un valor negativo.
- Otra prueba local reversible confirmó que un bien no puede repetirse dentro
  del mismo vale y que la base rechaza una recepción física sin envío digital
  previo.
- La prueba reversible de mantenimientos rechazó fecha futura, costo negativo y
  una evidencia fuera de OneDrive/SharePoint, sin dejar registros persistidos.
- El catálogo local confirmó índices de número normalizado, serie, relaciones,
  estados/fechas y búsqueda parcial. `EXPLAIN` utiliza
  `bienes_numero_inventario_unique` para la búsqueda exacta; no existen llaves
  foráneas con `CASCADE` y los objetos durables tienen triggers de bloqueo de
  eliminación.
- Las tres páginas de Inventario existen en `public.paginas` y cada una tiene
  cero filas asociadas en `autorizacion.acceso_paginas`.
- La matriz transaccional de tipos y bienes pasó con perfiles sin acceso,
  lector, editor, eliminación y `heroe`: solo los permisos correspondientes
  habilitaron lectura, creación o desactivación; la eliminación física fue
  denegada y un editor de vales no pudo alterar custodia fuera de una
  confirmación de vale. La reconstrucción local también incorporó los grants
  existentes en remoto para las vistas de perfil, colaboradores e instalaciones
  requeridas por las vistas `security_invoker`.
- La prueba reversible de vales confirmó que un editor puede crear un borrador
  pero no anularlo sin `permiso_eliminar`; incluso con ese permiso, la función
  rechazó anular un vale ya trasladado.
- El catálogo de privilegios confirmó que `authenticated` no tiene `DELETE`
  sobre `inventario.mantenimientos_bien` y que la tabla solo posee políticas
  de lectura, inserción y actualización; no existe una política de borrado.
- Las vistas de bienes, vales, traslados y mantenimientos tienen
  `security_invoker = true`; `anon` no puede seleccionarlas ni usar el esquema
  `inventario`, el cual no está incluido en los esquemas expuestos por Data API.
- La prueba transaccional de RPC de tipos confirmó creación, renombrado,
  rechazo de duplicados normalizados y transiciones activo/inactivo; solo el
  permiso de eliminación pudo cambiar el estado.
- La prueba reversible de alta masiva creó exactamente dos bienes con un único
  grupo de ingreso, snapshot completo de requisición y `auth.uid()` como
  operador.
- Las pruebas de lote rechazaron duplicados internos y externos equivalentes,
  valor negativo y tipo desactivado, sin persistir filas parciales.
- La prueba reversible de vales asignó `SGN-001-AAAA`, el siguiente número
  anual consecutivo y, tras anular el primero, confirmó que se asigna el
  número siguiente sin reutilización.
- Con una base local limpia, la RPC produjo `SGN-001-2026`, anuló
  `SGN-002-2026` y continuó con `SGN-003-2026`; dos sesiones concurrentes
  recibieron `SGN-004-2026` y `SGN-005-2026`. El posterior
  `supabase db reset --local --no-seed` concluyó con las once migraciones y
  cero vales de prueba.
- La edición local de un borrador actualizó su destino común y conservó para
  el bien los IDs de responsable e instalación de origen. La RPC rechazó tanto
  el bien duplicado como un traslado sin cambio efectivo y, una vez
  confirmado el vale, rechazó otra edición por no estar en `borrador`.
- La confirmación local dejó el vale en `trasladado`, conservó el origen en
  `vales_bienes` y actualizó en la misma operación el responsable e instalación
  vigentes del bien a los IDs de destino.
- En un vale trasladado, la documentación parcial se guardó; una secuencia de
  fechas inválida y un host ajeno fueron rechazados. El cierre se denegó sin
  documentación completa y pasó con los tres hitos ordenados y enlace válido.
  La anulación rechazó el vale cerrado y dejó un borrador como `anulado`.
- Dos confirmaciones concurrentes sobre el mismo bien dejaron solo un vale en
  `trasladado` con una relación; el otro conservó su borrador y devolvió
  `El origen de uno o más bienes cambió; actualice el borrador`. La custodia
  final coincidió únicamente con el destino del vale confirmado.
- La RPC de mantenimiento rechazó una fecha del día siguiente del servidor y
  aceptó las fechas calculadas con `inventario.fecha_local()`: un mantenimiento
  sin costo/evidencia y una reparación con ambos. Una corrección con fecha
  futura falló y la consulta posterior conservó todos los valores anteriores.
- La búsqueda global autenticada devolvió las coincidencias esperadas por
  inventario, serie, descripción, tipo, responsable, instalación y requisición;
  con tres bienes, la segunda página de tamaño dos devolvió una fila, el término
  vacío totalizó tres y un término inexistente devolvió una colección vacía.
- El detalle autenticado de un bien con dos vales confirmados y dos trabajos
  devolvió ambos historiales y `ultima_fecha_traslado = 2026-09-01`; un bien
  recién creado devolvió cero traslados y fecha nula, sin usar `created_at`.
- El resumen autenticado coincidió con los controles SQL: tres bienes y valor
  total 60; dos tipos con cantidades/valores 2/30 y 1/30, instalaciones según
  la custodia vigente, un traslado reciente y su vale con documentación
  pendiente.
- El catálogo de privilegios local confirmó 16 RPC públicas de Inventario:
  ninguna conserva `EXECUTE` para `PUBLIC` o `anon`, y las 16 lo conceden
  explícitamente a `authenticated`.
- Una verificación aislada compilada de Zod validó y rechazó casos de tipo,
  lote (cantidad y número normalizado duplicado), vale, hitos/documentación y
  mantenimiento (precisión monetaria y allowlist de URL), sin añadir un runner
  ni dependencias al proyecto.
- Los clientes de tipos, bienes, búsqueda, detalle y resumen usan solo vistas
  y RPC públicas, transforman las respuestas remotas mediante mappers y lanzan
  los errores de Supabase. `npm run build` terminó correctamente (Vite 7.3.6).
- Las claves de TanStack Query incluyen filtros, página, tamaño e identificador.
  Las mutaciones invalidan el árbol de Inventario tras éxito (mantenimiento:
  lista y detalle) y no aplican actualizaciones optimistas de custodia.
- El menú registra las tres constantes de Inventario y elimina grupos vacíos;
  para usuarios no `heroe`, cada enlace exige su propio `permiso_ver` y para
  `admin` los enlaces de Inventario conservan la exigencia explícita.
- Las cinco rutas bajo `/home/inventario` usan `PermissionRoute`: resumen,
  búsqueda y detalle requieren bienes; vales y mantenimientos requieren su
  propia página. La ruta deniega antes de montar contenido cuando `canView`
  es falso.
- El layout común usa navegación semántica con enlaces de teclado, etiquetas
  ARIA y desborde horizontal para pantallas estrechas; los componentes comunes
  distinguen visualmente carga, error recuperable y vacío.
- El resumen de interfaz consume la RPC ya contrastada, presenta tarjetas,
  agrupaciones, traslados y documentación pendiente, y aplica estados de carga,
  error reintentable y vacío por sección.
- La tabla de bienes usa el término global y la paginación de servidor ya
  comprobados; muestra custodia vigente, `Sin traslados` para fecha nula y
  enlaza cada número de inventario al detalle.
- El alta masiva usa `useFieldArray`, sincroniza sus filas con la cantidad,
  filtra catálogos activos, muestra errores de Zod antes del envío y comunica
  el número exacto de bienes confirmados por la RPC atómica.
- La administración de tipos separa crear/renombrar (`permiso_editar`) de
  activar/desactivar (`permiso_eliminar`), valida nombres y oculta cada acción
  cuando falta su permiso; las RPC correspondientes ya se verificaron.
- El detalle muestra situación actual, requisición y fecha de alta separada,
  además de ambas secuencias históricas y estados vacíos; la RPC de detalle se
  verificó con varios movimientos y mantenimientos.
- El listado de vales presenta correlativo, destino, cantidad, estado y avance
  documental; las acciones se limitan por estado y permiso, coherentes con las
  transiciones de base ya verificadas.
- El editor de borradores usa selección múltiple con UUID únicos, destino común
  y resumen de orígenes; detecta traslados sin cambio en la interfaz y la RPC
  reafirma composición válida y edición exclusiva de `borrador`.
- La confirmación muestra el error transaccional de origen obsoleto devuelto por
  la RPC y, solo tras éxito, la mutación invalida el árbol de Inventario para
  recargar bienes, detalle, vale, historial y resumen sin estado optimista.
- El formulario documental valida hitos y URLs antes de guardar/cerrar; la
  anulación conserva correlativo y se limita al borrador por UI y servidor.
  La pantalla de mantenimientos permite alta/corrección con o sin costo o
  evidencia, no presenta eliminación y comparte el historial del detalle.
- `supabase migration list --local` confirmó las once migraciones aplicadas y
  `supabase db lint --local --schema inventario,public --level warning
  --fail-on error` no encontró errores de esquema. La matriz de identidades y
  los rollbacks/concurrencias se documentaron en las pruebas de RLS, lotes,
  correlativos y vales ejecutadas localmente.

`npm run lint` global continúa fallando por errores preexistentes fuera de este
cambio (por ejemplo en `src/api/personal/`, `src/components/BudgetKPICards.tsx`,
`src/components/ui/` y páginas de tickets/resultados). No se modificaron esos
archivos para evitar ampliar el alcance.

## Hallazgo de seguridad fuera del alcance de Inventario

Las consultas de diagnóstico informan que `public.paginas` tiene RLS
desactivado. Es una tabla preexistente del baseline y no se habilitó
automáticamente porque hacerlo sin definir políticas podría interrumpir la
administración actual de permisos. Antes de desplegar, se debe decidir y probar
la política de lectura/escritura correspondiente; el ajuste mínimo de inicio
es:

```sql
alter table public.paginas enable row level security;
```

Sin una excepción explícita, la tarea 11.1 no se debe marcar completa hasta
resolver ese hallazgo y ejecutar los asesores sin alertas de seguridad
relevantes.

> Excepción autorizada el 3 de septiembre de 2026: se continúa la verificación
> de Inventario sin modificar los seis hallazgos heredados del asesor. El
> análisis de la regresión potencial y el modelo de autorización pendiente se
> conserva en `supabase/SECURITY_VERIFICATION_2026-09-03.md`.

## Ejecución pendiente en base local

Con Docker disponible, ejecutar desde la raíz del repositorio:

```sh
npx supabase start
npx supabase db reset
npx supabase migration list --local
npx supabase db lint --local --schema inventario,public --level warning --fail-on error
```

En Docker Desktop, si `supabase/functions` no está incluido en File Sharing,
se puede verificar solo PostgreSQL sin montar los demás servicios:

```sh
npx supabase start --exclude gotrue,realtime,storage-api,imgproxy,kong,mailpit,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
```

Después, comprobar con identidades distintas la siguiente matriz para cada una
de las tres páginas:

| Identidad | Vista | Edición | Eliminación |
| --- | --- | --- | --- |
| `anon` | denegada | denegada | denegada |
| autenticado sin acceso | denegada | denegada | denegada |
| lector | permitida solo en su página | denegada | denegada |
| editor | permitida | RPC de su página | denegada |
| permiso eliminar | según `permiso_ver` | según `permiso_editar` | solo activar tipos o anular borradores |
| `heroe` | permitida | permitida | solo acciones no destructivas definidas |

Casos transaccionales obligatorios antes de marcar las tareas de base:

1. Forzar una fila inválida en un lote y confirmar que el grupo completo se
   revierte.
2. Crear borradores concurrentes y comprobar correlativos anuales únicos.
3. Confirmar dos vales con el mismo bien desde dos sesiones y comprobar que solo
   uno cambia la custodia; el otro debe informar origen obsoleto.
4. Intentar saltar hitos, cerrar sin documentación, usar URL no permitida y
   borrar bienes, vales, movimientos o mantenimientos.
5. Ejecutar `EXPLAIN` para búsqueda global, última entrega, listado de vales y
   detalle técnico con un volumen representativo.

## Recorrido frontend pendiente

Asignar permisos únicamente en la base local y recorrer las cinco rutas en
escritorio y móvil. Verificar menús/rutas por página, alta masiva, búsqueda y
paginación, detalle, ciclo completo de vale, error de origen obsoleto,
documentación parcial, cierre, anulación y alta/corrección de mantenimientos.
Cada mutación debe refrescar las consultas solo después de una respuesta exitosa.

### Intento de recorrido con Héroe — pendiente de completar

El 3 de septiembre de 2026 se inició el entorno local completo, excluyendo
`studio` y `edge-runtime`. Docker Desktop no comparte
`supabase/functions`, por lo que Studio no puede montarse; API, Auth,
PostgREST y Storage sí quedaron saludables. Se corrigió además el conflicto
local entre el puerto de base `54323` y el puerto de Studio, pasando este
último a `54325`.

La aplicación cargó su página pública y se inició sesión manualmente con una
cuenta de rol Héroe. Al recargar el panel autenticado, el canal de control del
navegador local agotó el tiempo de espera y reinició su sesión antes de poder
obtener una instantánea del DOM o ejecutar las mutaciones. No hubo errores de
consola atribuidos a Inventario, pero tampoco existe evidencia suficiente para
aprobar los flujos válidos, inválidos y responsivos exigidos por 11.4. La tarea
permanece abierta hasta repetir el recorrido en un navegador estable.

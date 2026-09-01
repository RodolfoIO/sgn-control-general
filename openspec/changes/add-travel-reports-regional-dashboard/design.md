## Context

La sección Visitas ya carga el catálogo de instalaciones con `useFacilities`, obtiene informes confirmados mediante `useGetConfirmedTravelInformsQuery` y transforma sus reportes para el Cronograma. `facilityReportAccess.ts` concentra el alcance por instalación, región y Palacio de los Deportes; `PermissionRoute`, `useGetPermissionsByPage` y `AdminSideBar` controlan la ruta y la navegación mediante nombres de página.

El estado persistido `fuera de tiempo` no garantiza que el vencimiento refleje el día de consulta. Además, las fechas pueden estar definidas en el reporte, en la instalación del informe o en el informe padre. La especificación del cambio es `specs/travel-report-regional-summary/spec.md`.

## Goals / Non-Goals

**Goals:**

- Reutilizar la fuente de datos, el permiso de visualización y el alcance territorial del Cronograma sin duplicar consultas.
- Centralizar una agregación determinista y comprobable que produzca métricas excluyentes por instalación.
- Mantener visibles las instalaciones permitidas aunque su conteo sea cero.
- Denegar de forma consistente la navegación y el acceso directo a usuarios fuera de la audiencia.
- Conectar cada instalación del resumen con el Cronograma sin ampliar el alcance autorizado ni alterar el período inicial del Cronograma.

**Non-Goals:**

- Cambiar o persistir automáticamente el estado de los reportes vencidos.
- Permitir editar, completar o abrir el detalle operativo de un reporte desde el resumen.
- Agregar una consulta, vista o migración de base de datos específica para el resumen.
- Cambiar las reglas actuales del Cronograma de Visitas.

## Decisions

### 1. Reutilizar el permiso del Cronograma y añadir una compuerta de audiencia

La nueva opción y ruta reutilizarán `PAGE_PERMISSIONS.travelSchedule`, por ser el permiso existente para visualizar el mismo conjunto de reportes confirmados. Encima de ese permiso se aplicará una función de elegibilidad específica del resumen:

- rol normalizado que contiene `director`;
- instalación asignada normalizada igual a Palacio de los Deportes; o
- rol `heroe`.

La elegibilidad se aplicará tanto al filtrado del menú como a un guard de ruta. Esto neutraliza la excepción automática de `admin` existente para el Cronograma cuando el usuario no pertenece a la audiencia del resumen. La comparación reutilizará la normalización sin tildes y sin distinción de mayúsculas ya usada en `facilityReportAccess.ts`.

Alternativa considerada: crear un nuevo registro en `paginas` y permisos independientes. Se descarta para este cambio porque requeriría coordinación externa o una migración inexistente en el repositorio, y el requerimiento pide manejar la visualización como el Cronograma. Si más adelante ambas vistas necesitan autorizaciones distintas, podrá introducirse un permiso propio sin cambiar las métricas.

### 2. Mantener el control de alcance en helpers compartidos

La página obtendrá primero `availableFacilities` mediante `getFacilitiesAvailableToUser`. La compuerta de audiencia impide que la rama amplia de coordinadores del helper conceda acceso al resumen; una vez autorizado, el helper conserva el comportamiento del Cronograma:

- Palacio y `heroe`: todas las instalaciones;
- director regional: instalaciones de las regiones deducidas de sus asignaciones;
- otros directores: asignaciones directas por colaborador, instalación, nombre o administrador.

La lista de instalaciones permitidas será la base de la agregación, en vez de derivarla de los reportes. Así las instalaciones sin actividad permanecen visibles con ceros.

Alternativa considerada: volver a implementar el alcance dentro de la página. Se descarta porque produciría divergencias entre el Cronograma y el resumen.

### 3. Agregar en memoria sobre los datos confirmados existentes

Un helper puro recibirá instalaciones permitidas, informes confirmados, período seleccionado y día de consulta. Construirá una fila inicial por instalación y recorrerá los reportes anidados para incrementar sus métricas. El resultado tendrá una estructura equivalente a:

```ts
interface FacilityReportSummary {
  facilityId: string;
  facilityName: string;
  region: string;
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
}
```

Las filas se agruparán por región y se ordenarán por región e instalación usando locale `es`. La página reutilizará las queries actuales, por lo que TanStack Query compartirá caché con el Cronograma y no se añadirá una llamada remota.

Alternativa considerada: agregar en una vista o función SQL. Se descarta inicialmente porque el volumen ya se descarga para el Cronograma, la lógica depende del día local del navegador y no se requiere paginación en el alcance actual. Si el volumen crece de forma material, el contrato del helper permitirá mover la agregación al servidor.

### 4. Derivar fechas y categorías sin mutar el modelo remoto

Se extraerán o compartirán helpers de fechas con el Cronograma para aplicar esta precedencia:

```text
fecha_inicio: reporte --> instalacion visitada --> informe
fecha_fin:    reporte --> instalacion visitada --> informe
```

Las cadenas `YYYY-MM-DD` se interpretarán como fechas de calendario local a medianoche, evitando desplazamientos UTC. El día de consulta también se truncará a medianoche local. La clasificación tendrá esta precedencia:

```text
estado finalizada                         --> Finalizado
no finalizado y fecha_fin < hoy local     --> Fuera de tiempo
cualquier otro no finalizado              --> En proceso
```

El valor persistido `fuera de tiempo` no será la fuente del conteo. Si no hay fecha de fin válida, el reporte no podrá estar vencido. Si falta un inicio válido, no participará en filtros por período.

Alternativa considerada: confiar en `report.estado`. Se descarta porque el vencimiento solicitado depende de la fecha de fin y del día de cada consulta.

### 5. Definir el período como intersección de intervalos inclusivos

La interfaz tendrá selector de año y selector de mes con la opción `all`. El valor inicial será el año y mes actuales. Para un mes concreto, se construirá el rango semiabierto `[inicioMes, inicioMesSiguiente)` y se incluirá un reporte si su intervalo inclusivo toca ese rango. Para `all`, se usará `[inicioAño, inicioAñoSiguiente)`.

Los años disponibles se derivarán de las fechas efectivas de los reportes e incluirán siempre el año actual. Este diseño conserva la semántica de superposición del Cronograma y permite que un reporte que atraviesa meses aparezca en cada mes afectado.

Alternativa considerada: filtrar solo por el mes de `fecha_fin`. Se descarta porque ocultaría trabajo activo que comenzó antes del mes consultado.

### 6. Presentar una tabla por región con estados explícitos de consulta

La nueva ruta propuesta es `/home/visitas/resumen-regional` y la opción de menú será “Resumen regional”. La página mostrará los filtros arriba y una sección por región con columnas Instalación, Reportes, Finalizados, En proceso y Fuera de tiempo. Las secciones usarán los componentes visuales existentes y permitirán desplazamiento horizontal en pantallas estrechas.

La página consumirá directamente el estado completo de ambas queries o ampliará `useFacilities` para exponer `isError`. Mientras alguna consulta carga se mostrarán esqueletos; si alguna falla se mostrará un error; y, si ambas concluyen sin reportes, se conservarán las filas en cero con un mensaje informativo.

Alternativa considerada: tarjetas independientes por instalación. Se descarta porque una tabla regional facilita comparar cuatro métricas repetidas entre muchas instalaciones.

### 7. Transferir la instalación mediante un parámetro de consulta validado

El nombre de cada instalación del resumen se presentará como un enlace accesible al Cronograma. La navegación utilizará `/home/visitas/cronograma?instalacion=<id>` y transferirá únicamente el identificador de la instalación; no incluirá el año ni el mes seleccionados en el resumen.

El Cronograma leerá el parámetro `instalacion` cuando haya terminado de obtener `availableFacilities`. La preselección se aplicará una sola vez y únicamente si el identificador coincide con una instalación incluida en ese alcance autorizado. Si el parámetro está ausente, es inválido o referencia una instalación fuera del alcance, se ignorará y el Cronograma conservará su selección segura predeterminada. Los valores iniciales de año y mes seguirán siendo los definidos actualmente por el Cronograma.

Alternativa considerada: transferir la instalación mediante estado de navegación de React Router. Se descarta porque el parámetro de consulta conserva la selección al recargar o compartir la URL; la validación contra `availableFacilities` evita que la URL amplíe el alcance del usuario.

## Risks / Trade-offs

- [El permiso compartido con el Cronograma no permite administrar ambas vistas por separado] → La compuerta de audiencia garantiza la restricción requerida; documentar la posibilidad de crear un permiso propio si la política cambia.
- [La autorización del frontend no sustituye políticas de acceso a datos] → Mantener las políticas de Supabase como control de seguridad y usar el guard de ruta para coherencia de interfaz, igual que el patrón existente.
- [El reloj o zona horaria del dispositivo puede alterar el día de consulta] → Comparar fechas de calendario a medianoche local y evitar conversiones UTC de `YYYY-MM-DD`.
- [La agregación en cliente puede degradarse con muchos reportes] → Implementar el cálculo con mapas en una sola pasada y memorizarlo; migrar a agregación de servidor si las mediciones reales lo justifican.
- [Regiones vacías o nombres inconsistentes pueden producir grupos inesperados] → Normalizar un rótulo de respaldo para región no especificada y ordenar de forma estable sin modificar los valores fuente.
- [Un usuario puede manipular manualmente el identificador de instalación en la URL] → Validarlo siempre contra `availableFacilities` antes de modificar la selección y aplicar el comportamiento predeterminado cuando no esté autorizado.

## Migration Plan

1. Incorporar helpers compartidos, agregación y pruebas manuales de fechas y alcance.
2. Agregar la página, guard de audiencia, ruta y opción de navegación reutilizando el permiso del Cronograma.
3. Conectar las instalaciones del resumen con el Cronograma y validar allí el parámetro contra el alcance disponible.
4. Validar con perfiles representativos: director de instalación, director regional, personal del Palacio, `admin`, usuario ordinario y `heroe`.
5. Ejecutar lint, build y recorridos manuales de mes actual, mes histórico, todos los meses y navegación con identificadores válidos, inválidos y no autorizados.

No hay migración de datos. El rollback consiste en retirar el enlace desde el resumen y la lectura del parámetro en el Cronograma, o retirar por completo la ruta y opción de menú junto con los archivos de la vista; el permiso compartido y las fuentes existentes quedan intactos.

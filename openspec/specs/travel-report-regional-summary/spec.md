# travel-report-regional-summary Specification

## Purpose

Proporcionar a la dirección una vista regional, de solo lectura, del volumen y cumplimiento de los reportes confirmados de Visitas por instalación.

## Requirements

### Requirement: Acceso restringido al resumen regional
El sistema SHALL mostrar y permitir abrir el resumen regional únicamente a un usuario con permiso de visualización del resumen que además sea director, esté asignado al Palacio de los Deportes o tenga el rol global `heroe`. El rol `admin` SHALL NOT recibir acceso automático. La vista SHALL ser de solo lectura.

#### Scenario: Director con permiso accede al resumen
- **WHEN** un usuario cuyo rol contiene “director” tiene permiso de visualización y abre la sección Visitas
- **THEN** el sistema muestra la opción del resumen regional y permite abrir su ruta

#### Scenario: Personal del Palacio con permiso accede al resumen
- **WHEN** un usuario asignado al Palacio de los Deportes tiene permiso de visualización y abre la sección Visitas
- **THEN** el sistema muestra la opción del resumen regional y permite abrir su ruta

#### Scenario: Usuario sin elegibilidad no puede acceder
- **WHEN** un usuario que no es director, no pertenece al Palacio de los Deportes y no tiene rol `heroe` intenta abrir directamente la ruta
- **THEN** el sistema deniega la visualización aunque exista un permiso de página heredado o antiguo

#### Scenario: Administrador no recibe excepción
- **WHEN** un usuario con rol `admin` no cumple la elegibilidad de director o Palacio e intenta abrir el resumen
- **THEN** el sistema deniega la visualización

#### Scenario: Superusuario conserva acceso global
- **WHEN** un usuario con rol `heroe` abre el resumen
- **THEN** el sistema permite el acceso global conforme a la excepción de seguridad existente

### Requirement: Alcance de instalaciones según el usuario
El sistema SHALL aplicar al resumen el mismo alcance territorial del Cronograma de Visitas. El personal del Palacio de los Deportes y el rol `heroe` SHALL ver todas las instalaciones; un director regional SHALL ver las instalaciones de su región asignada; y los demás directores SHALL ver únicamente sus instalaciones directamente asignadas.

#### Scenario: Director regional consulta su región
- **WHEN** un director regional autorizado abre el resumen
- **THEN** el sistema muestra únicamente las instalaciones pertenecientes a su región asignada

#### Scenario: Director de instalación consulta sus asignaciones
- **WHEN** un director no regional autorizado abre el resumen
- **THEN** el sistema muestra únicamente las instalaciones que tiene directamente asignadas

#### Scenario: Personal del Palacio consulta todas las regiones
- **WHEN** un usuario autorizado del Palacio de los Deportes abre el resumen
- **THEN** el sistema muestra las instalaciones disponibles de todas las regiones

### Requirement: Organización regional por instalación
El sistema SHALL agrupar las instalaciones dentro de su región y SHALL mostrar cada instalación incluida en el alcance del usuario aun cuando tenga cero reportes para el período seleccionado. Para cada instalación SHALL mostrar las cantidades “Reportes”, “Finalizados”, “En proceso” y “Fuera de tiempo”.

#### Scenario: Instalación con reportes
- **WHEN** una instalación tiene reportes confirmados incluidos en el período consultado
- **THEN** el sistema muestra su nombre bajo la región correspondiente y presenta sus cuatro cantidades calculadas

#### Scenario: Instalación sin reportes
- **WHEN** una instalación está dentro del alcance del usuario pero no tiene reportes incluidos en el período consultado
- **THEN** el sistema conserva la instalación en su región y muestra cero en las cuatro cantidades

### Requirement: Fuente de reportes confirmados
El sistema SHALL calcular las métricas únicamente con reportes pertenecientes a informes de visita confirmados. Cada reporte SHALL atribuirse a la instalación enlazada por el informe de visita.

#### Scenario: Informe no confirmado
- **WHEN** existe un reporte dentro de un informe de visita no confirmado
- **THEN** el sistema no lo incluye en ninguna métrica del resumen

#### Scenario: Informe confirmado
- **WHEN** existe un reporte dentro de un informe de visita confirmado y coincide con el período consultado
- **THEN** el sistema lo incluye en las métricas de su instalación

### Requirement: Clasificación exclusiva de los reportes
El sistema SHALL clasificar cada reporte incluido en exactamente una de estas categorías: “Finalizado”, “Fuera de tiempo” o “En proceso”. Un reporte con estado `finalizada` SHALL clasificarse como “Finalizado”. Un reporte no finalizado cuya fecha efectiva de fin sea anterior al día local de la consulta SHALL clasificarse como “Fuera de tiempo”. Cualquier otro reporte no finalizado SHALL clasificarse como “En proceso”, incluidos los estados pendiente, en curso y en ejecución. La cantidad “Reportes” SHALL ser igual a la suma de las tres categorías.

#### Scenario: Reporte finalizado después de su fecha límite
- **WHEN** un reporte tiene estado `finalizada` y su fecha efectiva de fin ya pasó
- **THEN** el sistema lo cuenta como “Finalizado” y no como “Fuera de tiempo”

#### Scenario: Reporte no finalizado vencido
- **WHEN** un reporte no está finalizado y su fecha efectiva de fin es anterior al día local de la consulta
- **THEN** el sistema lo cuenta como “Fuera de tiempo” sin requerir que ese estado esté guardado

#### Scenario: Reporte vence el día de consulta
- **WHEN** un reporte no está finalizado y su fecha efectiva de fin coincide con el día local de la consulta
- **THEN** el sistema lo cuenta como “En proceso” y no como “Fuera de tiempo”

#### Scenario: Estado vencido guardado pero fecha futura
- **WHEN** un reporte no está finalizado, tiene guardado el estado `fuera de tiempo` y su fecha efectiva de fin no es anterior al día local de la consulta
- **THEN** el sistema lo cuenta como “En proceso” porque la clasificación se deriva de la fecha

#### Scenario: Totales consistentes
- **WHEN** el sistema presenta las métricas de una instalación
- **THEN** la cantidad de “Reportes” equivale a “Finalizados” más “En proceso” más “Fuera de tiempo”

### Requirement: Resolución de fechas efectivas
El sistema SHALL resolver las fechas efectivas con la misma precedencia del Cronograma: primero la fecha del reporte, después la fecha de la instalación visitada y por último la fecha del informe. Una fecha de fin que no pueda resolverse SHALL impedir clasificar el reporte como fuera de tiempo.

#### Scenario: Reporte con fechas propias
- **WHEN** un reporte define sus propias fechas de inicio y fin
- **THEN** el sistema utiliza esas fechas para el filtro temporal y el cálculo de vencimiento

#### Scenario: Reporte sin fecha de fin propia
- **WHEN** un reporte no define fecha de fin pero la instalación visitada sí la define
- **THEN** el sistema utiliza la fecha de fin de la instalación visitada

#### Scenario: Fecha de fin ausente en todos los niveles
- **WHEN** no existe una fecha de fin válida en el reporte, la instalación visitada ni el informe
- **THEN** el sistema no clasifica el reporte como fuera de tiempo

### Requirement: Filtro por año y mes
El sistema SHALL permitir seleccionar un año y un mes específico o “Todos los meses” del año seleccionado. Al elegir un mes, SHALL incluir los reportes cuyo intervalo efectivo se superponga al mes calendario; al elegir “Todos los meses”, SHALL incluir todos los reportes confirmados que pertenezcan al año seleccionado. La vista SHALL iniciar con el año y mes locales actuales.

#### Scenario: Consulta de un mes
- **WHEN** el usuario selecciona un año y un mes
- **THEN** el sistema incluye cada reporte cuyo intervalo efectivo tenga al menos un día dentro de ese mes

#### Scenario: Reporte atraviesa dos meses
- **WHEN** el intervalo efectivo de un reporte atraviesa el límite entre dos meses
- **THEN** el sistema incluye el reporte al consultar cualquiera de esos dos meses

#### Scenario: Consulta de todos los meses
- **WHEN** el usuario selecciona un año y “Todos los meses”
- **THEN** el sistema agrega los reportes confirmados cuyo intervalo efectivo se superpone con ese año

#### Scenario: Reporte sin inicio válido
- **WHEN** un reporte no tiene una fecha efectiva de inicio válida
- **THEN** el sistema lo excluye de los resultados filtrados por período y mantiene la interfaz operativa

### Requirement: Estados de carga, error y ausencia de datos
El sistema SHALL comunicar los estados de carga y error de las instalaciones o informes, y SHALL diferenciar un período sin reportes de un fallo de consulta.

#### Scenario: Datos en carga
- **WHEN** las instalaciones o los informes confirmados aún se están cargando
- **THEN** el sistema muestra un estado de carga sin presentar métricas parciales como definitivas

#### Scenario: Error de consulta
- **WHEN** falla la consulta de instalaciones o informes confirmados
- **THEN** el sistema muestra un mensaje de error y no representa el fallo como valores cero

#### Scenario: Período sin reportes
- **WHEN** las consultas concluyen correctamente y ninguna instalación tiene reportes en el período
- **THEN** el sistema muestra las instalaciones permitidas con métricas en cero y un estado informativo de ausencia de reportes

### Requirement: Navegación al Cronograma por instalación
El sistema SHALL permitir seleccionar una instalación del resumen regional y abrir el Cronograma de reportes con esa instalación preseleccionada. El Cronograma SHALL aceptar la selección únicamente cuando la instalación pertenezca al alcance autorizado del usuario. Esta navegación SHALL transferir solamente la instalación; el año y el mes SHALL conservar el comportamiento predeterminado del Cronograma.

#### Scenario: Navegación desde una instalación permitida
- **WHEN** el usuario selecciona una instalación mostrada en el resumen regional
- **THEN** el sistema abre `/home/visitas/cronograma` y preselecciona esa instalación

#### Scenario: Instalación inválida o fuera del alcance
- **WHEN** el Cronograma recibe un identificador de instalación inexistente o no autorizado para el usuario
- **THEN** el sistema ignora ese identificador y aplica su selección segura predeterminada

#### Scenario: Período predeterminado del Cronograma
- **WHEN** el usuario llega al Cronograma desde el resumen regional
- **THEN** el Cronograma mantiene sus valores predeterminados de año y mes sin heredarlos del resumen

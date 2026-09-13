## 1. Acceso y alcance compartido

- [x] 1.1 Incorporar en los helpers de acceso de Visitas una función de elegibilidad para el resumen regional (director, Palacio o `heroe`) y verificar con casos manuales que `admin`, coordinadores y usuarios ordinarios queden fuera si no cumplen esa elegibilidad.
- [x] 1.2 Crear un guard de ruta que combine la elegibilidad del resumen con el permiso `PAGE_PERMISSIONS.travelSchedule` y verificar que un acceso directo muestre la pantalla de falta de permiso a usuarios no autorizados.
- [x] 1.3 Agregar la opción “Resumen regional” al menú de Visitas con la misma combinación de permiso y elegibilidad, y verificar que su visibilidad coincida con la del guard para director, Palacio, `heroe`, `admin` y usuario ordinario.

## 2. Fechas, período y agregación

- [x] 2.1 Extraer o compartir con el Cronograma los helpers de fecha efectiva y superposición de períodos usando fechas locales, y verificar que el Cronograma mantenga su comportamiento y que un intervalo que atraviesa dos meses coincida con ambos.
- [x] 2.2 Implementar el helper puro de resumen que inicializa todas las instalaciones permitidas, recorre solo informes confirmados y produce total, finalizados, en proceso y fuera de tiempo por instalación; verificar contra los escenarios de categorías excluyentes y que el total sea igual a su suma.
- [x] 2.3 Implementar los límites para mes específico y “Todos los meses” del año, las opciones de año disponibles y el descarte seguro de intervalos sin inicio válido; verificar los resultados con mes actual, un mes histórico y un año completo.
- [x] 2.4 Exponer en la carga de instalaciones el estado de error necesario para distinguir fallo remoto de resultados vacíos, y verificar que los consumidores actuales sigan compilando.

## 3. Vista regional

- [x] 3.1 Crear la página de solo lectura del resumen regional con selectores de año y mes, estado inicial en el período local actual y memoización de instalaciones permitidas y métricas; verificar que cambiar filtros actualice los conteos sin nuevas operaciones de escritura.
- [x] 3.2 Presentar una sección tabular y adaptable por región con las columnas Instalación, Reportes, Finalizados, En proceso y Fuera de tiempo; verificar orden regional/alfabético, desplazamiento en pantalla estrecha e instalaciones sin reportes con ceros.
- [x] 3.3 Implementar esqueletos de carga, mensaje de error y aviso de período sin reportes sin ocultar las instalaciones permitidas; verificar visualmente los tres estados sin mostrar un error como métricas cero.
- [x] 3.4 Convertir el nombre de cada instalación en un enlace accesible hacia `/home/visitas/cronograma?instalacion=<id>`, transfiriendo únicamente el identificador de la instalación y verificando la navegación desde todas las secciones regionales.

## 4. Integración y validación

- [x] 4.1 Registrar `/home/visitas/resumen-regional` dentro del layout de Visitas y verificar navegación desde el menú, recarga directa y retorno correcto dentro de la aplicación.
- [x] 4.2 Ejecutar `npm run lint` y `npm run build`, corregir cualquier error introducido y verificar que ambos comandos finalicen correctamente.
- [x] 4.3 Probar manualmente la matriz de acceso y alcance con director de instalación, director regional, personal del Palacio, `admin`, usuario ordinario y `heroe`, verificando tanto el menú como la ruta y las instalaciones visibles.
- [x] 4.4 Probar manualmente reportes finalizados, no vencidos, vencidos, con vencimiento hoy, con estado `fuera de tiempo` y fecha futura, y con fechas heredadas; verificar que las métricas y filtros coincidan con la especificación.
- [x] 4.5 Hacer que el Cronograma lea el parámetro `instalacion` cuando estén disponibles las instalaciones autorizadas, lo valide contra `availableFacilities` y aplique la preselección una sola vez; verificar que un identificador ausente, inválido o fuera del alcance conserve la selección segura predeterminada.
- [x] 4.6 Verificar la navegación con una instalación permitida, una inexistente y una fuera del alcance, confirmar que el año y el mes mantengan sus valores predeterminados, y ejecutar lint sobre los archivos afectados y `npm run build` para detectar errores introducidos por la ampliación.

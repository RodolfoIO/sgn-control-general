# inventory-access-control Specification

## Purpose

Definir permisos independientes y controles de extremo a extremo para que el inventario solo sea visible y modificable por usuarios expresamente autorizados.

## Requirements

### Requirement: Registrar tres páginas de autorización independientes
El sistema SHALL registrar las páginas `bienes inventariables`, `vales de inventario` y `mantenimientos de bienes` con permisos independientes de visualización, edición y eliminación. La instalación inicial MUST NOT conceder esos permisos a ningún rol o área; el rol `heroe` SHALL conservar su excepción global existente.

#### Scenario: Usuario sin concesiones iniciales
- **WHEN** un usuario autenticado que no es `heroe` accede después del despliegue sin permisos asignados
- **THEN** el sistema no le concede acceso automático a ninguna página de Inventario, incluido el rol `admin`

#### Scenario: Excepción de heroe
- **WHEN** un usuario con rol `heroe` utiliza cualquier submódulo de Inventario
- **THEN** el sistema le reconoce permisos de visualización, edición y eliminación según la excepción global existente

#### Scenario: Permiso otorgado a una sola página
- **WHEN** un rol y área reciben permiso sobre una página de Inventario
- **THEN** esa concesión no habilita las otras dos páginas

### Requirement: Proteger navegación y rutas por permiso de visualización
El grupo “Inventario” SHALL aparecer en el menú cuando el usuario pueda visualizar al menos una de sus páginas, y cada opción SHALL aparecer únicamente con el permiso de su página. El encabezado visible del módulo SHALL identificarlo como “Control de bienes muebles y activos fijos”. El resumen `/home/inventario`, la búsqueda `/home/inventario/bienes` y el detalle `/home/inventario/bienes/:id` MUST requerir visualización de `bienes inventariables`; `/home/inventario/vales` MUST requerir visualización de `vales de inventario`; y `/home/inventario/mantenimientos` MUST requerir visualización de `mantenimientos de bienes`.

#### Scenario: Ocultar una opción sin permiso
- **WHEN** un usuario puede ver mantenimientos pero no bienes ni vales
- **THEN** el menú muestra el grupo Inventario y solo la opción de mantenimientos

#### Scenario: Acceso directo sin permiso
- **WHEN** un usuario navega directamente a una ruta de Inventario cuya página no puede visualizar
- **THEN** el sistema muestra la respuesta de acceso denegado y no carga los datos protegidos

#### Scenario: Acceder al resumen
- **WHEN** un usuario tiene permiso de visualización de `bienes inventariables`
- **THEN** puede abrir el resumen operativo del inventario

#### Scenario: Identificar el módulo
- **WHEN** un usuario autorizado abre cualquier ruta de Inventario
- **THEN** el encabezado muestra “Control de bienes muebles y activos fijos” sin cambiar las rutas ni las claves de autorización existentes

### Requirement: Autorizar cada acción con el permiso correspondiente
El sistema MUST comprobar permisos tanto en la interfaz como en el servidor. En bienes, edición SHALL habilitar altas y creación o edición de tipos, mientras eliminación SHALL habilitar activar o desactivar tipos. En vales, edición SHALL habilitar crear, modificar, confirmar, documentar y cerrar, mientras eliminación SHALL habilitar únicamente anular borradores. En mantenimientos, edición SHALL habilitar registrar y corregir trabajos; ningún permiso SHALL habilitar la eliminación física de mantenimientos, bienes, vales o movimientos.

#### Scenario: Usuario de solo lectura
- **WHEN** un usuario posee visualización pero no edición ni eliminación en una página
- **THEN** puede consultar sus datos pero no ve acciones de escritura y el servidor rechaza intentos equivalentes

#### Scenario: Editor de vales sin eliminación
- **WHEN** un usuario puede editar vales pero no eliminarlos
- **THEN** puede operar su ciclo de traslado y documentación, pero no puede anular un borrador

#### Scenario: Permiso de eliminación sobre mantenimientos
- **WHEN** un usuario tiene permiso de eliminación en `mantenimientos de bienes`
- **THEN** el sistema continúa impidiendo eliminar físicamente registros técnicos

### Requirement: Limitar la superficie de datos expuesta
Las tablas internas del inventario MUST estar protegidas con RLS y MUST NOT exponerse directamente al Data API. El acceso autenticado SHALL realizarse únicamente mediante vistas con seguridad de invocador y funciones públicas explícitamente concedidas, mientras el rol `anon` MUST carecer de privilegios sobre tablas, vistas y funciones del módulo.

#### Scenario: Consulta anónima
- **WHEN** una sesión `anon` intenta consultar una vista, ejecutar una función o acceder a una tabla del inventario
- **THEN** el sistema deniega la operación sin revelar datos

#### Scenario: Acceso directo autenticado a tablas
- **WHEN** un usuario autenticado intenta omitir las vistas o funciones y operar directamente sobre una tabla interna
- **THEN** los privilegios y RLS impiden el acceso no autorizado

#### Scenario: Consulta autorizada mediante vista
- **WHEN** un usuario autenticado con visualización consulta una vista pública del submódulo correspondiente
- **THEN** la vista aplica el contexto del invocador y devuelve únicamente datos autorizados con sus nombres relacionados

### Requirement: Aplicar los permisos vigentes en el servidor
Las políticas y funciones del inventario MUST resolver el perfil y los accesos vigentes del usuario mediante las fuentes de autorización de la aplicación y SHALL reconocer `heroe` como excepción. Una acción denegada MUST fallar de forma íntegra aunque el cliente oculte incorrectamente sus controles.

#### Scenario: Revocar un permiso durante una sesión
- **WHEN** un permiso se revoca antes de que el usuario ejecute una operación protegida
- **THEN** la comprobación del servidor utiliza el acceso vigente y rechaza la operación

#### Scenario: Invocar una función sin permiso de edición
- **WHEN** un lector autenticado llama directamente a una función de escritura
- **THEN** el sistema rechaza la llamada y no deja cambios parciales

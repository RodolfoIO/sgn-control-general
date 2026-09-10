# inventory-voucher-data-model Specification

## Purpose

Normalizar la persistencia de los vales de inventario para que cada cabecera identifique una única entrega emisor–receptor y cada detalle represente solamente la pertenencia de un bien al vale.

## Requirements

### Requirement: La cabecera identifica al emisor y al receptor
Cada vale de traslado MUST conservar en su cabecera un emisor y un receptor obligatorios, junto con la instalación de origen y la instalación de destino aplicables a la entrega. El emisor y el receptor MUST ser distintos y la cabecera SHALL ser la única fuente de esos datos para todos los bienes del vale.

#### Scenario: Crear un vale con partes válidas
- **WHEN** un usuario autorizado crea un vale con emisor, receptor e instalaciones válidos y distintos
- **THEN** el sistema guarda ambos extremos de la entrega una sola vez en la cabecera del vale

#### Scenario: Intentar usar la misma persona en ambos extremos
- **WHEN** se intenta guardar un vale cuyo emisor y receptor son el mismo colaborador
- **THEN** el sistema rechaza el vale sin persistir una cabecera ambigua

### Requirement: La composición vale–bien es una relación pura
La relación persistente entre vales y bienes MUST contener exclusivamente `vale_id` y `bien_id`. El par MUST ser único, ambos valores MUST referenciar registros existentes y no se SHALL almacenar en el detalle emisor, receptor, instalaciones, marcas de tiempo ni ningún otro atributo del traslado.

#### Scenario: Inspeccionar la estructura de la relación
- **WHEN** se consulta la definición de la relación vale–bien después de aplicar el cambio
- **THEN** las únicas columnas disponibles son `vale_id` y `bien_id`, que forman su clave primaria compuesta y mantienen integridad referencial

#### Scenario: Intentar repetir un bien dentro del mismo vale
- **WHEN** se intenta asociar por segunda vez el mismo `bien_id` al mismo `vale_id`
- **THEN** el sistema rechaza la relación duplicada

### Requirement: Los bienes son coherentes con la cabecera
Al crear o editar un borrador, el sistema MUST comprobar que todos sus bienes pertenecen al emisor y a la instalación de origen guardados en la cabecera. Al confirmar, el sistema MUST volver a comparar bajo bloqueo el estado vigente de cada bien contra esa cabecera y SHALL abortar toda la operación si algún origen cambió.

#### Scenario: Guardar bienes del emisor
- **WHEN** todos los bienes seleccionados pertenecen actualmente al emisor y a la instalación de origen de la cabecera
- **THEN** el sistema guarda solamente los pares vale–bien sin copiar los datos de origen en el detalle

#### Scenario: Confirmar un borrador cuyo bien cambió de origen
- **WHEN** el responsable o la instalación vigente de uno de los bienes ya no coincide con la cabecera del vale al momento de confirmar
- **THEN** el sistema rechaza el traslado completo y conserva el vale como borrador sin actualizar ningún bien

### Requirement: La normalización preserva los datos válidos
La migración MUST preservar cada vale y cada asociación vale–bien existente. Antes de eliminar datos duplicados, MUST comprobar que cada vale tiene un único emisor y una única instalación de origen derivables de sus detalles; si no puede demostrarlo, SHALL abortar sin aplicar parcialmente el nuevo modelo.

#### Scenario: Migrar un vale con origen uniforme
- **WHEN** todos los detalles de un vale existente contienen el mismo emisor y la misma instalación de origen
- **THEN** el sistema conserva esos valores en la cabecera, mantiene todos los pares vale–bien y elimina las columnas adicionales del detalle

#### Scenario: Detectar un vale con orígenes inconsistentes
- **WHEN** los detalles de un vale existente contienen más de un emisor o instalación de origen, o no permiten determinar un origen
- **THEN** la migración falla de forma atómica con un error accionable y deja intacto el modelo anterior

### Requirement: Las consultas resuelven el historial desde la cabecera
Las consultas y reportes de vales y traslados SHALL obtener el emisor, el receptor y sus instalaciones desde la cabecera enlazada, mientras la relación vale–bien se utilizará solamente para identificar los bienes incluidos. La normalización MUST conservar los resultados funcionales y permisos existentes para usuarios autorizados.

#### Scenario: Consultar el detalle de un vale normalizado
- **WHEN** un usuario autorizado abre un vale con uno o varios bienes
- **THEN** el sistema muestra el emisor, receptor, instalaciones y bienes correctos sin depender de atributos duplicados en la relación vale–bien

#### Scenario: Consultar el historial de un bien
- **WHEN** un usuario autorizado consulta los traslados históricos de un bien
- **THEN** cada movimiento identifica sus partes y ubicaciones mediante la cabecera del vale asociado

### Requirement: Registrar la fecha de entrega a Inventario
Cada vale de traslado SHALL conservar en su cabecera la fecha opcional `fecha_entrega_inventario`. El sistema MUST permitir registrarla desde el frontend para un vale trasladado solamente después de la recepción física, MUST exigir que no sea anterior a esa recepción y MUST requerirla para cerrar el vale. Las RPC, vistas y respuestas del cliente SHALL utilizar exclusivamente el nuevo nombre del hito.

#### Scenario: Registrar la entrega a Inventario
- **WHEN** un usuario autorizado selecciona en el frontend una fecha igual o posterior a la recepción física y guarda el seguimiento documental
- **THEN** el sistema persiste `fecha_entrega_inventario` en la cabecera y muestra el mismo valor al volver a consultar el vale

#### Scenario: Fecha de entrega anterior a la recepción
- **WHEN** el usuario intenta registrar una fecha de entrega a Inventario anterior a la recepción física o sin haber registrado esa recepción
- **THEN** el sistema rechaza la actualización tanto en la validación del frontend como en Supabase

#### Scenario: Cerrar sin entrega a Inventario
- **WHEN** el usuario intenta cerrar un vale trasladado sin `fecha_entrega_inventario`
- **THEN** el sistema rechaza el cierre por documentación incompleta

#### Scenario: Migrar el nombre anterior
- **WHEN** un vale existente contiene un valor en `fecha_entrega_compras`
- **THEN** la migración conserva ese valor bajo `fecha_entrega_inventario` y elimina el nombre anterior

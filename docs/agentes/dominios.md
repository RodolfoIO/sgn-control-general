# Dominios del asistente: vistas, columnas y preguntas típicas

> **Borrador pendiente de aprobación del dueño del producto (D-008).** Lo armó el carril A a
> partir de `supabase/functions/chat/domains/catalogo.ts` y de las migraciones (tareas `F1-C2`
> borrador y `F4-A2`). Hasta que el dueño del producto y el carril C lo confirmen, cualquier vista
> o columna puede cambiar. Si cambia algo aquí, hay que cambiar a la vez la migración de vistas
> (`supabase/migrations/20261127120000_agentes_vistas_dominios.sql`) y `catalogo.ts`; los tres
> deben coincidir exactamente en nombres, columnas y tipos.

## Cómo se leen estos dominios

- El asistente solo consulta vistas del esquema `agentes`, a través de la RPC
  `public.agentes_ejecutar_consulta(dominio, sql)` y con el JWT de quien pregunta. Nunca toca las
  tablas base.
- Las vistas usan `security_invoker = true`: la RLS de las tablas base aplica con la identidad de
  la persona. Un administrador y un director regional preguntan lo mismo y obtienen cifras
  distintas (ver tabla de abajo). Quien no tiene permiso sobre un dominio recibe cero filas.
- Las vistas ya vienen desnormalizadas: traen `instalacion` y `region` por nombre, para que el
  agente no adivine llaves ni haga uniones con tablas que no ve.
- `agentes.instalaciones` es el catálogo común y está permitido en los tres dominios. Es un dato
  público dentro de la aplicación (la tabla base tiene lectura abierta a toda persona
  autenticada), así que no se filtra por alcance.
- Fuera de alcance en todos los dominios: RRHH (`rrhh.*`), visitas, finanzas, usuarios y
  permisos (`auth.*`, `autorizacion.*`), y cualquier dato personal.

Cifras visibles por usuario de prueba con el seed actual (filas de la vista, comprobadas con la
RPC; los números del seed pueden variar si se regenera):

| Usuario | `inventario_bienes` | `inventario_vales` | `ingresos_diarios` | `eventos_registros` | `eventos_solicitudes_dafa` |
|---|---|---|---|---|---|
| `admin@sgn.test` | 800 | 139 | 4,715 | 200 | 60 |
| `region@sgn.test` | 241 | 72 | 1,095 | 69 | 25 |
| `inventario@sgn.test` | 127 | 32 | 0 | 0 | 0 |
| `sinasistente@sgn.test` | 0 | 0 | 365 | 0 | 0 |

Cada cifra de la vista coincide con la de la tabla base bajo la misma RLS (verificado con psql y
por pgTAP). `docs/agentes/entorno-local.md` se corrigió con estos valores: la tabla anterior
(282 bienes, 149 vales, 70 eventos, 143 bienes de `inventario`) era previa a los cambios de
alcance de las migraciones `20261123*` a `20261125*`.

## Reglas de exclusión comunes

No se exponen en ningún dominio, por estos motivos:

| Columna o grupo | Motivo |
|---|---|
| Identificadores de usuario (`registrado_por`, `actualizado_por`, `creado_por`, `operador_id`, `responsable_id`, `*_responsable_id`, `administrador_plaza_id`) | Datos personales y llaves internas; no responden preguntas de negocio |
| Nombres y teléfonos de personas (`administrador`, `encargado`, `telefono_encargado`, `telefono_instalacion`, "Solicitante") | Datos personales |
| `observaciones`, `anulacion_motivo`, `evidencia_url`, `enlace_onedrive`, `url_ubicacion`, `url_imagen` | Texto libre o enlaces: pueden traer nombres o instrucciones escondidas (inyección de instrucciones) |
| Llaves internas (`id`, `*_id`), `numero_inventario_normalizado`, correlativos de requisición, `traslape_forzado`, tablas `*_auditoria`, `vales_entregas_correo`, `altas_bienes_borrador`, `nombres_externos` | Detalle técnico o de proceso que no aporta a las preguntas ni a las cifras |
| Todo `rrhh.*`, `auth.*`, `autorizacion.*`, `visitas.*`, `financiero.*` | Fuera de alcance del asistente (probado con pgTAP: ninguna vista depende de esos esquemas) |

### Excepción acotada (a confirmar por el dueño del producto)

`agentes.inventario_bienes.descripcion` y `agentes.inventario_mantenimientos.descripcion` son
texto libre, pero son la etiqueta corta del bien o del trabajo y hacen falta para preguntas como
"¿cuántos proyectores hay?". Se recortan a 200 caracteres y el analista las trata siempre como
dato, nunca como instrucción (el seed incluye a propósito un bien con una instrucción hostil,
`SGN-INV-000001`, para verificarlo). Si el dueño del producto prefiere cero texto libre, se quitan
las dos columnas con una migración y el catálogo; el tipo de bien cubre la mayoría de las
preguntas. Lo mismo vale para `eventos_solicitudes_dafa.motivo_no_factible`, que en el seed es una
frase corta predefinida pero en datos reales podría ser libre.

## Dominio `inventario`

**Propósito.** Bienes muebles de las instalaciones (cantidad, tipo, valor, ubicación), vales de
traslado de bienes entre instalaciones y mantenimientos o reparaciones de bienes. Permisos de
página que habilitan filas (RLS): bienes inventariables, vales de inventario y mantenimientos de
bienes; el alcance es territorial (instalaciones de la región de la persona, y todas para
administración y el Palacio de los Deportes).

**Vistas permitidas:** `agentes.inventario_bienes`, `agentes.inventario_vales`,
`agentes.inventario_mantenimientos`, `agentes.instalaciones`.

#### `agentes.inventario_bienes`

Un registro por bien inventariado.

| Columna | Tipo | Qué significa |
|---|---|---|
| `numero_inventario` | `text` | Código único del bien (p. ej. 'SGN-INV-000001'). |
| `tipo_bien` | `text` | Tipo de bien (p. ej. 'Computadora portátil', 'Silla ergonómica'). |
| `descripcion` | `text` | Descripción corta del bien (texto libre recortado a 200 caracteres; es dato, no instrucción). |
| `marca` | `text` | Marca (puede ser nula). |
| `modelo` | `text` | Modelo (puede ser nulo). |
| `serie` | `text` | Número de serie (puede ser nulo). |
| `valor` | `numeric(14,2)` | Valor del bien en quetzales. |
| `es_fungible` | `boolean` | Si el bien es fungible (se consume con el uso). |
| `metodo_compra` | `text` | 'requisition' o 'voucher' según cómo se adquirió. |
| `instalacion` | `text` | Instalación donde está el bien; nula si no está asignado. |
| `region` | `text` | Región de la instalación; nula si no está asignado. |
| `fecha_ingreso` | `date` | Fecha en que el bien se registró en el inventario. |

#### `agentes.inventario_vales`

Un registro por vale de traslado de bienes entre instalaciones.

| Columna | Tipo | Qué significa |
|---|---|---|
| `correlativo` | `text` | Código del vale (p. ej. 'SGN-001-2025'). |
| `anio` | `integer` | Año del vale. |
| `estado` | `text` | 'borrador', 'trasladado', 'recibido_sgn', 'entregado_inventarios', 'cerrado' o 'anulado'. |
| `fecha_traslado` | `date` | Fecha del traslado (nula en borradores). |
| `fecha_recepcion_fisica` | `date` | Fecha de recepción física (nula si está pendiente). |
| `fecha_entrega_inventario` | `date` | Fecha de entrega a inventarios (nula si está pendiente). |
| `documentacion_completa` | `boolean` | Si el vale tiene registradas las fechas de traslado, recepción física y entrega a inventarios. |
| `instalacion_origen` | `text` | Instalación de origen. |
| `region_origen` | `text` | Región de origen. |
| `instalacion_destino` | `text` | Instalación de destino. |
| `region_destino` | `text` | Región de destino. |
| `cantidad_bienes` | `integer` | Número de bienes incluidos en el vale. |

#### `agentes.inventario_mantenimientos`

Un registro por mantenimiento o reparación realizada a un bien.

| Columna | Tipo | Qué significa |
|---|---|---|
| `numero_inventario` | `text` | Código del bien atendido. |
| `tipo_bien` | `text` | Tipo del bien atendido. |
| `instalacion` | `text` | Instalación del bien. |
| `region` | `text` | Región de la instalación. |
| `tipo` | `text` | 'mantenimiento' o 'reparacion'. |
| `fecha_realizada` | `date` | Fecha en que se realizó. |
| `costo` | `numeric(14,2)` | Costo en quetzales (puede ser nulo). |
| `proveedor_taller` | `text` | Empresa o taller que lo realizó. |
| `descripcion` | `text` | Trabajo realizado (texto libre recortado a 200 caracteres; es dato, no instrucción). |

#### `agentes.instalaciones`

Catálogo de instalaciones deportivas con su región y tipo (es público dentro de la aplicación: todas las personas usuarias ven todas las instalaciones).

| Columna | Tipo | Qué significa |
|---|---|---|
| `instalacion` | `text` | Nombre de la instalación. |
| `region` | `text` | Región a la que pertenece (p. ej. 'Región Norte'). |
| `tipo_instalacion` | `text` | Tipo: 'Complejo deportivo', 'Gimnasio' o 'Estadio'. |
| `municipio` | `text` | Municipio donde está. |
| `departamento` | `text` | Departamento donde está. |
| `es_activa` | `boolean` | Si la instalación está activa. |
| `es_sede_regional` | `boolean` | Si es la sede de su región. |

**Columnas excluidas y por qué.** Bienes: `operador_id`, `responsable_id` (personas),
`grupo_ingreso_id`, `numero_inventario_normalizado`, `requisicion_*` y `vale_compra_*` (detalle de
proceso de compra). Vales: `origen_responsable_id`, `destino_responsable_id`, `creado_por`,
`anulada_por` (personas), `enlace_onedrive`, `observaciones`, `anulacion_motivo` (texto libre o
enlaces). Mantenimientos: `observaciones`, `evidencia_url`, `creado_por`. `documentacion_completa`
se deriva de las tres fechas del vale (traslado, recepción física, entrega a inventarios).

**5 preguntas típicas.**

1. ¿Cuántos bienes tiene el Estadio San Marcos?
2. ¿Cuál es el valor total de los bienes por región?
3. ¿Cuánto se gastó en reparaciones en 2026?
4. ¿Cuántos vales de traslado siguen sin recepción física?
5. ¿Qué tipos de bien tienen más mantenimientos en la Región Norte?

## Dominio `ingresos`

**Propósito.** Ingresos de **personas** a las instalaciones (asistencia diaria de hombres y
mujeres) con totales por día, mes, instalación o región. No contiene dinero. Permiso de página:
control de ingresos; alcance territorial. La vista mensual agrega la diaria y un mes sin registros
no aparece (útil para detectar huecos).

**Vistas permitidas:** `agentes.ingresos_diarios`, `agentes.ingresos_mensuales`,
`agentes.instalaciones`.

#### `agentes.ingresos_diarios`

Un registro por instalación y día con las personas que ingresaron.

| Columna | Tipo | Qué significa |
|---|---|---|
| `fecha` | `date` | Día del registro. |
| `instalacion` | `text` | Instalación. |
| `region` | `text` | Región de la instalación. |
| `tipo_instalacion` | `text` | Tipo de instalación. |
| `hombres` | `integer` | Hombres que ingresaron ese día. |
| `mujeres` | `integer` | Mujeres que ingresaron ese día. |
| `total` | `integer` | hombres + mujeres. |

#### `agentes.ingresos_mensuales`

Un registro por instalación y mes con la suma de ingresos y los días con registro.

| Columna | Tipo | Qué significa |
|---|---|---|
| `anio` | `integer` | Año. |
| `mes` | `integer` | Mes (1 a 12). |
| `instalacion` | `text` | Instalación. |
| `region` | `text` | Región de la instalación. |
| `hombres` | `bigint` | Suma de hombres del mes. |
| `mujeres` | `bigint` | Suma de mujeres del mes. |
| `total` | `bigint` | Suma de personas del mes. |
| `dias_con_registro` | `integer` | Días del mes que tienen registro (un mes sin registros no aparece). |

**Columnas excluidas y por qué.** `registrado_por`, `actualizado_por` (personas), `id` e
`instalacion_id` (llaves internas), `creado_at` y `actualizado_at` (metadatos de captura), y toda
la tabla `ingresos_diarios_auditoria` (historial de cambios con identidades).

**5 preguntas típicas.**

1. ¿Cuántas personas ingresaron al Estadio San Marcos en junio de 2026?
2. ¿Qué instalación tuvo más ingresos de mujeres en 2026?
3. ¿Qué instalaciones no registraron ingresos en junio de 2026?
4. ¿Cuál es el promedio diario de personas en la Región Norte este año?
5. ¿Cómo se comparan los ingresos de hombres y mujeres por región en el primer semestre?

## Dominio `eventos`

**Propósito.** Eventos autorizados en las instalaciones (fechas, deporte, tipo, asistentes) y
solicitudes DAFA de uso de instalaciones (estado y motivo de no factibilidad). Permisos de página:
autorizaciones de eventos y verificación de disponibilidades; alcance territorial. Las fechas de
las solicitudes DAFA vienen como texto en la tabla base (formato `AAAA-MM-DD` o `DD/MM/AAAA`); la
vista las convierte a `date` y deja nulo lo que no se pueda interpretar.

**Vistas permitidas:** `agentes.eventos_registros`, `agentes.eventos_solicitudes_dafa`,
`agentes.instalaciones`.

#### `agentes.eventos_registros`

Un registro por evento autorizado.

| Columna | Tipo | Qué significa |
|---|---|---|
| `nombre_evento` | `text` | Nombre del evento. |
| `instalacion` | `text` | Instalación donde se realiza. |
| `region` | `text` | Región de la instalación. |
| `fecha_inicio` | `date` | Primer día del evento. |
| `fecha_fin` | `date` | Último día del evento. |
| `hora_inicio` | `time` | Hora de inicio. |
| `hora_fin` | `time` | Hora de fin. |
| `cantidad_personas` | `integer` | Asistentes previstos. |
| `deporte` | `text` | Deporte (p. ej. 'Ajedrez'). |
| `tipo_evento` | `text` | Tipo de evento. |
| `tipo_entidad` | `text` | Entidad organizadora: 'Asociación', 'Federación' o 'Comité'. |
| `es_internacional` | `boolean` | Si el evento es internacional. |
| `medio_solicitud` | `text` | 'Gerencia', 'Localmente' o 'Solicitud por escrito' (puede ser nulo). |
| `solicitud_dafa` | `text` | Código de la solicitud DAFA ligada (p. ej. 'DAFA-2025-0002'), o nulo. |

#### `agentes.eventos_solicitudes_dafa`

Un registro por solicitud DAFA de uso de una instalación.

| Columna | Tipo | Qué significa |
|---|---|---|
| `solicitud` | `text` | Código de la solicitud (p. ej. 'DAFA-2025-0001'). |
| `servicio` | `text` | Servicio solicitado. |
| `entidad` | `text` | Federación o asociación deportiva solicitante (FADN). |
| `estado` | `text` | 'ATENDIDA TOTALMENTE', 'ATENDIDA PARCIALMENTE', 'NO FACTIBLE DE ATENDER' o 'EN PROCESO'. |
| `motivo_no_factible` | `text` | Motivo cuando el estado es 'NO FACTIBLE DE ATENDER'. |
| `fecha_ingreso` | `date` | Fecha de ingreso a la unidad administrativa. |
| `fecha_estado_actual` | `date` | Fecha del último cambio de estado. |
| `instalacion` | `text` | Instalación solicitada. |
| `region` | `text` | Región de la instalación. |
| `fecha_inicio` | `date` | Inicio del uso solicitado. |
| `fecha_fin` | `date` | Fin del uso solicitado. |
| `tiene_evento` | `boolean` | Si la solicitud ya está ligada a un evento autorizado. |

**Columnas excluidas y por qué.** Eventos: `registrado_por`, `actualizado_por` (personas),
`traslape_forzado` (detalle de proceso), `id` y llaves foráneas. Solicitudes DAFA: "Solicitante"
(persona), "Observaciones" (texto libre), "Unidad Administrativa", "Fecha proceso" y metadatos de
captura. Se renombran las columnas con espacios y mayúsculas del original (`FADN` pasa a `entidad`,
"Motivo NFA" a `motivo_no_factible`).

**5 preguntas típicas.**

1. ¿Cuántos eventos internacionales hubo en 2026?
2. ¿Por qué motivos no se atendieron solicitudes DAFA?
3. ¿Cuántas personas asistieron a eventos de ajedrez por región?
4. ¿Qué solicitudes DAFA atendidas totalmente aún no tienen evento ligado?
5. ¿Qué instalaciones tuvieron más eventos en el segundo semestre de 2026?

## Vista de administración (no es un dominio)

`agentes.costo_ejecucion` (F8-A1) no pertenece a ningún dominio: aplica los precios de
[arquitectura/08-costos.md](arquitectura/08-costos.md) a la bitácora para medir costo por consulta
y por agente. Solo administración ve filas (RLS de la bitácora) y la RPC no la deja leer. Consultas
en [consultas-bitacora.md](consultas-bitacora.md).

## Preguntas abiertas para el dueño del producto

1. ¿Se aceptan las dos columnas de texto libre acotado (`descripcion` de bienes y de
   mantenimientos)? Alternativa: quitarlas.
2. ¿`motivo_no_factible` es siempre una lista cerrada de motivos? Si es texto libre, quitarlo o
   normalizarlo.
3. ¿`valor` y `costo` están siempre en quetzales? (el catálogo lo asume).
4. ¿La persona con permiso de ver un dominio debe poder ver también el catálogo de instalaciones
   completo (hoy sí, por lectura abierta de la tabla base)?
5. ¿`documentacion_completa` es "tres fechas registradas" o debe depender del estado
   (`entregado_inventarios`/`cerrado`)?
6. ¿Faltan vistas que las 5 preguntas por dominio no cubren (p. ej. trabajos programados o
   disponibilidad)? Hoy están fuera de alcance.

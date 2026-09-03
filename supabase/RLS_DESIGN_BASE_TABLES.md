# Diseño de RLS para tablas base y vistas invocadoras

## Objetivo y límites

Este diseño permite convertir `public.vw_acceso_paginas`, `public.vw_perfil`,
`public.vw_colaboradores` y `public.vw_instalaciones_deportivas` a
`security_invoker = true`, y habilitar RLS en las tablas de visitas, sin usar
`SECURITY DEFINER` ni grants de lectura sin filtro.

No se implementa en este documento. La migración debe seguir este diseño en
fases y validarse con usuarios de cada ámbito. Los permisos del cliente son una
ayuda de interfaz, no una fuente de autorización.

## Principios

- `anon` no recibe `USAGE` ni privilegios sobre estos esquemas o tablas.
- A `authenticated` se le concede sólo la operación que usa la aplicación.
  Un `GRANT SELECT` sobre una tabla base siempre va acompañado de RLS.
- Las políticas nunca consultan las cuatro vistas ni una política de la misma
  tabla. Eso evita recursión y hace que `security_invoker` sea viable.
- Las funciones auxiliares son `SECURITY INVOKER`, con `SET search_path = ''`,
  no escriben datos y se conceden sólo a `authenticated`.
- Las tablas de configuración (`roles`, `areas`, `paginas`) son de sólo lectura
  para sesiones autenticadas; sus cambios se hacen por migración o backend.

## Raíz de identidad y autorización

`autorizacion.perfil` es la raíz: una sesión puede leer solamente la fila cuyo
`user_id = (select auth.uid())`. No se debe consultar `perfil` desde una
política de `perfil`, pues sería recursivo.

Las modificaciones de `perfil` se mantienen fuera del cliente (Edge Function
con credenciales de servidor o administración SQL). Si se necesitara hacerlas
desde la API, se debe añadir una reclamación de `app_metadata` administrada por
servidor; no usar `user_metadata`.

La siguiente función es el único predicado compartido para permisos por página.
Es un boceto SQL de la implementación; no salta RLS:

```sql
create function autorizacion.tiene_permiso_actual(p_pagina text, p_accion text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(exists (
    select 1
    from autorizacion.perfil perfil
    join autorizacion.roles rol on rol.id = perfil.rol_id
    left join autorizacion.acceso_paginas acceso
      on acceso.rol_id = perfil.rol_id
     and acceso.area_id is not distinct from perfil.area_id
    left join public.paginas pagina on pagina.id = acceso.pagina_id
    where perfil.user_id = (select auth.uid())
      and (
        lower(rol.rol) = 'heroe'
        or (
          pagina.nombre = p_pagina
          and case p_accion
            when 'ver' then acceso.permiso_ver
            when 'editar' then acceso.permiso_editar
            when 'eliminar' then acceso.permiso_eliminar
            else false
          end
        )
      )
  ), false);
$$;
```

Para que esta función no sea recursiva, la política `SELECT` de
`autorizacion.acceso_paginas` debe permitir sólo la fila que coincide con el
rol/área del perfil actual, o el rol `heroe`; esta política puede consultar
`perfil` (sólo la fila propia) y `roles`, pero no `acceso_paginas` ni la
función. El equipo debe confirmar si el rol textual `heroe` es el administrador
global real; si no, se sustituye por una reclamación de `app_metadata`.

## Ámbitos de instalaciones

El filtrado actual de colaboradores por instalación y región sucede sólo en
React. Para hacerlo exigible en RLS, se debe crear una relación administrada por
servidor:

```text
autorizacion.usuario_instalacion_acceso
  (user_id uuid, instalacion_id uuid, puede_ver_personal boolean,
   puede_editar_personal boolean, primary key (user_id, instalacion_id))
```

RLS de esta tabla: cada usuario sólo ve sus propias filas; las modificaciones
son de backend. Un usuario global (`heroe`) no requiere filas. Antes de crearla
hay que migrar los ámbitos existentes desde la asignación de plaza/región y
validarlos con negocio. Sin esta relación no es seguro convertir el filtro del
cliente en una política de base de datos.

## Matriz de acceso propuesta

| Grupo de tablas | Lectura `authenticated` | Escritura `authenticated` | Regla RLS |
| --- | --- | --- | --- |
| `autorizacion.perfil` | Sólo perfil propio | Ninguna; backend | `user_id = auth.uid()` |
| `autorizacion.roles`, `autorizacion.areas`, `public.paginas` | Usuarios con perfil | Ninguna; backend/migración | Existe perfil propio |
| `autorizacion.acceso_paginas` | Permisos de rol/área propios; todo para `heroe` | Sólo `heroe` | Perfil propio coincide con `rol_id`/`area_id`; `heroe` para gestión |
| `infraestructura.instalaciones_deportivas`, `regiones`, `tipos_instalacion`, `nombres_externos` | Usuarios con perfil | Según página de instalaciones; no se infiere aquí | Perfil propio para catálogo interno; edición exige permiso por página |
| `rrhh.colaboradores`, `contacto`, `contacto_emergencia`, `hijos_colaborador`, `informacion_academica` | Propio colaborador o ámbito personal autorizado | Propio sólo si negocio lo autoriza; si no, permiso `colaboradores:editar` y ámbito | La fila pertenece al colaborador propio o a una instalación en `usuario_instalacion_acceso`; `heroe` global |
| `rrhh.colaborador_plaza`, `plazas`, `puestos`, `renglones` | Ámbito personal autorizado y lo necesario para sus vistas | Permisos `plazas`/`puestos` por operación y ámbito | Mismo ámbito; `puestos` y `renglones` pueden ser catálogos de lectura para quien tenga `plazas:ver` |
| `visitas.informes` | Propios, o `informes de visita:ver` dentro del ámbito definido | Crear sólo con `colaborador_id` propio; actualizar/confirmar requiere dueño o permiso `editar` | `colaborador_id` corresponde al perfil propio o permiso más ámbito |
| `visitas.informe_instalaciones` | Derivado de un informe visible | Crear/editar/eliminar si el informe padre es editable | Existe informe visible/editable del padre |
| `visitas.reportes` | Derivado de instalación de informe visible | Crear/editar/eliminar si el informe padre es editable | Existe instalación de informe cuyo padre es editable |

La decisión pendiente más importante es si el directorio general puede exponer
datos sensibles (DPI, NIT, contacto personal, hijos y educación) a cualquier
usuario con `colaboradores:ver`. La recomendación es separar el directorio
público interno (nombre, puesto, instalación y teléfono institucional) de los
detalles de expediente, y reservar estos últimos a `colaboradores:ver` más
ámbito. La vista actual `vw_colaboradores` mezcla ambos; conservarla como está
implica aplicar la regla más restrictiva a toda la vista.

## Políticas de visitas

Primero se habilita RLS y se revocan privilegios de cliente; luego se concede el
conjunto mínimo para la API actual:

```text
informes:                 SELECT, INSERT, UPDATE
informe_instalaciones:    SELECT, INSERT, DELETE
reportes:                 SELECT, INSERT, UPDATE, DELETE
```

Cada operación recibe una política separada. Las políticas de hijos no usan
vistas; consultan las tablas padre, que ya tienen `SELECT` y RLS coherente. Por
ejemplo, la eliminación de un reporte se expresa como `EXISTS` sobre
`visitas.informe_instalaciones` y `visitas.informes`, comprobando la propiedad
o `autorizacion.tiene_permiso_actual('informes de visita', 'eliminar')`. La
política de `UPDATE` debe incluir el mismo predicado en `USING` y `WITH CHECK`.

La aplicación actual inserta `colaborador_id` desde el navegador. La política
de `INSERT` debe exigir que sea el `colaborador_id` del perfil actual, salvo un
permiso explícito de creación delegada. No se debe confiar en el identificador
enviado por el cliente.

## Orden de migración

1. Crear y poblar `usuario_instalacion_acceso`; revisar con responsables de
   personal y visitas.
2. Aplicar grants, RLS y políticas de las tablas raíz de autorización:
   `perfil`, `roles`, `areas`, `paginas`, `acceso_paginas`.
3. Crear las funciones invocadoras y pruebas de permiso por página.
4. Aplicar RLS a infraestructura y RRHH, empezando por catálogos y después las
   tablas de expediente. Añadir los grants mínimos de `SELECT` necesarios para
   que las vistas invocadoras evalúen sus dependencias.
5. Aplicar RLS y políticas de las tres tablas de visitas, incluidos los grants
   de lectura requeridos por las políticas padre/hijo.
6. Convertir las cuatro vistas heredadas con `ALTER VIEW ... SET
   (security_invoker = true)` y conservar sus grants `SELECT` actuales.
7. Revocar privilegios sobrantes, ejecutar advisors y probar cada operación.

## Pruebas obligatorias

Preparar datos efímeros para: usuario sin perfil, colaborador propio, usuario
con permiso de página y ámbito de una instalación, usuario con el mismo permiso
pero sin ámbito, y `heroe`. Para cada uno comprobar `SELECT`, `INSERT`,
`UPDATE` y `DELETE` permitidos y denegados, además de cada una de las cuatro
vistas. La ausencia de filas no es una prueba de autorización: las pruebas
deben usar JWT de prueba (`request.jwt.claim.sub`) y filas de ambos ámbitos.

Después de aplicar cada fase ejecutar:

```text
npx supabase db lint --local --schema public,visitas --level warning --fail-on error
npx supabase db advisors --local --type security --level warn --output-format json
```

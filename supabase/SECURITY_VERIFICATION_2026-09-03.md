# Verificación de hallazgos de seguridad heredados

Fecha: 2026-09-03

## Estado inicial

Se ejecutó, antes de cualquier modificación:

```text
npx supabase db advisors --local --type security --level warn --output-format json
```

El comando devolvió seis errores: `policy_exists_rls_disabled` para
`visitas.informe_instalaciones` y `visitas.reportes`; y
`security_definer_view` para `public.vw_instalaciones_deportivas`,
`public.vw_acceso_paginas`, `public.vw_perfil` y `public.vw_colaboradores`.

## Resultado de la corrección de RLS

Se creó mediante `npx supabase migration new enable_visit_tables_rls` una
migración provisional que solo habilitaba RLS en las dos tablas. Se aplicó en
la base local para validarla y se retiró antes de finalizar: habría provocado
una regresión funcional.

Aunque se conservaron las políticas `delete_own_visit_facilities` y
`delete_own_visit_reports`, ambas consultan `visitas.informes`. El rol
`authenticated` solo tenía `DELETE` en las dos tablas objetivo y no tiene
`SELECT` en `visitas.informes`, que tampoco tiene RLS. Con RLS habilitado, una
operación representativa del rol falla durante la evaluación de la política:

```text
ERROR: permission denied for table informes
HINT: Grant the required privileges to the current role with:
GRANT SELECT ON visitas.informes TO authenticated;
```

Conceder ese permiso dejaría a `authenticated` leer directamente una tabla de
visitas sin RLS. No se hizo. Tampoco se dejaron cambios de esquema, datos,
grants o políticas que degraden el comportamiento actual.

## Vistas: bloqueo funcional documentado

Se verificaron grants y dependencias en la base local. Cada una de las cuatro
vistas concede `SELECT` a `authenticated`, pero `authenticated` no tiene
`SELECT` sobre ninguna de sus tablas base. Entre ellas están
`autorizacion.perfil`, `autorizacion.acceso_paginas`, `rrhh.colaboradores`,
`rrhh.contacto` e `infraestructura.instalaciones_deportivas`; varias no tienen
RLS.

La prueba reversible siguiente confirmó el efecto de `security_invoker`:

```sql
begin;
alter view public.vw_acceso_paginas set (security_invoker = true);
set local role authenticated;
select count(*) from public.vw_acceso_paginas;
rollback;
```

Resultado:

```text
ERROR: permission denied for table acceso_paginas
HINT: Grant the required privileges to the current role with:
GRANT SELECT ON autorizacion.acceso_paginas TO authenticated;
```

Por tanto, convertir las vistas solicitadas sin una decisión adicional rompería
las lecturas existentes y las políticas de borrado, que dependen de
`vw_perfil`. Conceder `SELECT` directo sobre las tablas base ampliaría los
permisos de `authenticated` y expondría datos de personal sin RLS; no se hizo,
porque contraviene los requisitos de grants mínimos y de no cambiar permisos
sin evidencia.

Para completar los seis hallazgos se necesita decidir un modelo de autorización
para las tablas base, incluido `visitas.informes`: habilitar RLS y políticas por
tabla/rol, o aprobar explícitamente los grants directos que se consideren
aceptables. Después se podrá habilitar RLS en las dos tablas y convertir las
cuatro vistas a `security_invoker = true` sin interrupciones. No se usó
`SECURITY DEFINER` ni se agregaron `ON DELETE CASCADE`.

## Validación local

La migración provisional pasó `npx supabase db lint --local --schema
public,visitas --level warning --fail-on error` sin errores de esquema, pero no
es una validación suficiente cuando el acceso de un rol representativo falla.
Por eso se retiró y se reinicializó la base local. El estado final de advisors
vuelve a reportar los seis hallazgos iniciales; se mantienen abiertos hasta que
se tome la decisión funcional indicada arriba.

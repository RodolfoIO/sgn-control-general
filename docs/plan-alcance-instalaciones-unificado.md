# Plan de refactorización: alcance unificado por instalación (backend)

Fecha: 2026-12-17  
Estado: **migraciones creadas/aplicadas en remoto (según confirmación) / frontend parcial ajustado / QA pendiente**

## Decisiones confirmadas
- [x] 1. "Administra instalación" = solo `infraestructura.instalaciones_deportivas.administrador_plaza_id` (plaza activa/asignación vigente del usuario).
- [x] 2. "Asistente/auxiliar" se determina por **rol** (`autorizacion.roles.rol`, normalizado).
- [x] 3. Alcance sobre instalaciones **activas** únicamente (`es_activo = true`).
- [x] 4. Páginas de catálogo/gestión global (instalaciones, accesos, usuarios/autorizaciones, etc.) siguen **globales por permiso**; no se limita su catálogo por este alcance.
- [x] 5. Se elimina acceso global por "Palacio de los Deportes" / coordinador; se reemplaza por regla **Oficinas centrales**. Se conserva `heroe` como superusuario global existente (compatibilidad).

## Reglas de negocio (fuente canónica)
- [x] Regla A (global): usuario con asignación activa en región **Oficinas centrales** (o rol `heroe`) ve **todas** las instalaciones activas.
- [x] Regla B (regional): usuario con `plaza.es_regional = true` (asignación activa) ve instalaciones activas de **su(s) región(es)**.
- [x] Regla C (administrador): usuario no OC/no regional ve instalaciones activas que administra (`administrador_plaza_id` de su plaza activa). Soporta múltiples instalaciones.
- [x] Regla D (asistente/auxiliar): si es asistente/auxiliar (rol) y **no administra** instalaciones, ve instalaciones activas administradas por su **jefe inmediato** (`plaza.plaza_jefe_id`).
- [x] Sin asignación válida / sin match => sin alcance.

## Implementación realizada

### Migración SQL (creada)
- [x] `supabase/migrations/20261217150259_unificar_alcance_instalaciones.sql`
  - [x] Crea esquema `acceso_privado` (sin grants a public/anon/authenticated).
  - [x] `acceso_privado.normalizar_texto()` para comparación consistente.
  - [x] `acceso_privado.es_rol_asistente_auxiliar()` (rol exacto asistente/auxiliar + contains defensivo).
  - [x] `acceso_privado.asignaciones_activas_usuario()` (usa `rrhh.fecha_actual()`, `cancelada_en`, plaza activa).
  - [x] `acceso_privado.usuario_es_global()` (heroe u Oficinas centrales).
  - [x] `acceso_privado.instalaciones_administradas_ids()` (solo `administrador_plaza_id`).
  - [x] `acceso_privado.instalaciones_jefe_inmediato_ids()` (solo jefe inmediato, solo rol asistente/auxiliar).
  - [x] `acceso_privado.instalaciones_visibles_ids()` (núcleo: reglas A-D).
  - [x] `acceso_privado.instalacion_en_alcance()` (instalación activa + visible).
  - [x] Wrappers delegados a canónica: `control_ingresos.instalacion_en_alcance`, `eventos_privado.instalacion_en_alcance`, `inventario.instalacion_en_alcance`, `infraestructura_privado.instalacion_en_alcance_areas`, `trabajos_privado.tiene_alcance_global`, `trabajos_privado.instalacion_en_alcance`, `mantenimiento_privado.instalacion_en_alcance`.
  - [x] RPC pública de conveniencia: `public.instalaciones_visibles()` (scopeada, solo activas).
  - [x] REVOKE/GRANT mínimo, `security definer`, `set search_path = ''`.
  - [x] `notify pgrst, 'reload schema';`

- [x] `supabase/migrations/20261217162441_ajuste_catalogos_globales_por_permiso.sql`
  - [x] Ajusta `public.areas_catalogos()` para listar instalaciones activas por permiso (catálogo global, decisión 4).
  - [x] Ajusta `public.mantenimiento_catalogos()` para listar instalaciones activas por permiso (catálogo global, decisión 4).
  - [x] Mantiene alcance canónico para operaciones/validaciones operativas (`*_instalacion_en_alcance`, triggers/policies/RPCs operativas).

### Dominios cubiertos por delegación (sin romper firmas)
- [x] Ingresos diarios/mensuales (`control_ingresos.*`, políticas/RPC existentes consumen wrapper).
- [x] Eventos autorizados / DAFA / verificación disponibilidad (`eventos_privado.*`).
- [x] Trabajos programados infraestructura (`trabajos_privado.*`).
- [x] Inventario (bienes/vales/mantenimientos/borradores/resumen) (`inventario.*`).
- [x] Áreas de instalaciones / mantenimiento funcional (`infraestructura_privado.*`, `mantenimiento_privado.*`).
- [ ] Visitas/cronograma/informes: **pendiente auditoría específica** de RPC/vistas `visitas` y `vw_informe_instalacion_*` que filtren por alcance en DB (hoy parte del control está en frontend). La base canónica ya existe para adoptarla.
- [x] Catálogos globales por permiso: ajustados para no limitarse por alcance territorial (decisión 4).

### Frontend (parcial)
- [x] `src/portal/pages/travel/gantt/helpers/facilityReportAccess.ts`: removidas heurísticas de Palacio/coordinador como global; global UI alineado a Oficinas centrales/heroe; regional por región; fallback directo best-effort. (UI only; backend manda).
- [ ] Ajustar `TravelRegionalSummaryRoute` para no depender de heurística director/Palacio (ya no usa Palacio, pero sigue siendo gate UI adicional).
- [ ] Estandarizar selects/listas de instalaciones a RPC scopeada (`public.instalaciones_visibles` o RPC de dominio) donde aplique.
- [ ] Revisar `useResults`/módulos que cargan instalaciones y filtran en cliente.
- [ ] Limpiar uso de `belongsToPalacioDeLosDeportes` (compat export) en páginas que lo usan para "puede filtrar por región" (`MaintenanceSchedulePage`, `FacilityReportsGanttPage`) y reemplazar por criterio OC/global.

## Verificación

### Ejecutada en esta sesión
- [x] Revisión de migraciones/funciones existentes (rg + lectura de SQL).
- [x] Revisión de frontend de alcance (`facilityReportAccess.ts`, `usePermissions.ts`, rutas/APIs).
- [x] Creación de migraciones SQL.
- [x] `npm run build` — **OK** (compiló; quedan warnings de chunk size y anotación zod).
- [ ] `npm test` — **no ejecutado**.
- [ ] pgTAP / pruebas SQL contra Supabase local — **no ejecutado** (requiere DB local corriendo).
- [ ] Pruebas contra remoto — **pendientes de QA funcional** (migración aplicada según usuario).

### Pendiente QA remoto (checklist)
- [ ] Confirmar que existen roles reales "asistente"/"auxiliar" (o nombres equivalentes) y que el predicado los reconoce.
- [ ] Confirmar datos: `administrador_plaza_id`, `plaza_jefe_id`, región "Oficinas centrales", plazas activas/asignaciones vigentes.
- [ ] Probar usuario Oficinas centrales: ve todas las instalaciones activas.
- [ ] Probar usuario `es_regional=true`: ve solo su región.
- [ ] Probar admin de 1 instalación (`administrador_plaza_id`): ve solo esa.
- [ ] Probar admin de varias instalaciones: ve todas las administradas.
- [ ] Probar asistente/auxiliar sin admin: ve instalaciones administradas por jefe inmediato.
- [ ] Probar asistente/auxiliar con admin: ve solo las propias.
- [ ] Probar sin asignación/sin match: no ve instalaciones.
- [ ] Confirmar que instalaciones inactivas no aparecen.
- [ ] Confirmar que permiso de página sigue bloqueando acciones (alcance != permiso).
- [ ] Regresión: ingresos diarios/mensuales, eventos/DAFA, trabajos, inventario, áreas/mantenimiento.
- [ ] Confirmar cambio de comportamiento: Palacio/coordinador ya no es global por excepción (solo Oficinas centrales/heroe).

## Riesgos / notas
- El predicado de rol asistente/auxiliar es defensivo (`in` + `like`), pero debe validarse con los nombres reales de roles en producción.
- Si `administrador_plaza_id` o `plaza_jefe_id` no están cargados correctamente, el alcance resultará vacío (comportamiento seguro).
- `eventos_privado.instalacion_en_alcance` anterior usaba heurísticas por nombre (admin/instalación/Palacio/coordinador); se reemplaza por regla canónica (cambio intencional, decisión 5).
- Frontend aún contiene filtros UI best-effort en algunos módulos; el enforcement real queda en backend/RPC/RLS. Conviene migrar listas a RPC scopeada.

## Siguiente paso
1. Ejecutar checklist QA en remoto con usuarios reales.
2. Si aparece un caso fallido, ajustar SQL (nueva migración, no editar histórica).
3. Continuar refactor frontend para consumir `public.instalaciones_visibles()`/RPC canónica y retirar heurísticas.
## Actualización de continuación (2026-12-18)

### Aplicado por usuario
- [x] Migración `20261217150259_unificar_alcance_instalaciones.sql` aplicada en remoto.
- [x] Migración `20261217162441_ajuste_catalogos_globales_por_permiso.sql` aplicada en remoto.

### Cambios de código adicionales (esta continuación)
- [x] `src/portal/pages/travel/gantt/helpers/facilityReportAccess.ts`
  - Global UI = `heroe` o región `Oficinas centrales`.
  - Se eliminó regla global por Palacio/coordinador.
  - `getScheduledWorkFacilities` delega al mismo alcance UI.
  - Export legado `belongsToPalacioDeLosDeportes` conservado como alias de alcance global UI (compatibilidad), evitando romper imports.
- [x] `src/portal/pages/manuals/schedule/page/MaintenanceSchedulePage.tsx`: usa `isGlobalScopeUser` para habilitar filtro regional.
- [x] `src/portal/pages/travel/gantt/page/FacilityReportsGanttPage.tsx`: usa `isGlobalScopeUser` para habilitar filtro regional.

### Verificación ejecutada (real)
- [x] `npm run build` OK (2026-12-18). Warnings existentes: chunks grandes y comentario PURE de zod; sin errores TS.

### Pendiente (siguiente pasada)
- [ ] Auditar DB para visitas/informes (`visitas`, RPC/vistas `vw_informe_instalacion_*`) y aplicar enforcement de alcance canónico donde falte.
- [ ] Migrar selects/listas frontend a RPC scopeada (`public.instalaciones_visibles()` o RPCs de dominio) para evitar cargar instalaciones fuera de alcance.
- [ ] Revisar `TravelRegionalSummaryRoute` (hoy gate UI adicional por permiso+heurística de resumen; backend debe ser la autoridad).
- [ ] QA remoto con matriz de perfiles/reglas (ver checklist arriba).

# Descubrimiento del repositorio

Hallazgos del análisis de SGN Control (26 oct 2026, revalidados el 2 nov 2026) que condicionan el plan del asistente.

| # | Hallazgo | Evidencia | Impacto | Dónde se atiende |
|---|---|---|---|---|
| 1 | No hay backend propio: SPA React 19 + Vite con Supabase (Postgres 17, Auth, PostgREST, RLS, RPC, Edge Functions en Deno 2) | `package.json`, `supabase/config.toml` | El orquestador va en una Edge Function | [arquitectura/02](arquitectura/02-arquitectura.md) |
| 2 | `crear-usuario` tiene `verify_jwt = false` y usa la llave de servicio sin validar al llamador | `supabase/config.toml` (`[functions.crear-usuario]`) | Debe corregirse antes de publicar `chat` | `F2-A4` |
| 3 | `vw_perfil`, `vw_acceso_paginas`, `vw_colaboradores` y `vw_instalaciones_deportivas` no son `security_invoker`, y las tablas de `visitas` no tienen RLS | `supabase/RLS_DESIGN_BASE_TABLES.md` | No bloquea Inventario, Ingresos ni Eventos (ya tienen RLS); RRHH y visitas quedan fuera | D-005 |
| 4 | No hay pruebas automatizadas ni CI | Sin script `test` en `package.json`, sin `.github/workflows/` | Se crea la infraestructura en la Fase 2 | [arquitectura/11](arquitectura/11-estrategia-de-pruebas.md) |
| 5 | PostgREST expone `public, graphql_public, ingresos, eventos` | `supabase/config.toml` (`[api].schemas`), `docker-compose.yml` | El esquema `agentes` no se añade; acceso solo por RPC `public.agentes_*` | [arquitectura/04](arquitectura/04-gobernanza-y-seguridad.md) |
| 6 | Las rutas protegidas usan `PermissionRoute` con `PAGE_PERMISSIONS`, y los permisos de página se crean por migración en `public.paginas` / `autorizacion.acceso_paginas` | `src/app.router.tsx`, migraciones `*_permissions.sql` | El permiso `asistente` sigue el mismo patrón | `F2-A2`, `F2-C1` |
| 7 | Las Edge Functions actuales no usan Storage ni Realtime | `supabase/functions/` | El compose local los omite | Fase 0 |
| 8 | En el compose local `VERIFY_JWT=false` (como el compose oficial) | `docker-compose.yml`, servicio `functions` | Cada función debe validar el JWT por sí misma | `F2-B2` |
| 9 | La migración `20261012223945_import_ingresos_diarios_2026` contiene ingresos reales | `supabase/migrations/` | No se aplica en local | Fase 0 |

# Fase 0: Entorno local con Docker y datos sintéticos

| Ficha | |
|---|---|
| Responsable | Todos (A: `db`, `migrate`, seed; B: `functions`, `gateway`; C: `web` y guía) |
| Estado | **Hecha** (30 oct 2026, commit `a2c3a28`) |
| Depende de | — |
| Desbloquea | Todas las fases |

## Objetivo

Que cualquier integrante levante SGN Control completo con un solo comando, sobre una base local con datos generados, sin conectarse ni afectar el proyecto de Supabase en la nube. Es el entorno de desarrollo, pruebas, evaluación y demo, y la forma de cumplir la regla de datos del curso.

## Lecturas obligatorias

- [../entorno-local.md](../entorno-local.md): uso, servicios, usuarios de prueba, datos y salvaguardas.

## Tareas

- [x] `F0-T1` `docker-compose.yml` con `db`, `auth`, `migrate`, `seed`, `rest`, `functions`, `gateway`, `web` y perfiles opcionales `studio`/`meta`.
- [x] `F0-A1` Migrador que aplica `supabase/migrations/` y omite la migración con ingresos reales (`20261012223945_import_ingresos_diarios_2026`).
- [x] `F0-A2` Generador `supabase/seed/generate.mjs` (semilla `20261028`, corte `2026-10-27`) y `supabase/seed.sql` versionado.
- [x] `F0-A3` Cuatro usuarios de prueba con perfiles y alcances distintos.
- [x] `F0-B1` Router de Edge Runtime y *gateway* nginx con CORS.
- [x] `F0-C1` Guía `docs/agentes/entorno-local.md`.

## Criterios de aceptación

- [x] `docker compose up` levanta la app en <http://localhost:5173> y la API en <http://localhost:8000>.
- [x] Los cuatro usuarios inician sesión y ven datos distintos según su alcance (tabla de filas visibles en la guía).
- [x] `docker compose down -v` + `docker compose up` produce los mismos datos (sumas MD5 por tabla; solo cambian los UUID de `paginas`).
- [x] Ningún servicio apunta al proyecto en la nube; el seed se niega a correr fuera de local.
- [ ] Desde un clon limpio, un integrante que no participó lo levanta en menos de 15 minutos. **Pendiente de confirmar** por cada integrante (anotar nombre y tiempo aquí).

## Notas de la validación (2 nov 2026)

- El criterio "`chat` responde con `LLM_PROVIDER=fake` sin llave" estaba en esta fase, pero `chat` no existe todavía: se movió a la [Fase 2](fase-02-esqueleto-backend.md).
- Las variables del proveedor se renombraron a `OPENAI_API_KEY` y `LLM_PROVIDER=openai|fake` en `docker/local.env` y `.env.docker.example` (D-001).
- Plan B si mantener el compose resulta costoso: `supabase start` con el mismo `seed.sql`.

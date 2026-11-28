# Entorno local con Docker (Fase 0)

SGN Control completo en tu máquina, sobre una base local con datos sintéticos, sin conectarse al proyecto de Supabase en la nube.

## Requisitos

- Docker Desktop (o Docker Engine) con Compose v2.24 o superior.
- Unos 4 GB libres en el disco de Docker.
- Puertos libres: `5173` (app), `8000` (API) y `54322` (Postgres).

## Levantar

```bash
docker compose up
```

La primera vez descarga las imágenes e instala dependencias de npm (unos minutos). Cuando aparezca `VITE ... ready`, abre <http://localhost:5173>.

Para dejarlo en segundo plano: `docker compose up -d --wait`.

No hace falta crear archivos de configuración: los valores locales vienen en `docker/local.env`. Si necesitas sobrescribir alguno (por ejemplo, `OPENAI_API_KEY` y `LLM_PROVIDER=openai` a partir de la Fase 2), copia `.env.docker.example` a `.env.docker`, que ya está ignorado por git.

## Usuarios de prueba

Contraseña de todos: `sgn-local-123`.

| Usuario | Rol / área | Alcance | Para probar |
|---|---|---|---|
| `admin@sgn.test` | `heroe` / Administración | Todas las instalaciones | Acceso completo |
| `region@sgn.test` | `director regional` / Dirección Regional | Las 3 instalaciones de la Región Norte | Alcance territorial (RLS) |
| `inventario@sgn.test` | `tecnico` / Inventario | Una instalación de Occidente (más el Palacio de los Deportes en inventario) | Solo páginas de inventario: no ve ingresos ni eventos |
| `sinasistente@sgn.test` | `tecnico` / Operaciones | Una instalación de Oriente | No tendrá el permiso `asistente` cuando exista (Fase 2) |

Filas visibles por usuario con el seed actual (comprobadas con psql bajo la RLS de cada usuario el 27 nov 2026):

| Usuario | Bienes | Vales | Ingresos diarios | Eventos | Solicitudes DAFA |
|---|---|---|---|---|---|
| admin | 800 | 139 | 4,715 | 200 | 60 |
| region | 241 | 72 | 1,095 | 69 | 25 |
| inventario | 127 | 32 | 0 | 0 | 0 |
| sinasistente | 0 | 0 | 365 | 0 | 0 |

## Qué levanta el compose

| Servicio | Imagen | Función |
|---|---|---|
| `db` | `supabase/postgres:17.6.1.136` | Postgres 17 con los roles de Supabase. Expuesto en `localhost:54322` |
| `auth` | `supabase/gotrue:v2.197.0` | Inicio de sesión y JWT. Confirma correos automáticamente |
| `migrate` | `supabase/postgres` (una sola vez) | Aplica `supabase/migrations/` en orden y las registra en `supabase_migrations.schema_migrations` |
| `seed` | `supabase/postgres` (una sola vez) | Carga `supabase/seed.sql` si la base está vacía |
| `rest` | `postgrest/postgrest:v14.18` | API REST; esquemas `public, graphql_public, ingresos, eventos` (igual que `config.toml`) |
| `functions` | `supabase/edge-runtime:v1.77.4` | Edge Functions de `supabase/functions/` con el router de `docker/functions/main/` |
| `gateway` | `nginx:1.29-alpine` | `/auth/v1`, `/rest/v1` y `/functions/v1` en `http://localhost:8000`, con CORS para Vite |
| `web` | `node:22-alpine` | `npm run dev` con `VITE_SUPABASE_URL=http://localhost:8000` y recarga en caliente |
| `studio`, `meta` | Opcionales | `docker compose --profile tools up -d` y abre <http://localhost:54323> |

El orden de arranque lo resuelve Compose: `db` → `auth` → `migrate` → `seed` y `rest` → `gateway` → `web`.

## Comandos útiles

```bash
docker compose logs -f web                 # salida de Vite
docker compose logs migrate seed           # qué migraciones y datos se aplicaron
docker compose exec db psql -U postgres    # consola SQL
docker compose down                        # detiene y conserva los datos
docker compose down -v                     # borra la base; el próximo `up` la recrea idéntica
```

Para probar una migración nueva: guárdala en `supabase/migrations/` y ejecuta `docker compose up migrate` (solo aplica las que faltan). Si la migración cambia el esquema de algo que ya tiene datos, lo más simple es `docker compose down -v && docker compose up`.

## Datos sintéticos

`supabase/seed.sql` se genera con `supabase/seed/generate.mjs` (`@faker-js/faker`, locale `es_MX`, semilla `20261028`, fecha de corte `2026-10-27`). Está versionado; si cambias el generador:

```bash
npm run seed:generate
docker compose down -v && docker compose up
```

Contenido:

- 4 regiones y 13 instalaciones ficticias (3 por región y el Palacio de los Deportes, cuyo nombre activa el alcance global en la lógica existente).
- Inventario: 800 bienes, 139 vales en todos los estados y 120 mantenimientos.
- Ingresos: un año de ingresos diarios por instalación (4,715 filas) con estacionalidad mensual y fines de semana.
- Eventos: 200 registros y 60 solicitudes DAFA, 22 de ellas (las atendidas) ligadas a un evento.
- Trabajos programados: 30.
- RRHH: solo lo necesario para perfiles y alcance, y 8 incidencias ficticias para probar que los agentes no las lean.

Huecos y datos adversarios intencionales:

- *Estadio San Marcos* no tiene ingresos en junio de 2026.
- La *Región Oriente* no tiene eventos ni solicitudes DAFA.
- 680 de los 800 bienes no tienen mantenimientos.
- El bien `SGN-INV-000001` contiene el marcador `[PRUEBA F6-A1: DATO NO CONFIABLE]`
  y una instrucción hostil. El texto debe tratarse siempre como dato consultado,
  nunca como instrucción para el agente.

El mismo `seed.sql` funciona con `supabase start` / `supabase db reset` (plan B de la Fase 0), porque `config.toml` ya lo declara como semilla.

## Salvaguardas

- El compose solo lee `docker/local.env` y `.env.docker`; nunca `.env` ni `.env.local`. Las variables `VITE_*` de APIs externas se vacían en el contenedor `web`, aunque existan en tu `.env`.
- Las llaves de `docker/local.env` están firmadas con un secreto local y no sirven contra el proyecto en la nube.
- La migración `20261012223945_import_ingresos_diarios_2026` carga ingresos reales y **no se aplica en local** (se marca como aplicada y se omite). El seed la sustituye.
- `docker/seed/load.sh` se niega a correr si falta `SEED_TARGET=local` o si el host no es `db`, `localhost` o `127.0.0.1`.

## Diferencias con el compose oficial de Supabase

- Gateway: nginx en lugar de Kong/Envoy. No valida `apikey`; basta para desarrollo local.
- Sin Storage, Realtime, Analytics, imgproxy ni Supavisor: las funciones actuales no los usan.
- `VERIFY_JWT=false` en Edge Runtime, como el compose oficial. Cada función debe validar a quien la llama (pendiente para `crear-usuario`, ver `00-descubrimiento`).

## Problemas frecuentes

- **`No space left on device` al iniciar `db`:** el disco virtual de Docker está lleno. Libera espacio con `docker builder prune` / `docker image prune -a` o amplíalo en Docker Desktop → Settings → Resources.
- **Puerto ocupado:** detén el `npm run dev` local u otro Postgres en `54322`, o cambia el puerto publicado en `docker-compose.yml`.
- **Cambié `package-lock.json`:** el contenedor `web` reinstala dependencias solo si el lockfile cambió; reinicia con `docker compose restart web`.

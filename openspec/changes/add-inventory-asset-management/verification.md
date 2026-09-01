# Evidencia de verificación

## Estado al 1 de septiembre de 2026

La implementación de base de datos y frontend está preparada, pero la matriz
transaccional/RLS sigue pendiente de ejecución. El entorno actual no tiene un
daemon de Docker ni un PostgreSQL de servidor; por ello `supabase start`,
`supabase db reset`, `supabase db lint --local` y las pruebas concurrentes no
pueden ejecutarse todavía.

Verificaciones completadas:

- Supabase CLI `2.116.0` consultada junto con la ayuda general y de migraciones.
- Migración creada con `supabase migration new` y listada como
  `20260901192442_add_inventory_asset_management`.
- `supabase db push --linked --dry-run --skip-vault` confirmó que no realizó
  escrituras y que la migración se incluiría después de las migraciones locales
  pendientes `20260824000000` y `20260826000000`.
- `npm run build` completó correctamente.
- ESLint focalizado sobre todos los archivos nuevos de Inventario y los archivos
  de navegación modificados completó sin errores ni advertencias.
- `git diff --check` completó correctamente.
- La revisión estática confirmó 25 funciones con bloques delimitados, ausencia
  de `SECURITY DEFINER`, `ON DELETE CASCADE` y escrituras directas a tablas
  internas desde `src/api/inventory/`.

`npm run lint` global continúa fallando por errores preexistentes fuera de este
cambio (por ejemplo en `src/api/personal/`, `src/components/BudgetKPICards.tsx`,
`src/components/ui/` y páginas de tickets/resultados). No se modificaron esos
archivos para evitar ampliar el alcance.

## Ejecución pendiente en base local

Con Docker disponible, ejecutar desde la raíz del repositorio:

```sh
npx supabase start
npx supabase db reset
npx supabase migration list --local
npx supabase db lint --local --schema inventario,public --level warning --fail-on error
```

Después, comprobar con identidades distintas la siguiente matriz para cada una
de las tres páginas:

| Identidad | Vista | Edición | Eliminación |
| --- | --- | --- | --- |
| `anon` | denegada | denegada | denegada |
| autenticado sin acceso | denegada | denegada | denegada |
| lector | permitida solo en su página | denegada | denegada |
| editor | permitida | RPC de su página | denegada |
| permiso eliminar | según `permiso_ver` | según `permiso_editar` | solo activar tipos o anular borradores |
| `heroe` | permitida | permitida | solo acciones no destructivas definidas |

Casos transaccionales obligatorios antes de marcar las tareas de base:

1. Forzar una fila inválida en un lote y confirmar que el grupo completo se
   revierte.
2. Crear borradores concurrentes y comprobar correlativos anuales únicos.
3. Confirmar dos vales con el mismo bien desde dos sesiones y comprobar que solo
   uno cambia la custodia; el otro debe informar origen obsoleto.
4. Intentar saltar hitos, cerrar sin documentación, usar URL no permitida y
   borrar bienes, vales, movimientos o mantenimientos.
5. Ejecutar `EXPLAIN` para búsqueda global, última entrega, listado de vales y
   detalle técnico con un volumen representativo.

## Recorrido frontend pendiente

Asignar permisos únicamente en la base local y recorrer las cinco rutas en
escritorio y móvil. Verificar menús/rutas por página, alta masiva, búsqueda y
paginación, detalle, ciclo completo de vale, error de origen obsoleto,
documentación parcial, cierre, anulación y alta/corrección de mantenimientos.
Cada mutación debe refrescar las consultas solo después de una respuesta exitosa.

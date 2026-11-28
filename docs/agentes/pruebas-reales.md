# Antes de las pruebas reales (para el dueño del proyecto)

Tener el código en `main` **no** deja el asistente funcionando. Faltan los pasos de abajo, que
necesitan acceso al proyecto de Supabase y una llave de OpenAI. Nada de esto se ha ejecutado
contra producción, y el asistente **nunca se ha probado con el modelo real**: todas las pruebas
usan el proveedor simulado y datos sintéticos.

## 0. Decisiones previas

- [ ] Autorizar por escrito que OpenAI reciba el esquema de las vistas y los resultados de las
      consultas con datos reales (`F1-T1`, ver
      [gobernanza](arquitectura/04-gobernanza-y-seguridad.md#política-de-datos-y-proveedores-externos)).
- [ ] Crear el proyecto y la llave en OpenAI, con presupuesto y alertas (`F1-T2`).
- [ ] Revisar D-026 (quién ve la bitácora) y D-027 (instalaciones para el asistente) en
      [decisiones.md](decisiones.md).
- [ ] Si es posible, probar primero en un proyecto de Supabase de ensayo y no en producción.

## 1. Base de datos

Haz una copia de seguridad antes. Las primeras migraciones del asistente tienen fecha anterior a
las últimas de `main`, así que hace falta `--include-all`. Revisa la lista antes de aplicar.

```bash
supabase link --project-ref <ref-del-proyecto>
```

```bash
supabase db push --include-all --dry-run
```

```bash
supabase db push --include-all
```

Deben aparecer las migraciones `20261115*`, `20261127*` y `20261128*`. Si la lista incluye otras
que no esperas, detente.

Comprueba además que el `statement_timeout` del rol `authenticated` esté entre 1 ms y 30 s; si no,
la consulta del asistente se niega a ejecutar (D-017):

```sql
select rolconfig from pg_roles where rolname = 'authenticated';
```

## 2. Función `chat`

| Secreto | Valor | Si falta |
|---|---|---|
| `LLM_PROVIDER` | `openai` | Responde con el proveedor **simulado** |
| `OPENAI_API_KEY` | la llave del proyecto | La función no arranca con `openai` |
| `BITACORA_MODO` | `rpc` | La bitácora queda **vacía** (solo se escribe en consola) |
| `ALLOWED_ORIGIN` | URL de la aplicación | El navegador bloquea las peticiones |

No definas `CONSULTA_MODO` ni `ASISTENTE_PERMISO_MODO`: sus valores por defecto son los seguros.

```bash
supabase secrets set LLM_PROVIDER=openai BITACORA_MODO=rpc ALLOWED_ORIGIN=<url-de-la-app>
```

Carga `OPENAI_API_KEY` desde el panel de Supabase, para que no quede en el historial de la terminal.

```bash
supabase functions deploy chat
```

```bash
supabase functions deploy crear-usuario
```

(`crear-usuario` también cambió: ahora valida a quien la llama.)

## 3. Aplicación y permisos

- [ ] Confirmar en Netlify (proyecto `sgn-control-general`) que el frontend de `main` quedó
      publicado. Netlify construye cada PR y, si `main` es la rama de producción, publica al
      integrar. Hasta completar los pasos 1 y 2, el rol `heroe` verá el asistente y la bitácora
      (y `admin` la bitácora) con un error al usarlos.
- [ ] En **Autorizaciones**, dar la página `asistente` a los roles que vayan a probar. El rol
      `heroe` la ve siempre.
- [ ] La bitácora no usa permiso de página: la ven los roles `heroe` y `admin`.

## 4. Primera prueba

1. Preguntar «¿Cuántos bienes tiene registrados el inventario en total?» y comparar con la pantalla
   de inventario.
2. Abrir **Asistente → Bitácora del asistente**: debe aparecer la consulta, con modelo `gpt-…`,
   proveedor `openai` y sin el aviso de proveedor simulado.
3. Repetir con un usuario regional: las cifras deben ser menores.
4. Pedir algo prohibido (datos de personal, borrar registros): debe rechazarlo.

## Para apagarlo

Quitar el permiso `asistente` a los roles en **Autorizaciones**. Para detener el gasto en OpenAI,
volver a `LLM_PROVIDER=fake` o revocar la llave.

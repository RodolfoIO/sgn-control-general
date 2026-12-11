-- Módulo de gestión de accesos (enlaces internos de la SGN).
--
-- Reglas:
--   * La lectura de public.accesos queda disponible solo para sesiones
--     autenticadas; la cuadrícula de /home sigue filtrando por rol y área.
--   * Las escrituras directas sobre la tabla se eliminan. Toda alta, edición o
--     eliminación pasa por RPC con SECURITY DEFINER y validación de permisos.
--   * Arreglos vacíos de roles/áreas significan "todos", conservando el
--     comportamiento actual de la cuadrícula.

begin;

insert into public.paginas (nombre)
values ('gestión de accesos')
on conflict (nombre) do nothing;

-- Permiso inicial para administradores en todas las áreas. Los demás roles y
-- áreas se configuran explícitamente desde Autorizaciones.
insert into autorizacion.acceso_paginas (
  pagina_id,
  rol_id,
  area_id,
  permiso_ver,
  permiso_editar,
  permiso_eliminar
)
select
  pagina.id,
  rol.id,
  area.id,
  true,
  true,
  true
from public.paginas as pagina
join autorizacion.roles as rol on lower(btrim(rol.rol)) = 'admin'
cross join autorizacion.areas as area
where pagina.nombre = 'gestión de accesos'
on conflict (pagina_id, rol_id, area_id) do nothing;

insert into autorizacion.acceso_paginas (
  pagina_id,
  rol_id,
  area_id,
  permiso_ver,
  permiso_editar,
  permiso_eliminar
)
select
  pagina.id,
  rol.id,
  null,
  true,
  true,
  true
from public.paginas as pagina
join autorizacion.roles as rol on lower(btrim(rol.rol)) = 'admin'
where pagina.nombre = 'gestión de accesos'
  and not exists (
    select 1
    from autorizacion.acceso_paginas as existente
    where existente.pagina_id = pagina.id
      and existente.rol_id = rol.id
      and existente.area_id is null
  );

alter table public.accesos
  add column if not exists actualizado_por uuid,
  add column if not exists actualizado_at timestamptz;

create schema if not exists accesos_privado;
revoke all on schema accesos_privado from public, anon, authenticated;

create or replace function accesos_privado.tiene_permiso(p_permiso text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(exists (
    select 1
    from autorizacion.perfil as perfil
    join autorizacion.roles as rol on rol.id = perfil.rol_id
    where perfil.user_id = (select auth.uid())
      and (
        lower(btrim(rol.rol)) = 'heroe'
        or exists (
          select 1
          from autorizacion.acceso_paginas as acceso
          join public.paginas as pagina on pagina.id = acceso.pagina_id
          where acceso.rol_id = perfil.rol_id
            and acceso.area_id is not distinct from perfil.area_id
            and pagina.nombre = 'gestión de accesos'
            and case p_permiso
              when 'ver' then acceso.permiso_ver
              when 'editar' then acceso.permiso_editar
              when 'eliminar' then acceso.permiso_eliminar
              else false
            end
        )
      )
  ), false);
$$;

revoke all on function accesos_privado.tiene_permiso(text) from public, anon, authenticated;

create or replace function public.accesos_catalogos()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not accesos_privado.tiene_permiso('ver') then
    raise exception using errcode = '42501', message = 'No tienes permiso para consultar los accesos.';
  end if;

  return jsonb_build_object(
    'roles', coalesce((
      select jsonb_agg(rol.rol order by rol.rol)
      from autorizacion.roles as rol
    ), '[]'::jsonb),
    'areas', coalesce((
      select jsonb_agg(area.area order by area.area)
      from autorizacion.areas as area
    ), '[]'::jsonb),
    'coordinaciones', coalesce((
      select jsonb_agg(coordinacion order by coordinacion)
      from (
        select distinct
          regexp_replace(btrim(acceso.coordinacion), '[[:space:]]+', ' ', 'g') as coordinacion
        from public.accesos as acceso
      ) as normalizadas
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.accesos_listar()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not accesos_privado.tiene_permiso('ver') then
    raise exception using errcode = '42501', message = 'No tienes permiso para consultar los accesos.';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(acceso) order by acceso.coordinacion, acceso.nombre)
    from public.accesos as acceso
  ), '[]'::jsonb);
end;
$$;

create or replace function public.accesos_guardar(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_id_texto text := nullif(coalesce(p_datos ->> 'id', ''), '');
  v_nombre text;
  v_enlace text;
  v_coordinacion text;
  v_etiquetas text[] := '{}'::text[];
  v_roles text[] := '{}'::text[];
  v_areas text[] := '{}'::text[];
  v_item text;
  v_canonico text;
  v_normalizado text;
  v_guardado jsonb;
begin
  if not accesos_privado.tiene_permiso('editar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para guardar accesos.';
  end if;
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception using errcode = '22023', message = 'Los datos del acceso son obligatorios.';
  end if;

  if v_id_texto is not null then
    if v_id_texto !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception using errcode = '22023', message = 'El identificador del acceso no es válido.';
    end if;
    v_id := v_id_texto::uuid;
  end if;

  v_nombre := regexp_replace(btrim(coalesce(p_datos ->> 'nombre', '')), '[[:space:]]+', ' ', 'g');
  v_enlace := btrim(coalesce(p_datos ->> 'enlace', ''));
  v_coordinacion := regexp_replace(btrim(coalesce(p_datos ->> 'coordinacion', '')), '[[:space:]]+', ' ', 'g');

  if length(v_nombre) < 2 or length(v_nombre) > 160 then
    raise exception using errcode = '22023', message = 'El nombre del acceso debe tener entre 2 y 160 caracteres.';
  end if;
  if length(v_enlace) < 8 or length(v_enlace) > 2048 or v_enlace !~* '^https?://[^[:space:]]+$' then
    raise exception using errcode = '22023', message = 'El enlace debe ser una URL HTTP o HTTPS válida.';
  end if;
  if length(v_coordinacion) < 2 or length(v_coordinacion) > 120 then
    raise exception using errcode = '22023', message = 'La coordinación debe tener entre 2 y 120 caracteres.';
  end if;

  if jsonb_typeof(coalesce(p_datos -> 'etiquetas', '[]'::jsonb)) <> 'array'
    or jsonb_typeof(coalesce(p_datos -> 'roles_autorizados', '[]'::jsonb)) <> 'array'
    or jsonb_typeof(coalesce(p_datos -> 'areas_autorizadas', '[]'::jsonb)) <> 'array' then
    raise exception using errcode = '22023', message = 'Las etiquetas, roles y áreas deben enviarse como listas.';
  end if;

  if exists (
      select 1
      from jsonb_array_elements(coalesce(p_datos -> 'etiquetas', '[]'::jsonb)) as etiqueta(valor)
      where jsonb_typeof(etiqueta.valor) <> 'string'
    )
    or exists (
      select 1
      from jsonb_array_elements(coalesce(p_datos -> 'roles_autorizados', '[]'::jsonb)) as rol(valor)
      where jsonb_typeof(rol.valor) <> 'string'
    )
    or exists (
      select 1
      from jsonb_array_elements(coalesce(p_datos -> 'areas_autorizadas', '[]'::jsonb)) as area(valor)
      where jsonb_typeof(area.valor) <> 'string'
    ) then
    raise exception using errcode = '22023', message = 'Las etiquetas, roles y áreas deben contener solo texto.';
  end if;

  for v_item in
    select valor
    from jsonb_array_elements_text(coalesce(p_datos -> 'etiquetas', '[]'::jsonb)) as etiqueta(valor)
  loop
    if v_item is null then
      raise exception using errcode = '22023', message = 'Las etiquetas no pueden contener valores vacíos.';
    end if;
    v_normalizado := regexp_replace(btrim(v_item), '[[:space:]]+', ' ', 'g');
    if length(v_normalizado) < 1 or length(v_normalizado) > 40 then
      raise exception using errcode = '22023', message = 'Cada etiqueta debe tener entre 1 y 40 caracteres.';
    end if;
    if not exists (
      select 1
      from unnest(v_etiquetas) as existente(valor)
      where lower(existente.valor) = lower(v_normalizado)
    ) then
      v_etiquetas := array_append(v_etiquetas, v_normalizado);
    end if;
  end loop;

  if cardinality(v_etiquetas) > 20 then
    raise exception using errcode = '22023', message = 'No se pueden registrar más de 20 etiquetas.';
  end if;

  for v_item in
    select valor
    from jsonb_array_elements_text(coalesce(p_datos -> 'roles_autorizados', '[]'::jsonb)) as rol(valor)
  loop
    v_normalizado := btrim(v_item);
    if v_normalizado = '' then
      raise exception using errcode = '22023', message = 'Los roles autorizados no pueden contener valores vacíos.';
    end if;
    select rol.rol into v_canonico
    from autorizacion.roles as rol
    where lower(btrim(rol.rol)) = lower(v_normalizado)
    limit 1;
    if v_canonico is null then
      raise exception using errcode = '22023', message = 'Uno de los roles seleccionados no existe.';
    end if;
    if not (v_canonico = any(v_roles)) then
      v_roles := array_append(v_roles, v_canonico);
    end if;
  end loop;

  for v_item in
    select valor
    from jsonb_array_elements_text(coalesce(p_datos -> 'areas_autorizadas', '[]'::jsonb)) as area(valor)
  loop
    v_normalizado := btrim(v_item);
    if v_normalizado = '' then
      raise exception using errcode = '22023', message = 'Las áreas autorizadas no pueden contener valores vacíos.';
    end if;
    select area.area into v_canonico
    from autorizacion.areas as area
    where lower(btrim(area.area)) = lower(v_normalizado)
    limit 1;
    if v_canonico is null then
      raise exception using errcode = '22023', message = 'Una de las áreas seleccionadas no existe.';
    end if;
    if not (v_canonico = any(v_areas)) then
      v_areas := array_append(v_areas, v_canonico);
    end if;
  end loop;

  if cardinality(v_roles) > 100 or cardinality(v_areas) > 100 then
    raise exception using errcode = '22023', message = 'La cantidad de roles o áreas autorizadas no es válida.';
  end if;

  if exists (
    select 1
    from public.accesos as acceso
    where acceso.id is distinct from v_id
      and lower(regexp_replace(btrim(acceso.nombre), '[[:space:]]+', ' ', 'g')) = lower(v_nombre)
  ) then
    raise exception using errcode = '23505', message = 'Ya existe un acceso con ese nombre.';
  end if;

  if exists (
    select 1
    from public.accesos as acceso
    where acceso.id is distinct from v_id
      and lower(btrim(acceso.enlace)) = lower(v_enlace)
  ) then
    raise exception using errcode = '23505', message = 'Ya existe un acceso con ese enlace.';
  end if;

  begin
    if v_id is null then
      insert into public.accesos (
        nombre,
        enlace,
        coordinacion,
        etiquetas,
        roles_autorizados,
        areas_autorizadas,
        actualizado_por,
        actualizado_at
      ) values (
        v_nombre,
        v_enlace,
        v_coordinacion,
        v_etiquetas,
        v_roles,
        v_areas,
        (select auth.uid()),
        statement_timestamp()
      )
      returning id into v_id;
    else
      update public.accesos
      set
        nombre = v_nombre,
        enlace = v_enlace,
        coordinacion = v_coordinacion,
        etiquetas = v_etiquetas,
        roles_autorizados = v_roles,
        areas_autorizadas = v_areas,
        actualizado_por = (select auth.uid()),
        actualizado_at = statement_timestamp()
      where id = v_id
      returning id into v_id;

      if v_id is null then
        raise exception using errcode = 'P0002', message = 'El acceso no existe.';
      end if;
    end if;
  exception
    when unique_violation then
      raise exception using errcode = '23505', message = 'Ya existe un acceso con ese nombre o enlace.';
  end;

  select to_jsonb(acceso) into v_guardado
  from public.accesos as acceso
  where acceso.id = v_id;

  return v_guardado;
end;
$$;

create or replace function public.accesos_eliminar(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eliminados integer;
begin
  if not accesos_privado.tiene_permiso('eliminar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para eliminar accesos.';
  end if;
  if p_id is null then
    raise exception using errcode = '22023', message = 'El acceso es obligatorio.';
  end if;

  delete from public.accesos where id = p_id;
  get diagnostics v_eliminados = row_count;

  if v_eliminados = 0 then
    raise exception using errcode = 'P0002', message = 'El acceso no existe.';
  end if;

  return true;
end;
$$;

alter table public.accesos enable row level security;

-- Unicidad semántica: evita duplicados que solo difieren en mayúsculas o
-- espacios. Si existen datos heredados en conflicto, esta migración falla de
-- forma explícita para que se limpien antes de continuar.
create unique index if not exists accesos_nombre_normalizado_key
  on public.accesos (
    lower(regexp_replace(btrim(nombre), '[[:space:]]+', ' ', 'g'))
  );

create unique index if not exists accesos_enlace_normalizado_key
  on public.accesos (lower(btrim(enlace)));

drop policy if exists "public read accesos" on public.accesos;
drop policy if exists accesos_select_authenticated on public.accesos;

create policy accesos_select_authenticated on public.accesos
  for select to authenticated
  using (true);

revoke all on table public.accesos from public, anon, authenticated;
grant select on table public.accesos to authenticated;

revoke all on function public.accesos_catalogos() from public, anon;
revoke all on function public.accesos_listar() from public, anon;
revoke all on function public.accesos_guardar(jsonb) from public, anon;
revoke all on function public.accesos_eliminar(uuid) from public, anon;

grant execute on function public.accesos_catalogos() to authenticated;
grant execute on function public.accesos_listar() to authenticated;
grant execute on function public.accesos_guardar(jsonb) to authenticated;
grant execute on function public.accesos_eliminar(uuid) to authenticated;

comment on function public.accesos_guardar is
  'Crea o actualiza un enlace de acceso validando nombre, URL y catálogos de roles y áreas.';
comment on function public.accesos_eliminar is
  'Elimina un enlace de acceso. Requiere permiso de eliminación.';

notify pgrst, 'reload schema';

commit;

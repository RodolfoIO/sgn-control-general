begin;

-- Mantiene los permisos existentes y crea una copia inicial independiente
-- para cada una de las páginas nuevas.
insert into public.paginas (nombre)
values
  ('autorizaciones de eventos'),
  ('verificación de disponibilidades')
on conflict (nombre) do nothing;

insert into autorizacion.acceso_paginas (
  pagina_id,
  rol_id,
  area_id,
  permiso_ver,
  permiso_editar,
  permiso_eliminar
)
select
  pagina_nueva.id,
  acceso.rol_id,
  acceso.area_id,
  acceso.permiso_ver,
  acceso.permiso_editar,
  acceso.permiso_eliminar
from autorizacion.acceso_paginas as acceso
join public.paginas as pagina_anterior
  on pagina_anterior.id = acceso.pagina_id
join public.paginas as pagina_nueva
  on pagina_nueva.nombre in ('autorizaciones de eventos', 'verificación de disponibilidades')
where pagina_anterior.nombre = 'control de eventos autorizados'
on conflict (pagina_id, rol_id, area_id) do nothing;

create or replace function eventos_privado.tiene_permiso_pagina(
  p_pagina text,
  p_permiso text
)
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
            and pagina.nombre = p_pagina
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

revoke all on function eventos_privado.tiene_permiso_pagina(text, text) from public, anon;
grant execute on function eventos_privado.tiene_permiso_pagina(text, text) to authenticated;

-- La página de autorizaciones consulta las solicitudes y comprueba cuáles ya
-- tienen evento, pero solo Eventos autorizados puede crear o editar eventos.
drop policy if exists eventos_registros_select on eventos.registros;
create policy eventos_registros_select on eventos.registros
  for select to authenticated
  using (
    (
      eventos_privado.tiene_permiso('ver')
      or eventos_privado.tiene_permiso_pagina('autorizaciones de eventos', 'ver')
    )
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  );

drop policy if exists eventos_deportes_select on eventos.deportes;
create policy eventos_deportes_select on eventos.deportes
  for select to authenticated
  using (
    eventos_privado.tiene_permiso('ver')
    or eventos_privado.tiene_permiso('editar')
    or eventos_privado.tiene_permiso_pagina('autorizaciones de eventos', 'ver')
  );

drop policy if exists eventos_tipos_evento_select on eventos.tipos_evento;
create policy eventos_tipos_evento_select on eventos.tipos_evento
  for select to authenticated
  using (
    eventos_privado.tiene_permiso('ver')
    or eventos_privado.tiene_permiso('editar')
    or eventos_privado.tiene_permiso_pagina('autorizaciones de eventos', 'ver')
  );

drop policy if exists eventos_tipos_entidad_select on eventos.tipos_entidad;
create policy eventos_tipos_entidad_select on eventos.tipos_entidad
  for select to authenticated
  using (
    eventos_privado.tiene_permiso('ver')
    or eventos_privado.tiene_permiso('editar')
    or eventos_privado.tiene_permiso_pagina('autorizaciones de eventos', 'ver')
  );

drop policy if exists solicitudes_dafa_select on eventos.solicitudes_dafa;
create policy solicitudes_dafa_select on eventos.solicitudes_dafa
  for select to authenticated
  using (
    (
      eventos_privado.tiene_permiso('ver')
      or eventos_privado.tiene_permiso_pagina('autorizaciones de eventos', 'ver')
      or eventos_privado.tiene_permiso_pagina('verificación de disponibilidades', 'ver')
    )
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  );

drop policy if exists solicitudes_dafa_insert on eventos.solicitudes_dafa;
create policy solicitudes_dafa_insert on eventos.solicitudes_dafa
  for insert to authenticated
  with check (
    eventos_privado.tiene_permiso_pagina('verificación de disponibilidades', 'editar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
    and registrado_por = (select auth.uid())
    and actualizado_por = (select auth.uid())
  );

drop policy if exists solicitudes_dafa_update on eventos.solicitudes_dafa;
create policy solicitudes_dafa_update on eventos.solicitudes_dafa
  for update to authenticated
  using (
    eventos_privado.tiene_permiso_pagina('verificación de disponibilidades', 'editar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
  )
  with check (
    eventos_privado.tiene_permiso_pagina('verificación de disponibilidades', 'editar')
    and eventos_privado.instalacion_en_alcance(instalacion_id)
    and actualizado_por = (select auth.uid())
  );

-- Permite cargar instalaciones y contrastar trabajos desde la página de
-- verificación sin otorgar acceso a la administración de eventos.
create or replace function eventos_privado.instalaciones_disponibles()
returns table (id uuid, nombre_instalacion text, region text)
language sql
stable
security definer
set search_path = ''
as $$
  select instalacion.id, instalacion.nombre_instalacion, instalacion.region
  from public.vw_instalaciones_deportivas as instalacion
  where (
      eventos_privado.tiene_permiso('ver')
      or eventos_privado.tiene_permiso_pagina('autorizaciones de eventos', 'ver')
      or eventos_privado.tiene_permiso_pagina('verificación de disponibilidades', 'ver')
    )
    and eventos_privado.instalacion_en_alcance(instalacion.id)
  order by instalacion.region nulls last, instalacion.nombre_instalacion;
$$;

create or replace function public.trabajos_traslapes(
  p_instalacion_id uuid,
  p_fecha_inicio date,
  p_fecha_fin date,
  p_excluir_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trabajos jsonb;
  v_eventos jsonb;
begin
  if (select auth.uid()) is null
    or not (
      trabajos_privado.tiene_permiso('ver')
      or eventos_privado.tiene_permiso('ver')
      or eventos_privado.tiene_permiso_pagina('verificación de disponibilidades', 'ver')
    )
    or not eventos_privado.instalacion_en_alcance(p_instalacion_id) then
    raise exception using errcode = '42501', message = 'No tienes permiso para consultar coincidencias en esta instalación.';
  end if;

  if p_fecha_fin < p_fecha_inicio then
    raise exception using errcode = '22023', message = 'La fecha final debe ser igual o posterior a la fecha inicial.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', trabajo.id,
    'descripcion', trabajo.descripcion,
    'fecha_inicio', trabajo.fecha_inicio,
    'fecha_fin', trabajo.fecha_fin,
    'area_responsable', trabajo.area_responsable
  ) order by trabajo.fecha_inicio), '[]'::jsonb)
  into v_trabajos
  from public.trabajos_programados as trabajo
  where trabajo.instalacion_id = p_instalacion_id
    and trabajo.id is distinct from p_excluir_id
    and trabajo.fecha_inicio <= p_fecha_fin
    and trabajo.fecha_fin >= p_fecha_inicio;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', evento.id,
    'nombre_evento', evento.nombre_evento,
    'fecha_inicio', evento.fecha_inicio,
    'fecha_fin', evento.fecha_fin
  ) order by evento.fecha_inicio), '[]'::jsonb)
  into v_eventos
  from eventos.registros as evento
  where evento.instalacion_id = p_instalacion_id
    and evento.fecha_inicio <= p_fecha_fin
    and evento.fecha_fin >= p_fecha_inicio;

  return jsonb_build_object('trabajos', v_trabajos, 'eventos', v_eventos);
end;
$$;

notify pgrst, 'reload schema';

commit;

-- Aplica el alcance territorial de Inventario en la capa que protege los datos.
-- El navegador nunca decide qué instalaciones puede consultar un usuario.
begin;

create or replace function inventario.usuario_tiene_acceso_global()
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
    left join rrhh.colaborador_plaza as asignacion
      on asignacion.colaborador_id = perfil.colaborador_id
      and asignacion.fecha_fin is null
    left join rrhh.plazas as plaza
      on plaza.id = asignacion.plaza_id and plaza.es_activo
    left join infraestructura.instalaciones_deportivas as instalacion
      on instalacion.id = plaza.instalacion_id
    where perfil.user_id = auth.uid()
      and (
        lower(btrim(rol.rol)) = 'heroe'
        or lower(btrim(coalesce(instalacion.nombre, ''))) = 'palacio de los deportes'
      )
  ), false);
$$;

create or replace function inventario.instalacion_en_alcance(p_instalacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_instalacion_id is not null and (
    inventario.usuario_tiene_acceso_global()
    or exists (
      select 1
      from autorizacion.perfil as perfil
      join lateral (
        select plaza.instalacion_id, plaza.es_regional, instalacion.region_id
        from rrhh.colaborador_plaza as asignacion
        join rrhh.plazas as plaza on plaza.id = asignacion.plaza_id
        join infraestructura.instalaciones_deportivas as instalacion
          on instalacion.id = plaza.instalacion_id
        where asignacion.colaborador_id = perfil.colaborador_id
          and asignacion.fecha_fin is null
          and plaza.es_activo
        order by asignacion.fecha_inicio desc nulls last, asignacion.id desc
        limit 1
      ) as asignacion_actual on true
      left join infraestructura.instalaciones_deportivas as objetivo
        on objetivo.id = p_instalacion_id
      where perfil.user_id = auth.uid()
        and (
          asignacion_actual.instalacion_id = p_instalacion_id
          or (
            asignacion_actual.es_regional
            and asignacion_actual.region_id is not null
            and asignacion_actual.region_id = objetivo.region_id
          )
        )
    )
  );
$$;

create or replace function inventario.vale_en_alcance(
  p_origen_instalacion_id uuid,
  p_destino_instalacion_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select inventario.instalacion_en_alcance(p_origen_instalacion_id)
      or inventario.instalacion_en_alcance(p_destino_instalacion_id);
$$;

revoke all on function inventario.usuario_tiene_acceso_global(), inventario.instalacion_en_alcance(uuid), inventario.vale_en_alcance(uuid, uuid) from public, anon;
grant execute on function inventario.usuario_tiene_acceso_global(), inventario.instalacion_en_alcance(uuid), inventario.vale_en_alcance(uuid, uuid) to authenticated;

drop policy if exists bienes_select on inventario.bienes;
drop policy if exists bienes_insert on inventario.bienes;
drop policy if exists bienes_update_autorizado on inventario.bienes;
create policy bienes_select on inventario.bienes for select to authenticated using (
  (inventario.tiene_permiso('bienes inventariables', 'ver')
    or inventario.tiene_permiso('bienes inventariables', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'ver')
    or inventario.tiene_permiso('vales de inventario', 'editar')
    or inventario.tiene_permiso('mantenimientos de bienes', 'ver')
    or inventario.tiene_permiso('mantenimientos de bienes', 'editar'))
  and inventario.instalacion_en_alcance(instalacion_id)
);
create policy bienes_insert on inventario.bienes for insert to authenticated with check (
  inventario.tiene_permiso('bienes inventariables', 'editar')
  and inventario.instalacion_en_alcance(instalacion_id)
);
create policy bienes_update_autorizado on inventario.bienes for update to authenticated using (
  (inventario.tiene_permiso('bienes inventariables', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'editar'))
  and inventario.instalacion_en_alcance(instalacion_id)
) with check (
  (inventario.tiene_permiso('bienes inventariables', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'editar'))
  and inventario.instalacion_en_alcance(instalacion_id)
);

drop policy if exists vales_select on inventario.vales_traslado;
drop policy if exists vales_insert on inventario.vales_traslado;
drop policy if exists vales_update on inventario.vales_traslado;
create policy vales_select on inventario.vales_traslado for select to authenticated using (
  (inventario.tiene_permiso('vales de inventario', 'ver')
    or inventario.tiene_permiso('vales de inventario', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'eliminar')
    or inventario.tiene_permiso('bienes inventariables', 'ver'))
  and inventario.vale_en_alcance(origen_instalacion_id, destino_instalacion_id)
);
create policy vales_insert on inventario.vales_traslado for insert to authenticated with check (
  inventario.tiene_permiso('vales de inventario', 'editar')
  and inventario.vale_en_alcance(origen_instalacion_id, destino_instalacion_id)
);
create policy vales_update on inventario.vales_traslado for update to authenticated using (
  (inventario.tiene_permiso('vales de inventario', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'eliminar'))
  and inventario.vale_en_alcance(origen_instalacion_id, destino_instalacion_id)
) with check (
  (inventario.tiene_permiso('vales de inventario', 'editar')
    or inventario.tiene_permiso('vales de inventario', 'eliminar'))
  and inventario.vale_en_alcance(origen_instalacion_id, destino_instalacion_id)
);

drop policy if exists vales_bienes_select on inventario.vales_bienes;
drop policy if exists vales_bienes_insert on inventario.vales_bienes;
drop policy if exists vales_bienes_delete_borrador on inventario.vales_bienes;
create policy vales_bienes_select on inventario.vales_bienes for select to authenticated using (
  exists (
    select 1 from inventario.vales_traslado as vale
    where vale.id = vale_id
      and inventario.vale_en_alcance(vale.origen_instalacion_id, vale.destino_instalacion_id)
  )
);
create policy vales_bienes_insert on inventario.vales_bienes for insert to authenticated with check (
  inventario.tiene_permiso('vales de inventario', 'editar')
  and exists (
    select 1 from inventario.vales_traslado as vale
    where vale.id = vale_id
      and inventario.vale_en_alcance(vale.origen_instalacion_id, vale.destino_instalacion_id)
  )
);
create policy vales_bienes_delete_borrador on inventario.vales_bienes for delete to authenticated using (
  inventario.tiene_permiso('vales de inventario', 'editar')
  and exists (
    select 1 from inventario.vales_traslado as vale
    where vale.id = vale_id and vale.estado = 'borrador'
      and inventario.vale_en_alcance(vale.origen_instalacion_id, vale.destino_instalacion_id)
  )
);

drop policy if exists mantenimientos_select on inventario.mantenimientos_bien;
drop policy if exists mantenimientos_insert on inventario.mantenimientos_bien;
drop policy if exists mantenimientos_update on inventario.mantenimientos_bien;
create policy mantenimientos_select on inventario.mantenimientos_bien for select to authenticated using (
  (inventario.tiene_permiso('mantenimientos de bienes', 'ver')
    or inventario.tiene_permiso('mantenimientos de bienes', 'editar')
    or inventario.tiene_permiso('bienes inventariables', 'ver'))
  and exists (
    select 1 from inventario.bienes as bien
    where bien.id = bien_id and inventario.instalacion_en_alcance(bien.instalacion_id)
  )
);
create policy mantenimientos_insert on inventario.mantenimientos_bien for insert to authenticated with check (
  inventario.tiene_permiso('mantenimientos de bienes', 'editar')
  and exists (
    select 1 from inventario.bienes as bien
    where bien.id = bien_id and inventario.instalacion_en_alcance(bien.instalacion_id)
  )
);
create policy mantenimientos_update on inventario.mantenimientos_bien for update to authenticated using (
  inventario.tiene_permiso('mantenimientos de bienes', 'editar')
  and exists (
    select 1 from inventario.bienes as bien
    where bien.id = bien_id and inventario.instalacion_en_alcance(bien.instalacion_id)
  )
) with check (
  inventario.tiene_permiso('mantenimientos de bienes', 'editar')
  and exists (
    select 1 from inventario.bienes as bien
    where bien.id = bien_id and inventario.instalacion_en_alcance(bien.instalacion_id)
  )
);

create or replace function public.inventario_obtener_resumen()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not inventario.tiene_permiso('bienes inventariables', 'ver') then
    raise exception using errcode = '42501', message = 'No tiene permiso para consultar el resumen';
  end if;

  return jsonb_build_object(
    'total_bienes', (select count(*) from inventario.bienes as bien where inventario.instalacion_en_alcance(bien.instalacion_id)),
    'valor_total', (select coalesce(sum(bien.valor), 0) from inventario.bienes as bien where inventario.instalacion_en_alcance(bien.instalacion_id)),
    'por_tipo', coalesce((
      select jsonb_agg(to_jsonb(resumen) order by resumen.tipo_bien)
      from (
        select tipo.id as tipo_bien_id, tipo.nombre as tipo_bien, count(bien.id)::integer as cantidad, coalesce(sum(bien.valor), 0) as valor
        from inventario.tipos_bien as tipo
        left join inventario.bienes as bien on bien.tipo_bien_id = tipo.id and inventario.instalacion_en_alcance(bien.instalacion_id)
        group by tipo.id, tipo.nombre
      ) as resumen
    ), '[]'::jsonb),
    'por_instalacion', coalesce((
      select jsonb_agg(to_jsonb(resumen) order by resumen.instalacion)
      from (
        select bien.instalacion_id, instalacion.nombre_instalacion as instalacion, count(bien.id)::integer as cantidad, coalesce(sum(bien.valor), 0) as valor
        from inventario.bienes as bien
        left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = bien.instalacion_id
        where inventario.instalacion_en_alcance(bien.instalacion_id)
        group by bien.instalacion_id, instalacion.nombre_instalacion
      ) as resumen
    ), '[]'::jsonb),
    'ultimos_traslados', coalesce((
      select jsonb_agg(to_jsonb(reciente) order by reciente.fecha_traslado desc, reciente.correlativo desc)
      from (
        select vale.id, vale.correlativo, vale.fecha_traslado, concat_ws(' ', responsable.nombres, responsable.apellidos) as destino_responsable, instalacion.nombre_instalacion as destino_instalacion, count(detalle.bien_id)::integer as cantidad_bienes
        from inventario.vales_traslado as vale
        join inventario.vales_bienes as detalle on detalle.vale_id = vale.id
        left join public.vw_colaboradores as responsable on responsable.id = vale.destino_responsable_id
        left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = vale.destino_instalacion_id
        where vale.estado in ('trasladado', 'cerrado') and inventario.vale_en_alcance(vale.origen_instalacion_id, vale.destino_instalacion_id)
        group by vale.id, responsable.nombres, responsable.apellidos, instalacion.nombre_instalacion
        order by vale.fecha_traslado desc, vale.correlativo desc limit 10
      ) as reciente
    ), '[]'::jsonb),
    'documentacion_pendiente', coalesce((
      select jsonb_agg(to_jsonb(pendiente) order by pendiente.fecha_traslado, pendiente.correlativo)
      from (
        select vale.id, vale.correlativo, vale.fecha_traslado, vale.fecha_recepcion_fisica, vale.fecha_entrega_inventario, vale.enlace_onedrive
        from inventario.vales_traslado as vale
        where vale.estado = 'trasladado'
          and inventario.vale_en_alcance(vale.origen_instalacion_id, vale.destino_instalacion_id)
          and (vale.fecha_recepcion_fisica is null or vale.fecha_entrega_inventario is null or vale.enlace_onedrive is null)
      ) as pendiente
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.inventario_validar_envio_vale(p_vale_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para enviar vales';
  end if;
  if not exists (
    select 1 from inventario.vales_traslado as vale
    where vale.id = p_vale_id
      and vale.estado in ('borrador', 'trasladado')
      and inventario.vale_en_alcance(vale.origen_instalacion_id, vale.destino_instalacion_id)
  ) then
    raise exception using errcode = 'P0001', message = 'El vale no está disponible para envío';
  end if;
end;
$$;

commit;

begin;

create or replace function public.inventario_editar_vale(
  p_vale_id uuid,
  p_origen_responsable_id uuid,
  p_origen_instalacion_id uuid,
  p_destino_responsable_id uuid,
  p_destino_instalacion_id uuid,
  p_bienes uuid[],
  p_observaciones text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vale inventario.vales_traslado%rowtype;
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para editar vales';
  end if;
  select * into v_vale from inventario.vales_traslado where id = p_vale_id for update;
  if v_vale.id is null then raise exception using errcode = 'P0002', message = 'Vale no encontrado'; end if;
  if not inventario.vale_en_alcance(v_vale.origen_instalacion_id, v_vale.destino_instalacion_id)
    or not inventario.vale_en_alcance(p_origen_instalacion_id, p_destino_instalacion_id) then
    raise exception using errcode = '42501', message = 'Las instalaciones del vale están fuera de su alcance';
  end if;
  if v_vale.estado <> 'borrador' then raise exception using errcode = 'P0001', message = 'Solo se pueden editar vales en borrador'; end if;
  if p_origen_responsable_id is null or p_origen_instalacion_id is null
    or p_destino_responsable_id is null or p_destino_instalacion_id is null
    or p_origen_responsable_id = p_destino_responsable_id then
    raise exception using errcode = '22023', message = 'El emisor y el receptor son obligatorios y deben ser distintos';
  end if;
  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0
    or exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id) then
    raise exception using errcode = '22023', message = 'El vale requiere bienes únicos';
  end if;
  if not exists (select 1 from public.vw_colaboradores where id = p_origen_responsable_id)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_origen_instalacion_id)
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id) then
    raise exception using errcode = '22023', message = 'El emisor, receptor o instalación no existen o están inactivos';
  end if;
  if (select count(*) from inventario.bienes as bien where bien.id = any(p_bienes)
    and bien.responsable_id = p_origen_responsable_id and bien.instalacion_id = p_origen_instalacion_id) <> cardinality(p_bienes) then
    raise exception using errcode = '22023', message = 'Todos los bienes deben pertenecer al emisor y su instalación vigente';
  end if;
  update inventario.vales_traslado set
    origen_responsable_id = p_origen_responsable_id,
    origen_instalacion_id = p_origen_instalacion_id,
    destino_responsable_id = p_destino_responsable_id,
    destino_instalacion_id = p_destino_instalacion_id,
    observaciones = nullif(btrim(p_observaciones), '')
  where id = p_vale_id;
  delete from inventario.vales_bienes where vale_id = p_vale_id;
  insert into inventario.vales_bienes (vale_id, bien_id)
  select p_vale_id, bien.id from inventario.bienes as bien where bien.id = any(p_bienes);
  return jsonb_build_object('id', p_vale_id, 'estado', 'borrador');
end;
$$;

revoke all on function public.inventario_editar_vale(uuid, uuid, uuid, uuid, uuid, uuid[], text) from public, anon;
grant execute on function public.inventario_editar_vale(uuid, uuid, uuid, uuid, uuid, uuid[], text) to authenticated;

commit;

begin;

-- Los traslados entrantes pueden contener bienes de una instalación externa.
-- Estas RPC validan el vale explícitamente antes de usar privilegios elevados.
create or replace function public.inventario_crear_vale(
  p_origen_responsable_id uuid,
  p_origen_instalacion_id uuid,
  p_destino_responsable_id uuid,
  p_destino_instalacion_id uuid,
  p_bienes uuid[],
  p_observaciones text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anio integer := extract(year from timezone('America/Guatemala', statement_timestamp()))::integer;
  v_numero integer;
  v_correlativo text;
  v_vale_id uuid;
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para crear vales';
  end if;
  if not inventario.vale_en_alcance(p_origen_instalacion_id, p_destino_instalacion_id) then
    raise exception using errcode = '42501', message = 'Las instalaciones del vale están fuera de su alcance';
  end if;
  if p_origen_responsable_id is null or p_origen_instalacion_id is null
    or p_destino_responsable_id is null or p_destino_instalacion_id is null
    or p_origen_responsable_id = p_destino_responsable_id then
    raise exception using errcode = '22023', message = 'El emisor y el receptor son obligatorios y deben ser distintos';
  end if;
  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0
    or exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id) then
    raise exception using errcode = '23505', message = 'El vale debe contener bienes únicos';
  end if;
  if not exists (select 1 from public.vw_colaboradores where id = p_origen_responsable_id)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_origen_instalacion_id)
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id) then
    raise exception using errcode = '22023', message = 'El emisor, receptor o instalación no existen o están inactivos';
  end if;
  if (select count(*) from inventario.bienes as bien where bien.id = any(p_bienes)
    and bien.responsable_id = p_origen_responsable_id and bien.instalacion_id = p_origen_instalacion_id) <> cardinality(p_bienes) then
    raise exception using errcode = '22023', message = 'Todos los bienes deben pertenecer al emisor y su instalación vigente';
  end if;

  insert into inventario.correlativos_vale as contador (anio, ultimo_numero) values (v_anio, 1)
  on conflict (anio) do update set ultimo_numero = contador.ultimo_numero + 1
  returning ultimo_numero into v_numero;
  v_correlativo := format('SGN-%s-%s', lpad(v_numero::text, 3, '0'), v_anio);
  insert into inventario.vales_traslado (
    anio, numero, correlativo, origen_responsable_id, origen_instalacion_id,
    destino_responsable_id, destino_instalacion_id, observaciones, creado_por
  ) values (
    v_anio, v_numero, v_correlativo, p_origen_responsable_id, p_origen_instalacion_id,
    p_destino_responsable_id, p_destino_instalacion_id, nullif(btrim(p_observaciones), ''), auth.uid()
  ) returning id into v_vale_id;
  insert into inventario.vales_bienes (vale_id, bien_id)
  select v_vale_id, bien.id from inventario.bienes as bien where bien.id = any(p_bienes);
  return jsonb_build_object('id', v_vale_id, 'correlativo', v_correlativo, 'estado', 'borrador');
end;
$$;

create or replace function public.inventario_obtener_vale(p_vale_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_vale jsonb;
begin
  if not inventario.tiene_permiso('vales de inventario', 'ver') then
    raise exception using errcode = '42501', message = 'No tiene permiso para consultar vales';
  end if;
  select to_jsonb(vale) into v_vale
  from public.vw_inventario_vales as vale
  where vale.id = p_vale_id
    and inventario.vale_en_alcance(vale.origen_instalacion_id, vale.destino_instalacion_id);
  if v_vale is null then
    raise exception using errcode = 'P0002', message = 'Vale no encontrado';
  end if;
  return jsonb_build_object('vale', v_vale, 'bienes', coalesce((
    select jsonb_agg(jsonb_build_object(
      'bien_id', detalle.bien_id, 'numero_inventario', bien.numero_inventario,
      'descripcion', bien.descripcion, 'serie', bien.serie, 'valor', bien.valor,
      'origen_responsable_id', vale.origen_responsable_id,
      'origen_responsable', concat_ws(' ', responsable.nombres, responsable.apellidos),
      'origen_instalacion_id', vale.origen_instalacion_id,
      'origen_instalacion', instalacion.nombre_instalacion
    ) order by bien.numero_inventario)
    from inventario.vales_bienes as detalle
    join inventario.vales_traslado as vale on vale.id = detalle.vale_id
    join inventario.bienes as bien on bien.id = detalle.bien_id
    left join public.vw_colaboradores as responsable on responsable.id = vale.origen_responsable_id
    left join public.vw_instalaciones_deportivas as instalacion on instalacion.id = vale.origen_instalacion_id
    where detalle.vale_id = p_vale_id
  ), '[]'::jsonb));
end;
$$;

revoke all on function public.inventario_crear_vale(uuid, uuid, uuid, uuid, uuid[], text), public.inventario_obtener_vale(uuid) from public, anon;
grant execute on function public.inventario_crear_vale(uuid, uuid, uuid, uuid, uuid[], text), public.inventario_obtener_vale(uuid) to authenticated;

commit;

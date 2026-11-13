begin;

alter table infraestructura_privado.areas_gestion_auditoria
  drop constraint if exists areas_gestion_auditoria_entidad_check;

alter table infraestructura_privado.areas_gestion_auditoria
  add constraint areas_gestion_auditoria_entidad_check
  check (entidad in ('area', 'elemento', 'tipo_elemento', 'tipo_area'));

create or replace function infraestructura_privado.registrar_auditoria_areas_gestion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entidad text;
  v_area_id uuid;
  v_operacion text;
begin
  new.actualizado_por := (select auth.uid());
  new.actualizado_at := statement_timestamp();

  if tg_table_name = 'areas_instalacion' then
    v_entidad := 'area';
    v_area_id := new.id;
  elsif tg_table_name = 'area_elementos' then
    v_entidad := 'elemento';
    v_area_id := new.area_id;
  elsif tg_table_name = 'tipos_area' then
    v_entidad := 'tipo_area';
    v_area_id := null;
  else
    v_entidad := 'tipo_elemento';
    v_area_id := null;
  end if;

  if tg_op = 'INSERT' then
    v_operacion := 'crear';
  elsif new.es_activo is distinct from old.es_activo then
    v_operacion := case when coalesce(new.es_activo, false) then 'activar' else 'desactivar' end;
  else
    v_operacion := 'editar';
  end if;

  insert into infraestructura_privado.areas_gestion_auditoria (
    entidad,
    entidad_id,
    area_id,
    operacion,
    datos_anteriores,
    datos_nuevos,
    cambiado_por,
    cambiado_at
  ) values (
    v_entidad,
    new.id,
    v_area_id,
    v_operacion,
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new),
    new.actualizado_por,
    new.actualizado_at
  );

  return new;
end;
$$;

revoke all on function infraestructura_privado.registrar_auditoria_areas_gestion() from public, anon, authenticated;

drop trigger if exists tipos_area_auditar_cambio on infraestructura.tipos_area;
create trigger tipos_area_auditar_cambio
before insert or update on infraestructura.tipos_area
for each row execute function infraestructura_privado.registrar_auditoria_areas_gestion();

create or replace function public.areas_tipo_area_guardar(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(coalesce(p_datos ->> 'id', ''), '')::uuid;
  v_nombre text;
  v_guardado jsonb;
begin
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception using errcode = '22023', message = 'Los datos del tipo de área son obligatorios.';
  end if;

  if v_id is null then
    if not infraestructura_privado.tiene_permiso_areas('eliminar') then
      raise exception using errcode = '42501', message = 'Crear tipos de área requiere permiso de eliminación.';
    end if;
  elsif not infraestructura_privado.tiene_permiso_areas('editar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para editar tipos de área.';
  end if;

  v_nombre := regexp_replace(btrim(coalesce(p_datos ->> 'nombre', '')), '[[:space:]]+', ' ', 'g');
  if length(v_nombre) < 2 or length(v_nombre) > 160 then
    raise exception using errcode = '22023', message = 'El nombre del tipo de área debe tener entre 2 y 160 caracteres.';
  end if;

  if exists (
    select 1
    from infraestructura.tipos_area as existente
    where existente.id is distinct from v_id
      and lower(regexp_replace(btrim(existente.nombre), '[[:space:]]+', ' ', 'g')) = lower(v_nombre)
  ) then
    raise exception using errcode = '23505', message = 'Ya existe un tipo de área con ese nombre.';
  end if;

  if v_id is null then
    insert into infraestructura.tipos_area (nombre, es_activo)
    values (v_nombre, true)
    returning id into v_id;
  else
    if not exists (select 1 from infraestructura.tipos_area as tipo where tipo.id = v_id) then
      raise exception using errcode = 'P0002', message = 'El tipo de área no existe.';
    end if;
    update infraestructura.tipos_area
    set nombre = v_nombre
    where id = v_id;
  end if;

  select to_jsonb(tipo) into v_guardado
  from infraestructura.tipos_area as tipo
  where tipo.id = v_id;

  return v_guardado;
end;
$$;

create or replace function public.areas_tipo_area_cambiar_estado(p_id uuid, p_es_activo boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guardado jsonb;
begin
  if not infraestructura_privado.tiene_permiso_areas('eliminar') then
    raise exception using errcode = '42501', message = 'No tienes permiso para eliminar o reactivar tipos de área.';
  end if;
  if p_id is null or p_es_activo is null then
    raise exception using errcode = '22023', message = 'El tipo de área y el estado son obligatorios.';
  end if;
  if not exists (select 1 from infraestructura.tipos_area as tipo where tipo.id = p_id) then
    raise exception using errcode = 'P0002', message = 'El tipo de área no existe.';
  end if;

  update infraestructura.tipos_area
  set es_activo = p_es_activo
  where id = p_id;

  select to_jsonb(tipo) into v_guardado
  from infraestructura.tipos_area as tipo
  where tipo.id = p_id;

  return v_guardado;
end;
$$;

revoke all on function public.areas_tipo_area_guardar(jsonb) from public, anon;
revoke all on function public.areas_tipo_area_cambiar_estado(uuid, boolean) from public, anon;
grant execute on function public.areas_tipo_area_guardar(jsonb) to authenticated;
grant execute on function public.areas_tipo_area_cambiar_estado(uuid, boolean) to authenticated;

comment on function public.areas_tipo_area_guardar is
  'Crea tipos de área con permiso de eliminación y edita su nombre con permiso de edición.';
comment on function public.areas_tipo_area_cambiar_estado is
  'Elimina del catálogo o reactiva un tipo de área sin borrar las áreas históricas.';

notify pgrst, 'reload schema';

commit;

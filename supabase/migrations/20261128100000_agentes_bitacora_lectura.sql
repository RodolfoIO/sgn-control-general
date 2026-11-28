-- Lectura de la bitácora desde la aplicación, para que administración y los dueños del
-- producto puedan validar lo que hace el asistente.
--
-- `agentes` no se expone en PostgREST (D-007), así que la lectura pasa por dos funciones en
-- `public`. Ambas son SECURITY INVOKER: la RLS de la bitácora (solo administración) sigue
-- siendo la barrera; además comprueban `agentes.es_administrador()` para responder 42501 en
-- lugar de una lista vacía. No amplían permisos ni permiten escribir.

begin;

create function public.agentes_bitacora_consultas(
  p_desde timestamptz default null,
  p_hasta timestamptz default null,
  p_estado text default null,
  p_texto text default null,
  p_valoracion text default null,
  p_limite integer default 25,
  p_desplazamiento integer default 0
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_resultado jsonb;
  v_texto text := nullif(btrim(p_texto), '');
  v_limite integer := least(greatest(coalesce(p_limite, 25), 1), 100);
  v_desplazamiento integer := greatest(coalesce(p_desplazamiento, 0), 0);
begin
  if not agentes.es_administrador() then
    raise exception using
      errcode = '42501',
      message = 'Solo administración puede consultar la bitácora';
  end if;

  with trazas as (
    select
      l.trace_id,
      (array_agg(l.usuario_id order by l.id))[1] as usuario_id,
      min(l.inicio) as inicio,
      max(coalesce(l.fin, l.inicio)) as fin,
      -- Estado final de la consulta: el de la última fila escrita.
      (array_agg(l.estado order by l.id desc) filter (where l.estado is not null))[1] as estado,
      (array_agg(l.entrada order by l.id))[1] as primera_entrada,
      count(*) as pasos,
      coalesce(sum(l.tokens_entrada), 0) as tokens_entrada,
      coalesce(sum(l.tokens_salida), 0) as tokens_salida,
      array_remove(array_agg(distinct l.proveedor), 'ninguno') as proveedores
    from agentes.agent_execution_log as l
    group by l.trace_id
    having (p_desde is null or min(l.inicio) >= p_desde)
       and (p_hasta is null or min(l.inicio) < p_hasta)
  ),
  con_pregunta as (
    select
      t.*,
      -- `entrada` es JSON recortado a 2000 caracteres: puede no ser JSON válido, así que
      -- la pregunta se extrae como cadena JSON y solo esa cadena se decodifica.
      coalesce(
        (('"' || substring(t.primera_entrada from '"pregunta":"((?:[^"\\]|\\.)*)"') || '"')::jsonb) #>> '{}',
        t.primera_entrada
      ) as pregunta
    from trazas as t
  ),
  completas as (
    select
      c.*,
      f.util,
      f.comentario,
      f.valoraciones
    from con_pregunta as c
    left join lateral (
      select
        (array_agg(v.util order by v.updated_at desc))[1] as util,
        (array_agg(v.comentario order by v.updated_at desc))[1] as comentario,
        count(*) as valoraciones
      from agentes.agent_feedback as v
      where v.trace_id = c.trace_id
    ) as f on true
  ),
  filtradas as (
    select *
    from completas as c
    where (p_estado is null or c.estado = p_estado)
      and (
        v_texto is null
        or strpos(lower(c.pregunta), lower(v_texto)) > 0
        or strpos(c.trace_id::text, lower(v_texto)) > 0
      )
      and (
        p_valoracion is null
        or (p_valoracion = 'util' and c.util is true)
        or (p_valoracion = 'no_util' and c.util is false)
        or (p_valoracion = 'sin' and c.util is null)
      )
  ),
  resumen as (
    select jsonb_build_object(
      'total', count(*),
      'utiles', count(*) filter (where f.util is true),
      'no_utiles', count(*) filter (where f.util is false),
      'p50_ms', round((percentile_cont(0.5) within group (order by extract(epoch from (f.fin - f.inicio)) * 1000))::numeric),
      'p95_ms', round((percentile_cont(0.95) within group (order by extract(epoch from (f.fin - f.inicio)) * 1000))::numeric),
      'tokens_entrada', coalesce(sum(f.tokens_entrada), 0),
      'tokens_salida', coalesce(sum(f.tokens_salida), 0),
      -- Solo gasto real: el proveedor falso registra modelos y tokens pero no cuesta.
      'usd_estimado', (
        select sum(k.usd_estimado)
        from agentes.costo_ejecucion as k
        where k.proveedor = 'openai'
          and k.trace_id in (select x.trace_id from filtradas as x)
      ),
      'por_estado', coalesce((
        select jsonb_object_agg(e.estado, e.n)
        from (
          select coalesce(x.estado, 'SIN_ESTADO') as estado, count(*) as n
          from filtradas as x
          group by 1
        ) as e
      ), '{}'::jsonb)
    ) as datos
    from filtradas as f
  ),
  pagina as (
    select *
    from filtradas
    order by inicio desc, trace_id
    limit v_limite offset v_desplazamiento
  )
  select jsonb_build_object(
    'resumen', (select datos from resumen),
    'consultas', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'trace_id', p.trace_id,
          'inicio', p.inicio,
          'duracion_ms', round((extract(epoch from (p.fin - p.inicio)) * 1000)::numeric),
          'usuario_nombre', u.nombre,
          'usuario_correo', u.correo,
          'pregunta', p.pregunta,
          'estado', p.estado,
          'pasos', p.pasos,
          'tokens_entrada', p.tokens_entrada,
          'tokens_salida', p.tokens_salida,
          'proveedores', to_jsonb(p.proveedores),
          'util', p.util,
          'comentario', p.comentario,
          'valoraciones', p.valoraciones
        )
        order by p.inicio desc, p.trace_id
      )
      from pagina as p
      left join lateral (
        select
          btrim(concat_ws(' ', perfil.nombres, perfil.apellidos)) as nombre,
          perfil.correo_institucional as correo
        from public.vw_perfil as perfil
        where perfil.user_id = p.usuario_id
        limit 1
      ) as u on true
    ), '[]'::jsonb)
  )
  into v_resultado;

  return v_resultado;
end;
$$;

create function public.agentes_bitacora_detalle(p_trace_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not agentes.es_administrador() then
    raise exception using
      errcode = '42501',
      message = 'Solo administración puede consultar la bitácora';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', l.id,
        'agente', l.agente,
        'proveedor', l.proveedor,
        'modelo', l.modelo,
        'esfuerzo', l.esfuerzo,
        'inicio', l.inicio,
        'duracion_ms', round((extract(epoch from (l.fin - l.inicio)) * 1000)::numeric),
        'estado', l.estado,
        'entrada', l.entrada,
        'salida', l.salida,
        'herramientas', l.herramientas,
        'tokens_entrada', l.tokens_entrada,
        'tokens_cache', l.tokens_cache,
        'tokens_salida', l.tokens_salida,
        'tokens_razonamiento', l.tokens_razonamiento,
        'error', l.error
      )
      order by l.id
    )
    from agentes.agent_execution_log as l
    where l.trace_id = p_trace_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.agentes_bitacora_consultas(timestamptz, timestamptz, text, text, text, integer, integer)
  from public, anon;
grant execute on function public.agentes_bitacora_consultas(timestamptz, timestamptz, text, text, text, integer, integer)
  to authenticated;
revoke all on function public.agentes_bitacora_detalle(uuid) from public, anon;
grant execute on function public.agentes_bitacora_detalle(uuid) to authenticated;

comment on function public.agentes_bitacora_consultas(timestamptz, timestamptz, text, text, text, integer, integer) is
  'Bitácora del asistente agrupada por consulta, con resumen. Solo administración.';
comment on function public.agentes_bitacora_detalle(uuid) is
  'Pasos de una consulta de la bitácora del asistente. Solo administración.';

commit;

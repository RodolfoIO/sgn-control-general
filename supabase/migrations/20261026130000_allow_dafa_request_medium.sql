-- Allow events registered through the DAFA system as a request medium.
alter table eventos.registros
  drop constraint if exists eventos_registros_medio_solicitud_check;

alter table eventos.registros
  add constraint eventos_registros_medio_solicitud_check check (
    medio_solicitud is null or medio_solicitud in (
      'Gerencia',
      'Localmente',
      'Solicitud por escrito',
      'Sistema de la DAFA'
    )
  );

-- Keep the RPC validation in sync with the table constraint and the UI options.
do $$
declare
  v_function regprocedure :=
    'public.eventos_guardar_registro(uuid,uuid,date,date,time without time zone,time without time zone,integer,smallint,smallint,smallint,boolean,text,text,bigint,boolean)'::regprocedure;
  v_definition text;
  v_updated_definition text;
begin
  v_definition := pg_catalog.pg_get_functiondef(v_function);
  v_updated_definition := pg_catalog.replace(
    v_definition,
    '''Gerencia'', ''Localmente'', ''Solicitud por escrito''',
    '''Gerencia'', ''Localmente'', ''Solicitud por escrito'', ''Sistema de la DAFA'''
  );

  if v_updated_definition = v_definition then
    raise exception 'Could not find the medio_solicitud allowlist in eventos_guardar_registro.';
  end if;

  execute v_updated_definition;
end;
$$;

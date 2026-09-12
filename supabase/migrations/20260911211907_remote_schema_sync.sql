SET local check_function_bodies = off;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "service_role";

REVOKE ALL ON TABLE "public"."paginas" FROM "anon";

REVOKE ALL ON TABLE "public"."paginas" FROM "service_role";

DROP POLICY "deactivate_job_positions_by_delete_permission" ON "rrhh"."plazas";

DROP POLICY "read_job_positions_by_page_permission" ON "rrhh"."plazas";

DROP POLICY "create_job_titles_by_edit_permission" ON "rrhh"."puestos";

DROP POLICY "deactivate_job_titles_by_delete_permission" ON "rrhh"."puestos";

DROP POLICY "read_job_titles_by_page_permission" ON "rrhh"."puestos";

DROP POLICY "delete_own_visit_facilities" ON "visitas"."informe_instalaciones";

DROP POLICY "delete_own_visit_reports" ON "visitas"."reportes";

DROP VIEW "public"."vw_informe_instalacion_reporte";

DROP VIEW "public"."vw_informe_instalacion";

DROP VIEW "public"."vw_informe_visitas";

DROP VIEW "public"."vw_inventario_bienes";

DROP VIEW "public"."vw_inventario_historial_traslados";

DROP VIEW "public"."vw_inventario_vales";

DROP VIEW "public"."vw_colaboradores";

DROP VIEW "public"."vw_perfil";

DROP VIEW "public"."vw_roles_areas";

ALTER TABLE "autorizacion"."acceso_paginas"
  DROP CONSTRAINT "acceso_paginas_area_id_fkey";

ALTER TABLE "autorizacion"."areas"
  DROP CONSTRAINT "areas_area_key";

ALTER TABLE "autorizacion"."perfil"
  DROP CONSTRAINT "perfil_area_id_fkey";

ALTER TABLE "autorizacion"."areas"
  DROP CONSTRAINT "areas_pkey";

ALTER TABLE "infraestructura"."instalaciones_deportivas"
  DROP CONSTRAINT "instalaciones_deportivas_tipo_instalacion_id_fkey";

ALTER TABLE "rrhh"."colaborador_plaza"
  DROP CONSTRAINT "colaborador_plaza_renglon_id_fkey";

ALTER TABLE "rrhh"."renglones"
  DROP CONSTRAINT "renglones_nombre_key";

ALTER TABLE "rrhh"."renglones"
  DROP CONSTRAINT "renglones_pkey";

ALTER TABLE "rrhh"."renglones"
  DROP CONSTRAINT "renglones_renglon_key";

CREATE SCHEMA "financiero";

ALTER TABLE "autorizacion"."acceso_paginas"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "autorizacion"."areas"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "autorizacion"."perfil"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "autorizacion"."roles"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "financiero"."traslados_presupuestarios" (
  "id"               uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "created_at"       timestamp with time zone NOT NULL DEFAULT now(),
  "ejercicio_fiscal" text,
  "documento"        text,
  "monto"            numeric,
  "fecha"            date,
  "es_credito"       boolean                  NOT NULL DEFAULT true,
  "accion"           text,
  "destino"          text,
  "observaciones"    text,
  CONSTRAINT "traslados_presupuestarios_pkey" PRIMARY KEY (id)
);

ALTER TABLE "financiero"."traslados_presupuestarios"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "infraestructura"."instalaciones_deportivas"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "infraestructura"."nombres_externos"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "infraestructura"."regiones"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "infraestructura"."tipos_instalacion"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."accesos" (
  "id"                uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  "nombre"            text                     NOT NULL,
  "enlace"            text                     NOT NULL,
  "coordinacion"      text                     NOT NULL,
  "etiquetas"         text[],
  "roles_autorizados" text[],
  "areas_autorizadas" text[],
  CONSTRAINT "accesos_enlace_key" UNIQUE (enlace),
  CONSTRAINT "accesos_nombre_key" UNIQUE (nombre),
  CONSTRAINT "accesos_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."accesos"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."paginas"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "rrhh"."colaborador_plaza"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "rrhh"."colaboradores"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "rrhh"."contacto_emergencia"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "rrhh"."contacto"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "rrhh"."hijos_colaborador"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "rrhh"."informacion_academica"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "rrhh"."renglones"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "visitas"."informe_instalaciones"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "visitas"."informes"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "visitas"."reportes"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "inventario"."bienes"
  ALTER COLUMN "es_fungible" DROP NOT NULL;

CREATE OR REPLACE FUNCTION autorizacion.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public', 'auth', 'autorizacion', 'rrhh'
  AS $function$
DECLARE
    v_colaborador_id uuid;
    v_perfil_id uuid;

    v_rol_id uuid;
    v_area_id uuid;
BEGIN
    /*
      Buscar colaborador por correo
    */
    SELECT c.colaborador_id
    INTO v_colaborador_id
    FROM rrhh.contacto c
    WHERE LOWER(c.correo_institucional) = LOWER(NEW.email)
       OR LOWER(c.correo_personal) = LOWER(NEW.email)
    LIMIT 1;

    -- Si no existe colaborador relacionado
    IF v_colaborador_id IS NULL THEN
        RETURN NEW;
    END IF;

    /*
      Obtener rol y área desde metadata
    */
    v_rol_id := NULLIF(
        NEW.raw_user_meta_data->>'rol_id',
        ''
    )::uuid;

    v_area_id := NULLIF(
        NEW.raw_user_meta_data->>'area_id',
        ''
    )::uuid;

    /*
      Crear perfil
    */
    INSERT INTO autorizacion.perfil (
        user_id,
        colaborador_id,
        rol_id,
        area_id
    )
    VALUES (
        NEW.id,
        v_colaborador_id,
        v_rol_id,
        v_area_id
    )
    ON CONFLICT (user_id)
    DO UPDATE SET
        colaborador_id = EXCLUDED.colaborador_id,
        rol_id = EXCLUDED.rol_id,
        area_id = EXCLUDED.area_id
    RETURNING id INTO v_perfil_id;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.inventario_crear_vale (
  p_origen_responsable_id  uuid,
  p_origen_instalacion_id  uuid,
  p_destino_responsable_id uuid,
  p_destino_instalacion_id uuid,
  p_bienes                 uuid[],
  p_observaciones          text   DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_anio integer := extract(year from timezone('America/Guatemala', statement_timestamp()))::integer;
  v_numero integer;
  v_correlativo text;
  v_vale_id uuid;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para crear vales';
  end if;
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada';
  end if;
  if p_origen_responsable_id is null or p_origen_instalacion_id is null
    or p_destino_responsable_id is null or p_destino_instalacion_id is null
    or p_origen_responsable_id = p_destino_responsable_id then
    raise exception using errcode = '22023', message = 'El emisor y el receptor son obligatorios y deben ser distintos';
  end if;
  if cardinality(p_bienes) is null or cardinality(p_bienes) = 0 then
    raise exception using errcode = '22023', message = 'El vale debe contener al menos un bien';
  end if;
  if exists (select 1 from unnest(p_bienes) as bien_id where bien_id is null)
    or cardinality(p_bienes) <> (select count(distinct bien_id) from unnest(p_bienes) as bien_id) then
    raise exception using errcode = '23505', message = 'Un bien no puede repetirse dentro del vale';
  end if;

  if not exists (select 1 from public.vw_colaboradores where id = p_origen_responsable_id)
    or not exists (select 1 from public.vw_instalaciones_deportivas where id = p_origen_instalacion_id)
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo) then
    raise exception using errcode = '22023', message = 'El emisor o su instalación no existen, o el receptor está inactivo';
  end if;
  if not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id) then
    raise exception using errcode = '22023', message = 'La instalación de destino no existe';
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
$function$;

CREATE OR REPLACE FUNCTION public.inventario_editar_vale (
  p_vale_id                uuid,
  p_origen_responsable_id  uuid,
  p_origen_instalacion_id  uuid,
  p_destino_responsable_id uuid,
  p_destino_instalacion_id uuid,
  p_bienes                 uuid[],
  p_observaciones          text   DEFAULT NULL::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare v_estado text;
begin
  if not inventario.tiene_permiso('vales de inventario', 'editar') then
    raise exception using errcode = '42501', message = 'No tiene permiso para editar vales';
  end if;
  select estado into v_estado from inventario.vales_traslado where id = p_vale_id for update;
  if v_estado is null then raise exception using errcode = 'P0002', message = 'Vale no encontrado'; end if;
  if v_estado <> 'borrador' then raise exception using errcode = 'P0001', message = 'Solo se pueden editar vales en borrador'; end if;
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
    or not exists (select 1 from public.vw_colaboradores where id = p_destino_responsable_id and es_activo) then
    raise exception using errcode = '22023', message = 'El emisor o su instalación no existen, o el receptor está inactivo';
  end if;
  if not exists (select 1 from public.vw_instalaciones_deportivas where id = p_destino_instalacion_id) then
    raise exception using errcode = '22023', message = 'La instalación de destino no existe';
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
$function$;

CREATE OR REPLACE FUNCTION public.inventario_finalizar_entrega_vale (
  p_intento_id uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare v_intento inventario.vales_entregas_correo%rowtype; v_vale inventario.vales_traslado%rowtype; v_fecha date := timezone('America/Guatemala', statement_timestamp())::date;
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'editar') then raise exception using errcode = '42501', message = 'No tiene permiso para completar entregas'; end if;
  select * into v_intento from inventario.vales_entregas_correo where id = p_intento_id for update;
  if v_intento.id is null or v_intento.solicitado_por <> auth.uid() then raise exception using errcode = '42501', message = 'Intento de envío no disponible'; end if;
  select * into v_vale from inventario.vales_traslado where id = v_intento.vale_id for update;
  if v_intento.estado = 'enviado' then return jsonb_build_object('id', v_vale.id, 'estado', v_vale.estado, 'fecha_traslado', v_vale.fecha_traslado); end if;
  if v_intento.estado <> 'reservado' then raise exception using errcode = 'P0001', message = 'El intento no está activo'; end if;
  if v_vale.estado = 'trasladado' then update inventario.vales_entregas_correo set estado = 'enviado', enviado_at = statement_timestamp(), error = null where id = v_intento.id; return jsonb_build_object('id', v_vale.id, 'estado', v_vale.estado, 'fecha_traslado', v_vale.fecha_traslado); end if;
  if v_vale.estado <> 'borrador' then raise exception using errcode = 'P0001', message = 'El vale no está disponible para envío'; end if;
  perform bien.id from inventario.bienes bien join inventario.vales_bienes detalle on detalle.bien_id = bien.id where detalle.vale_id = v_vale.id order by bien.id for update of bien;
  if exists (select 1 from inventario.vales_bienes detalle join inventario.bienes bien on bien.id = detalle.bien_id where detalle.vale_id = v_vale.id and (bien.responsable_id is distinct from v_vale.origen_responsable_id or bien.instalacion_id is distinct from v_vale.origen_instalacion_id)) then raise exception using errcode = '40001', message = 'El origen de uno o más bienes cambió; actualice el borrador'; end if;
  perform pg_catalog.set_config('inventario.confirmando_vale', '1', true);
  update inventario.bienes bien set responsable_id = v_vale.destino_responsable_id, instalacion_id = v_vale.destino_instalacion_id from inventario.vales_bienes detalle where detalle.vale_id = v_vale.id and detalle.bien_id = bien.id;
  update inventario.vales_traslado set fecha_traslado = v_fecha, estado = 'trasladado' where id = v_vale.id;
  update inventario.vales_entregas_correo set estado = 'enviado', enviado_at = statement_timestamp(), error = null where id = v_intento.id;
  return jsonb_build_object('id', v_vale.id, 'estado', 'trasladado', 'fecha_traslado', v_fecha);
end;
$function$;

CREATE OR REPLACE FUNCTION public.inventario_obtener_contactos_vale (
  p_vale_id uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare v_vale inventario.vales_traslado%rowtype;
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'ver') then raise exception using errcode = '42501', message = 'No tiene permiso para consultar destinatarios de vales'; end if;
  select * into v_vale from inventario.vales_traslado where id = p_vale_id;
  if v_vale.id is null then raise exception using errcode = 'P0002', message = 'Vale no encontrado'; end if;
  if v_vale.estado not in ('borrador', 'trasladado') then raise exception using errcode = 'P0001', message = 'El vale no está disponible para envío'; end if;
  return jsonb_build_object('destino_responsable_id', v_vale.destino_responsable_id, 'contactos', coalesce((select jsonb_agg(jsonb_build_object('colaborador_id', c.id, 'nombre', concat_ws(' ', c.nombres, c.apellidos), 'correo', coalesce(nullif(btrim(ct.correo_institucional), ''), nullif(btrim(ct.correo_personal), '')), 'tipo_correo', case when nullif(btrim(ct.correo_institucional), '') is not null then 'institucional' when nullif(btrim(ct.correo_personal), '') is not null then 'personal' else null end, 'es_destino', c.id = v_vale.destino_responsable_id) order by (c.id = v_vale.destino_responsable_id) desc, c.nombres, c.apellidos) from rrhh.colaboradores c left join rrhh.contacto ct on ct.colaborador_id = c.id where c.id in (v_vale.origen_responsable_id, v_vale.destino_responsable_id)), '[]'::jsonb));
end;
$function$;

CREATE OR REPLACE FUNCTION public.inventario_reservar_entrega_vale (
  p_vale_id            uuid,
  p_clave_idempotencia uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare v_vale inventario.vales_traslado%rowtype; v_intento inventario.vales_entregas_correo%rowtype;
begin
  if auth.uid() is null or not inventario.tiene_permiso('vales de inventario', 'editar') then raise exception using errcode = '42501', message = 'No tiene permiso para enviar vales'; end if;
  select * into v_vale from inventario.vales_traslado where id = p_vale_id for update;
  if v_vale.id is null or v_vale.estado not in ('borrador', 'trasladado') then raise exception using errcode = 'P0001', message = 'El vale no está disponible para envío'; end if;
  select * into v_intento from inventario.vales_entregas_correo where vale_id = p_vale_id and clave_idempotencia = p_clave_idempotencia for update;
  if v_intento.id is not null then return jsonb_build_object('intento_id', v_intento.id, 'estado', v_intento.estado, 'fecha_traslado', v_vale.fecha_traslado); end if;
  if exists (select 1 from inventario.vales_entregas_correo where vale_id = p_vale_id and estado = 'reservado') then raise exception using errcode = '55P03', message = 'El vale ya tiene un envío en curso'; end if;
  if v_vale.estado = 'borrador' and not exists (select 1 from inventario.vales_bienes where vale_id = p_vale_id) then raise exception using errcode = '22023', message = 'El vale no contiene bienes'; end if;
  insert into inventario.vales_entregas_correo (vale_id, clave_idempotencia, solicitado_por, estado) values (p_vale_id, p_clave_idempotencia, auth.uid(), 'reservado') returning * into v_intento;
  return jsonb_build_object('intento_id', v_intento.id, 'estado', v_intento.estado, 'fecha_traslado', v_vale.fecha_traslado);
end;
$function$;

CREATE OR REPLACE FUNCTION rrhh.registrar_retiro_colaborador (
  p_id_colaborador_plaza uuid,
  p_fecha_fin            date,
  p_motivo_retiro        text
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
DECLARE
  v_colaborador_id UUID;
  v_plaza_id UUID;
BEGIN
  -- 1. Actualizar la tabla colaborador_plaza y obtener los IDs relacionales
  UPDATE rrhh.colaborador_plaza
  SET fecha_fin = p_fecha_fin,
      motivo_retiro = p_motivo_retiro
  WHERE id = p_id_colaborador_plaza
  RETURNING colaborador_id, plaza_id INTO v_colaborador_id, v_plaza_id;

  -- Validar si el registro existía
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se encontró el registro con el ID proporcionado.';
  END IF;

  -- 2. Actualizar la plaza a vacante (true)
--  UPDATE rrhh.plazas
--  SET es_vacante = true
--  WHERE id = v_plaza_id;

  -- 3. Actualizar al colaborador a inactivo (false)
  UPDATE rrhh.colaboradores
  SET es_activo = false
  WHERE id = v_colaborador_id;

END;
$function$;

ALTER TABLE "autorizacion"."areas"
  ADD CONSTRAINT "area_nombre_key" UNIQUE (area);

ALTER TABLE "autorizacion"."areas"
  ADD CONSTRAINT "area_pkey" PRIMARY KEY (id);

ALTER TABLE "autorizacion"."acceso_paginas"
  ADD CONSTRAINT "acceso_paginas_area_id_fkey" FOREIGN KEY (area_id) REFERENCES autorizacion.areas(id);

ALTER TABLE "autorizacion"."perfil"
  ADD CONSTRAINT "perfil_area_id_fkey" FOREIGN KEY (area_id) REFERENCES autorizacion.areas(id);

ALTER TABLE "infraestructura"."instalaciones_deportivas"
  ADD CONSTRAINT "instalaciones_deportivas_tipo_id_fkey" FOREIGN KEY (tipo_instalacion_id) REFERENCES infraestructura.tipos_instalacion(id);

ALTER TABLE "inventario"."bienes"
  ADD CONSTRAINT "bienes_numero_inventario_key" UNIQUE (numero_inventario);

ALTER TABLE "inventario"."bienes"
  ADD CONSTRAINT "bienes_numero_inventario_normalizado_key" UNIQUE (numero_inventario_normalizado);

ALTER TABLE "rrhh"."plazas"
  ADD CONSTRAINT "plazas_check" CHECK (true);

ALTER TABLE "rrhh"."renglones"
  ADD CONSTRAINT "renglon_0_nombre_key" UNIQUE (nombre);

ALTER TABLE "rrhh"."renglones"
  ADD CONSTRAINT "renglon_0_pkey" PRIMARY KEY (id);

ALTER TABLE "rrhh"."colaborador_plaza"
  ADD CONSTRAINT "colaborador_plaza_renglon_id_fkey" FOREIGN KEY (renglon_id) REFERENCES rrhh.renglones(id);

ALTER TABLE "rrhh"."renglones"
  ADD CONSTRAINT "renglon_0_renglon_key" UNIQUE (renglon);

CREATE VIEW "public"."vw_colaboradores" AS  SELECT c.id,
    c.nombres,
    c.apellidos,
    c.fecha_nacimiento,
    c.lugar_nacimiento,
    c.estado_civil,
    c.es_femenino,
    c.dpi,
    c.nit,
    c.es_activo,
    plaza_actual.puesto,
    plaza_actual.instalacion,
    plaza_actual.instalacion_id,
    plaza_actual.colaborador_plaza_id,
    plaza_actual.renglon,
    ( SELECT row_to_json(ct.*) AS row_to_json
           FROM rrhh.contacto ct
          WHERE (ct.colaborador_id = c.id)
         LIMIT 1) AS contacto,
    ( SELECT COALESCE(json_agg(ce.*), '[]'::json) AS "coalesce"
           FROM rrhh.contacto_emergencia ce
          WHERE (ce.colaborador_id = c.id)) AS contactos_emergencia,
    ( SELECT COALESCE(json_agg(ia.*), '[]'::json) AS "coalesce"
           FROM rrhh.informacion_academica ia
          WHERE (ia.colaborador_id = c.id)) AS informacion_academica,
    ( SELECT COALESCE(json_agg(json_build_object('id', cp_hist.id, 'plaza_id', cp_hist.plaza_id, 'fecha_inicio', cp_hist.fecha_inicio, 'fecha_fin', cp_hist.fecha_fin, 'puesto', puesto_hist.nombre, 'instalacion', inst_hist.nombre, 'instalacion_id', inst_hist.id) ORDER BY cp_hist.fecha_inicio DESC), '[]'::json) AS "coalesce"
           FROM (((rrhh.colaborador_plaza cp_hist
             LEFT JOIN rrhh.plazas p_hist ON ((p_hist.id = cp_hist.plaza_id)))
             LEFT JOIN rrhh.puestos puesto_hist ON ((puesto_hist.id = p_hist.puesto_id)))
             LEFT JOIN infraestructura.instalaciones_deportivas inst_hist ON ((inst_hist.id = p_hist.instalacion_id)))
          WHERE (cp_hist.colaborador_id = c.id)) AS historial_plazas,
    ( SELECT COALESCE(json_agg(hc.*), '[]'::json) AS "coalesce"
           FROM rrhh.hijos_colaborador hc
          WHERE (hc.colaborador_id = c.id)) AS hijos_colaborador
   FROM (rrhh.colaboradores c
     LEFT JOIN LATERAL ( SELECT pu.nombre AS puesto,
            cp.id AS colaborador_plaza_id,
            inst.nombre AS instalacion,
            inst.id AS instalacion_id,
            r.renglon
           FROM ((((rrhh.colaborador_plaza cp
             JOIN rrhh.plazas p ON ((p.id = cp.plaza_id)))
             JOIN rrhh.renglones r ON ((r.id = cp.renglon_id)))
             JOIN rrhh.puestos pu ON ((pu.id = p.puesto_id)))
             JOIN infraestructura.instalaciones_deportivas inst ON ((inst.id = p.instalacion_id)))
          WHERE (cp.colaborador_id = c.id)
          ORDER BY cp.fecha_inicio DESC
         LIMIT 1) plaza_actual ON (true));

CREATE VIEW "public"."vw_correos_sin_perfil" WITH (security_invoker=false) AS  SELECT e.correo_institucional
   FROM (rrhh.contacto e
     JOIN rrhh.colaboradores col ON ((col.id = e.colaborador_id)))
  WHERE ((NOT (EXISTS ( SELECT 1
           FROM autorizacion.perfil p
          WHERE (p.colaborador_id = col.id)))) AND (col.es_activo = true) AND (e.correo_institucional IS NOT NULL) AND (TRIM(BOTH FROM e.correo_institucional) <> ''::text));

CREATE VIEW "public"."vw_informe_instalacion_reporte" AS  SELECT i.id,
    i.created_at AS fecha_elaboracion,
    i.viatico_id,
    i.colaborador_id,
    c.nombres,
    c.apellidos,
    i.justificacion,
    i.anio,
    i.fecha_inicio,
    i.fecha_fin,
    i.destino,
    COALESCE(( SELECT json_agg(json_build_object('id', ii.id, 'informe_id', ii.informe_id, 'instalacion_id', ii.instalacion_id, 'instalacion_nombre', ins.nombre, 'fecha_inicio', ii.fecha_inicio, 'fecha_fin', ii.fecha_fin, 'reportes', COALESCE(( SELECT json_agg(json_build_object('id', r.id, 'informe_instalacion_id', r.informe_instalacion_id, 'tipo_reporte', r.tipo_reporte, 'prioridad', r.prioridad, 'descripcion', r.descripcion, 'estado', r.estado, 'observacion', r.observacion, 'fecha_inicio', r.fecha_inicio, 'fecha_fin', r.fecha_fin, 'url_imagen', r.url_imagen) ORDER BY r.created_at) AS json_agg
                   FROM visitas.reportes r
                  WHERE (r.informe_instalacion_id = ii.id)), '[]'::json)) ORDER BY ii.created_at) AS json_agg
           FROM (visitas.informe_instalaciones ii
             JOIN infraestructura.instalaciones_deportivas ins ON ((ins.id = ii.instalacion_id)))
          WHERE (ii.informe_id = i.id)), '[]'::json) AS informe_instalacion,
    COALESCE(( SELECT round(((count(*) FILTER (WHERE (r.estado = 'finalizada'::text)))::numeric / (NULLIF(count(*), 0))::numeric), 4) AS round
           FROM (visitas.reportes r
             JOIN visitas.informe_instalaciones ii ON ((ii.id = r.informe_instalacion_id)))
          WHERE (ii.informe_id = i.id)), (0)::numeric) AS porcentaje_avance,
    i.es_confirmado
   FROM (visitas.informes i
     LEFT JOIN rrhh.colaboradores c ON ((c.id = i.colaborador_id)));

CREATE VIEW "public"."vw_informe_instalacion" AS  SELECT ii.id,
    ii.informe_id,
    ii.fecha_inicio,
    ii.fecha_fin,
    ii.instalacion_id,
    i.nombre AS instalacion_nombre
   FROM (visitas.informe_instalaciones ii
     LEFT JOIN infraestructura.instalaciones_deportivas i ON ((i.id = ii.instalacion_id)));

CREATE VIEW "public"."vw_informe_visitas" AS  SELECT iv.id,
    iv.created_at AS fecha_elaboracion,
    iv.viatico_id,
    iv.anio,
    iv.colaborador_id,
    iv.fecha_inicio,
    iv.fecha_fin,
    iv.destino,
    c.nombres,
    c.apellidos,
    iv.justificacion
   FROM (visitas.informes iv
     LEFT JOIN rrhh.colaboradores c ON ((c.id = iv.colaborador_id)));

CREATE VIEW "public"."vw_inventario_bienes" WITH (security_invoker=true) AS  SELECT bien.id,
    bien.grupo_ingreso_id,
    bien.numero_inventario,
    bien.tipo_bien_id,
    tipo.nombre AS tipo_bien,
    bien.descripcion,
    bien.serie,
    bien.valor,
    bien.operador_id,
    bien.responsable_id,
    concat_ws(' '::text, responsable.nombres, responsable.apellidos) AS responsable,
    bien.instalacion_id,
    instalacion.nombre_instalacion AS instalacion,
    bien.requisicion_clave,
    bien.requisicion_anio,
    bien.requisicion_numero_global,
    bien.requisicion_correlativo,
    bien.requisicion_accion,
    ultimo_traslado.fecha_traslado AS ultima_fecha_traslado,
    bien.created_at,
    bien.updated_at,
    bien.marca,
    bien.modelo,
    bien.es_fungible
   FROM ((((inventario.bienes bien
     JOIN inventario.tipos_bien tipo ON ((tipo.id = bien.tipo_bien_id)))
     LEFT JOIN public.vw_colaboradores responsable ON ((responsable.id = bien.responsable_id)))
     LEFT JOIN public.vw_instalaciones_deportivas instalacion ON ((instalacion.id = bien.instalacion_id)))
     LEFT JOIN LATERAL ( SELECT max(vale.fecha_traslado) AS fecha_traslado
           FROM (inventario.vales_bienes detalle
             JOIN inventario.vales_traslado vale ON ((vale.id = detalle.vale_id)))
          WHERE ((detalle.bien_id = bien.id) AND (vale.estado = ANY (ARRAY['trasladado'::text, 'cerrado'::text])))) ultimo_traslado ON (true))
  WHERE inventario.tiene_permiso('bienes inventariables'::text, 'ver'::text);

CREATE VIEW "public"."vw_inventario_historial_traslados" WITH (security_invoker=true) AS  SELECT detalle.vale_id,
    detalle.bien_id,
    bien.numero_inventario,
    vale.correlativo,
    vale.fecha_traslado,
    vale.origen_responsable_id,
    concat_ws(' '::text, responsable_origen.nombres, responsable_origen.apellidos) AS origen_responsable,
    vale.origen_instalacion_id,
    instalacion_origen.nombre_instalacion AS origen_instalacion,
    vale.destino_responsable_id,
    concat_ws(' '::text, responsable_destino.nombres, responsable_destino.apellidos) AS destino_responsable,
    vale.destino_instalacion_id,
    instalacion_destino.nombre_instalacion AS destino_instalacion,
    vale.estado,
    vale.created_at
   FROM ((((((inventario.vales_bienes detalle
     JOIN inventario.vales_traslado vale ON ((vale.id = detalle.vale_id)))
     JOIN inventario.bienes bien ON ((bien.id = detalle.bien_id)))
     LEFT JOIN public.vw_colaboradores responsable_origen ON ((responsable_origen.id = vale.origen_responsable_id)))
     LEFT JOIN public.vw_instalaciones_deportivas instalacion_origen ON ((instalacion_origen.id = vale.origen_instalacion_id)))
     LEFT JOIN public.vw_colaboradores responsable_destino ON ((responsable_destino.id = vale.destino_responsable_id)))
     LEFT JOIN public.vw_instalaciones_deportivas instalacion_destino ON ((instalacion_destino.id = vale.destino_instalacion_id)))
  WHERE ((vale.estado = ANY (ARRAY['trasladado'::text, 'cerrado'::text])) AND (inventario.tiene_permiso('bienes inventariables'::text, 'ver'::text) OR inventario.tiene_permiso('vales de inventario'::text, 'ver'::text)));

CREATE VIEW "public"."vw_inventario_vales" WITH (security_invoker=true) AS  SELECT vale.id,
    vale.anio,
    vale.numero,
    vale.correlativo,
    vale.origen_responsable_id,
    concat_ws(' '::text, responsable_origen.nombres, responsable_origen.apellidos) AS origen_responsable,
    responsable_origen.puesto AS origen_puesto,
    vale.origen_instalacion_id,
    instalacion_origen.nombre_instalacion AS origen_instalacion,
    vale.destino_responsable_id,
    concat_ws(' '::text, responsable_destino.nombres, responsable_destino.apellidos) AS destino_responsable,
    responsable_destino.puesto AS destino_puesto,
    vale.destino_instalacion_id,
    instalacion_destino.nombre_instalacion AS destino_instalacion,
    vale.fecha_traslado,
    vale.fecha_recepcion_fisica,
    vale.fecha_entrega_inventario,
    vale.enlace_onedrive,
    vale.observaciones,
    vale.estado,
    vale.creado_por,
    (count(detalle.bien_id))::integer AS cantidad_bienes,
    vale.created_at,
    vale.updated_at
   FROM (((((inventario.vales_traslado vale
     LEFT JOIN inventario.vales_bienes detalle ON ((detalle.vale_id = vale.id)))
     LEFT JOIN public.vw_colaboradores responsable_origen ON ((responsable_origen.id = vale.origen_responsable_id)))
     LEFT JOIN public.vw_instalaciones_deportivas instalacion_origen ON ((instalacion_origen.id = vale.origen_instalacion_id)))
     LEFT JOIN public.vw_colaboradores responsable_destino ON ((responsable_destino.id = vale.destino_responsable_id)))
     LEFT JOIN public.vw_instalaciones_deportivas instalacion_destino ON ((instalacion_destino.id = vale.destino_instalacion_id)))
  WHERE inventario.tiene_permiso('vales de inventario'::text, 'ver'::text)
  GROUP BY vale.id, responsable_origen.nombres, responsable_origen.apellidos, responsable_origen.puesto, instalacion_origen.nombre_instalacion, responsable_destino.nombres, responsable_destino.apellidos, responsable_destino.puesto, instalacion_destino.nombre_instalacion;

CREATE VIEW "public"."vw_perfil" AS  SELECT p.user_id,
    c.nombres,
    c.apellidos,
    r.rol,
    a.area,
    e.correo_institucional,
    (i.id)::text AS instalacion,
    rg.nombre AS region,
    p.colaborador_id,
    pz.es_regional
   FROM ((((((((autorizacion.perfil p
     JOIN rrhh.colaboradores c ON ((c.id = p.colaborador_id)))
     JOIN autorizacion.roles r ON ((r.id = p.rol_id)))
     LEFT JOIN autorizacion.areas a ON ((a.id = p.area_id)))
     LEFT JOIN rrhh.contacto e ON ((e.colaborador_id = c.id)))
     LEFT JOIN ( SELECT DISTINCT ON (cp_1.colaborador_id) cp_1.colaborador_id,
            cp_1.plaza_id
           FROM rrhh.colaborador_plaza cp_1
          ORDER BY cp_1.colaborador_id, cp_1.id DESC) cp ON ((cp.colaborador_id = p.colaborador_id)))
     LEFT JOIN rrhh.plazas pz ON ((pz.id = cp.plaza_id)))
     LEFT JOIN infraestructura.instalaciones_deportivas i ON ((i.id = pz.instalacion_id)))
     LEFT JOIN infraestructura.regiones rg ON ((rg.id = i.region_id)));

CREATE VIEW "public"."vw_roles_areas" WITH (security_invoker=false) AS  SELECT r.id,
    r.rol,
    'rol'::text AS tipo
   FROM autorizacion.roles r
UNION ALL
 SELECT a.id,
    a.area AS rol,
    'area'::text AS tipo
   FROM autorizacion.areas a;

CREATE VIEW "visitas"."vw_informe_instalacion_reporte" AS  SELECT i.id,
    i.created_at AS fecha_elaboracion,
    i.viatico_id,
    i.colaborador_id,
    c.nombres,
    c.apellidos,
    i.justificacion,
    i.anio,
    i.fecha_inicio,
    i.fecha_fin,
    i.destino,
    COALESCE(( SELECT json_agg(json_build_object('id', ii.id, 'informe_id', ii.informe_id, 'instalacion_id', ii.instalacion_id, 'instalacion_nombre', ins.nombre, 'fecha_inicio', ii.fecha_inicio, 'fecha_fin', ii.fecha_fin, 'reportes', COALESCE(( SELECT json_agg(json_build_object('id', r.id, 'informe_instalacion_id', r.informe_instalacion_id, 'tipo_reporte', r.tipo_reporte, 'prioridad', r.prioridad, 'descripcion', r.descripcion, 'estado', r.estado, 'observacion', r.observacion, 'fecha_inicio', r.fecha_inicio, 'fecha_fin', r.fecha_fin, 'url_imagen', r.url_imagen) ORDER BY r.created_at) AS json_agg
                   FROM visitas.reportes r
                  WHERE (r.informe_instalacion_id = ii.id)), '[]'::json)) ORDER BY ii.created_at) AS json_agg
           FROM (visitas.informe_instalaciones ii
             JOIN infraestructura.instalaciones_deportivas ins ON ((ins.id = ii.instalacion_id)))
          WHERE (ii.informe_id = i.id)), '[]'::json) AS informe_instalacion
   FROM (visitas.informes i
     LEFT JOIN rrhh.colaboradores c ON ((c.id = i.colaborador_id)));

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION autorizacion.handle_new_user();

CREATE POLICY "Acceso paginas - authenticated insert" ON "autorizacion"."acceso_paginas"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (true);

CREATE POLICY "Acceso paginas - authenticated select" ON "autorizacion"."acceso_paginas"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "Acceso paginas - authenticated update" ON "autorizacion"."acceso_paginas"
  FOR UPDATE
  TO "authenticated"
  USING (true)
  WITH CHECK (true);

CREATE POLICY "authenticated_can_select_areas" ON "autorizacion"."areas"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "authenticated_select_areas" ON "autorizacion"."areas"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "authenticated_select_perfil" ON "autorizacion"."perfil"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "authenticated_can_select_roles" ON "autorizacion"."roles"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "authenticated_select_roles" ON "autorizacion"."roles"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "Authenticated read access" ON "infraestructura"."instalaciones_deportivas"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "Public read access" ON "infraestructura"."instalaciones_deportivas"
  FOR SELECT
  TO "anon"
  USING (true);

CREATE POLICY "everyone can read" ON "infraestructura"."instalaciones_deportivas"
  FOR SELECT
  TO PUBLIC
  USING (true);

CREATE POLICY "Authenticated read regiones" ON "infraestructura"."regiones"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "Public read regiones" ON "infraestructura"."regiones"
  FOR SELECT
  TO "anon"
  USING (true);

CREATE POLICY "Authenticated read tipos" ON "infraestructura"."tipos_instalacion"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "Public read tipos" ON "infraestructura"."tipos_instalacion"
  FOR SELECT
  TO "anon"
  USING (true);

CREATE POLICY "public read accesos" ON "public"."accesos"
  FOR SELECT
  TO PUBLIC
  USING (true);

CREATE POLICY "auth users can select" ON "public"."paginas"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "authenticated_can_insert_colaborador_plaza" ON "rrhh"."colaborador_plaza"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (true);

CREATE POLICY "authenticated_can_select_colaborador_plaza" ON "rrhh"."colaborador_plaza"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "authenticated_can_update_colaborador_plaza" ON "rrhh"."colaborador_plaza"
  FOR UPDATE
  TO "authenticated"
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated select colaboradores" ON "rrhh"."colaboradores"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "rrhh"."colaboradores"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (true);

CREATE POLICY "authenticated_select_colaboradores" ON "rrhh"."colaboradores"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "colaboradores_authenticated_update" ON "rrhh"."colaboradores"
  FOR UPDATE
  TO "authenticated"
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated select contacto" ON "rrhh"."contacto"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "contacto insert (authenticated)" ON "rrhh"."contacto"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (true);

CREATE POLICY "contacto update (authenticated)" ON "rrhh"."contacto"
  FOR UPDATE
  TO "authenticated"
  USING (true)
  WITH CHECK (true);

CREATE POLICY "authenticated_select_contacto" ON "rrhh"."contacto"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "Contacto emergencia authenticated delete" ON "rrhh"."contacto_emergencia"
  FOR DELETE
  TO "authenticated"
  USING (true);

CREATE POLICY "Contacto emergencia authenticated insert" ON "rrhh"."contacto_emergencia"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (true);

CREATE POLICY "Contacto emergencia authenticated select" ON "rrhh"."contacto_emergencia"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "Contacto emergencia authenticated update" ON "rrhh"."contacto_emergencia"
  FOR UPDATE
  TO "authenticated"
  USING (true)
  WITH CHECK (true);

CREATE POLICY "rrhh_hijos_colaborador_authenticated_crud" ON "rrhh"."hijos_colaborador"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "rrhh_hijos_colaborador_authenticated_delete" ON "rrhh"."hijos_colaborador"
  FOR DELETE
  TO "authenticated"
  USING (true);

CREATE POLICY "rrhh_hijos_colaborador_authenticated_insert" ON "rrhh"."hijos_colaborador"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (true);

CREATE POLICY "rrhh_hijos_colaborador_authenticated_update" ON "rrhh"."hijos_colaborador"
  FOR UPDATE
  TO "authenticated"
  USING (true)
  WITH CHECK (true);

CREATE POLICY "authenticated_crud_informacion_academica" ON "rrhh"."informacion_academica"
  FOR ALL
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) IS NOT NULL))
  WITH CHECK ((( SELECT auth.uid() AS uid) IS NOT NULL));

CREATE POLICY "Authed delete plazas" ON "rrhh"."plazas"
  FOR DELETE
  TO "authenticated"
  USING (true);

CREATE POLICY "authenticated_can_insert_plazas" ON "rrhh"."plazas"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (true);

CREATE POLICY "authenticated_can_select_plazas" ON "rrhh"."plazas"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "deactivate_job_positions_by_delete_permission" ON "rrhh"."plazas"
  FOR UPDATE
  TO "authenticated"
  USING (((es_activo = true) AND (EXISTS ( SELECT 1
   FROM public.vw_perfil perfil
  WHERE ((perfil.user_id = auth.uid()) AND ((lower(COALESCE(perfil.rol, ''::text)) = 'heroe'::text) OR (EXISTS ( SELECT 1
           FROM public.vw_acceso_paginas acceso
          WHERE
            ((acceso.rol = perfil.rol) AND (acceso.area = perfil.area) AND (acceso.pagina = ANY (ARRAY['plazas'::text, 'reportes de personal'::text])) AND (acceso.permiso_eliminar
            = true))))))))))
  WITH CHECK (((es_activo = false) AND (EXISTS ( SELECT 1
   FROM public.vw_perfil perfil
  WHERE ((perfil.user_id = auth.uid()) AND ((lower(COALESCE(perfil.rol, ''::text)) = 'heroe'::text) OR (EXISTS ( SELECT 1
           FROM public.vw_acceso_paginas acceso
          WHERE
            ((acceso.rol = perfil.rol) AND (acceso.area = perfil.area) AND (acceso.pagina = ANY (ARRAY['plazas'::text, 'reportes de personal'::text])) AND (acceso.permiso_eliminar
            = true))))))))));

CREATE POLICY "read_job_positions_by_page_permission" ON "rrhh"."plazas"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.vw_perfil perfil
  WHERE ((perfil.user_id = auth.uid()) AND ((lower(COALESCE(perfil.rol, ''::text)) = 'heroe'::text) OR (EXISTS ( SELECT 1
           FROM public.vw_acceso_paginas acceso
          WHERE
            ((acceso.rol = perfil.rol) AND (acceso.area = perfil.area) AND (acceso.pagina = ANY (ARRAY['plazas'::text, 'reportes de personal'::text])) AND (acceso.permiso_ver =
            true)))))))));

CREATE POLICY "create_job_titles_by_edit_permission" ON "rrhh"."puestos"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (((es_activo = true) AND (EXISTS ( SELECT 1
   FROM public.vw_perfil perfil
  WHERE ((perfil.user_id = ( SELECT auth.uid() AS uid)) AND ((lower(COALESCE(perfil.rol, ''::text)) = 'heroe'::text) OR (EXISTS ( SELECT 1
           FROM public.vw_acceso_paginas acceso
          WHERE ((acceso.rol = perfil.rol) AND (acceso.area = perfil.area) AND (acceso.pagina = 'puestos'::text) AND (acceso.permiso_editar = true))))))))));

CREATE POLICY "deactivate_job_titles_by_delete_permission" ON "rrhh"."puestos"
  FOR UPDATE
  TO "authenticated"
  USING (((es_activo = true) AND (EXISTS ( SELECT 1
   FROM public.vw_perfil perfil
  WHERE ((perfil.user_id = ( SELECT auth.uid() AS uid)) AND ((lower(COALESCE(perfil.rol, ''::text)) = 'heroe'::text) OR (EXISTS ( SELECT 1
           FROM public.vw_acceso_paginas acceso
          WHERE ((acceso.rol = perfil.rol) AND (acceso.area = perfil.area) AND (acceso.pagina = 'puestos'::text) AND (acceso.permiso_eliminar = true))))))))))
  WITH CHECK (((es_activo = false) AND (EXISTS ( SELECT 1
   FROM public.vw_perfil perfil
  WHERE ((perfil.user_id = ( SELECT auth.uid() AS uid)) AND ((lower(COALESCE(perfil.rol, ''::text)) = 'heroe'::text) OR (EXISTS ( SELECT 1
           FROM public.vw_acceso_paginas acceso
          WHERE ((acceso.rol = perfil.rol) AND (acceso.area = perfil.area) AND (acceso.pagina = 'puestos'::text) AND (acceso.permiso_eliminar = true))))))))));

CREATE POLICY "read_job_titles_by_page_permission" ON "rrhh"."puestos"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.vw_perfil perfil
  WHERE ((perfil.user_id = ( SELECT auth.uid() AS uid)) AND ((lower(COALESCE(perfil.rol, ''::text)) = 'heroe'::text) OR (EXISTS ( SELECT 1
           FROM public.vw_acceso_paginas acceso
          WHERE
            ((acceso.rol = perfil.rol) AND (acceso.area = perfil.area) AND (acceso.pagina = ANY (ARRAY['puestos'::text, 'plazas'::text])) AND (acceso.permiso_ver = true)))))))));

CREATE POLICY "authenticated_select_renglones" ON "rrhh"."renglones"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "authed_delete_informe_instalaciones" ON "visitas"."informe_instalaciones"
  FOR DELETE
  TO "authenticated"
  USING (true);

CREATE POLICY "authed_insert_informe_instalaciones" ON "visitas"."informe_instalaciones"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (true);

CREATE POLICY "authed_select_informe_instalaciones" ON "visitas"."informe_instalaciones"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "authed_update_informe_instalaciones" ON "visitas"."informe_instalaciones"
  FOR UPDATE
  TO "authenticated"
  USING (true)
  WITH CHECK (true);

CREATE POLICY "delete_own_visit_facilities" ON "visitas"."informe_instalaciones"
  FOR DELETE
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM (visitas.informes informe
     JOIN public.vw_perfil perfil ON ((perfil.colaborador_id = informe.colaborador_id)))
  WHERE ((informe.id = informe_instalaciones.informe_id) AND (perfil.user_id = auth.uid())))));

CREATE POLICY "visitas_informes_insert_auth" ON "visitas"."informes"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (true);

CREATE POLICY "visitas_informes_select_auth" ON "visitas"."informes"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "visitas_informes_update_auth" ON "visitas"."informes"
  FOR UPDATE
  TO "authenticated"
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authed can delete reportes" ON "visitas"."reportes"
  FOR DELETE
  TO "authenticated"
  USING (true);

CREATE POLICY "delete_own_visit_reports" ON "visitas"."reportes"
  FOR DELETE
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM ((visitas.informe_instalaciones instalacion
     JOIN visitas.informes informe ON ((informe.id = instalacion.informe_id)))
     JOIN public.vw_perfil perfil ON ((perfil.colaborador_id = informe.colaborador_id)))
  WHERE ((instalacion.id = reportes.informe_instalacion_id) AND (perfil.user_id = auth.uid())))));

CREATE POLICY "reportes_insert_authenticated" ON "visitas"."reportes"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (true);

CREATE POLICY "reportes_select_authenticated" ON "visitas"."reportes"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "reportes_update_authenticated" ON "visitas"."reportes"
  FOR UPDATE
  TO "authenticated"
  USING (true)
  WITH CHECK (true);

COMMENT ON TABLE "autorizacion"."areas" IS 'Lista de areas';

COMMENT ON TABLE "autorizacion"."perfil" IS 'Informacion de acceso a los usuarios de la plataforma';

COMMENT ON TABLE "autorizacion"."roles" IS 'Listado de roles de la plataforma';

COMMENT ON TABLE "infraestructura"."instalaciones_deportivas" IS 'Instalaciones deportivas administradas por la Subgerencia de Gestión Nacional';

COMMENT ON TABLE "infraestructura"."regiones" IS 'Listado de regiones de la Subgerencia de Gestion Nacional';

COMMENT ON TABLE "infraestructura"."tipos_instalacion" IS 'Listado de tipos de instalación';

COMMENT ON TABLE "public"."accesos" IS 'Listado de accesos a las diferentes plataformas y controles de la Subgerencia de Gestion Nacional';

COMMENT ON TABLE "rrhh"."colaborador_plaza" IS 'Detalle de colaboradores con la plaza que ocupan';

COMMENT ON TABLE "rrhh"."colaboradores" IS 'Listado de personal de la Subgerencia de Gestion Nacional';

COMMENT ON TABLE "rrhh"."contacto_emergencia" IS 'Listado de contactos de emergencia de los colaboradores';

COMMENT ON TABLE "rrhh"."plazas" IS 'Listado de plazas en las diferentes instalaciones deportivas';

COMMENT ON TABLE "rrhh"."puestos" IS 'Listado de puestos de la Subgerencia de Gestion Nacional';

COMMENT ON TABLE "rrhh"."renglones" IS 'Listado de renglones presupuestarios para contratacion de personal';

COMMENT ON TYPE "rrhh"."estado_civil" IS 'Enum de estado civil';

GRANT EXECUTE ON FUNCTION "autorizacion"."handle_new_user"() TO "postgres";

REVOKE ALL ON FUNCTION "public"."inventario_actualizar_hito_vale"(uuid, text, date, text) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_actualizar_hito_vale"(uuid, text, date, text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_anular_vale"(uuid) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_anular_vale"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_buscar_bienes"(text, boolean, integer, integer) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_buscar_bienes"(text, boolean, integer, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_buscar_bienes_operacion"(text, uuid, uuid, uuid, text, integer, integer) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_buscar_bienes_operacion"(text, uuid, uuid, uuid, text, integer, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_cambiar_estado_tipo"(uuid, boolean) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_cambiar_estado_tipo"(uuid, boolean) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_cerrar_vale"(uuid) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_cerrar_vale"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_crear_lote_bienes"(uuid, text, text, text, boolean, jsonb, jsonb) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_crear_lote_bienes"(uuid, text, text, text, boolean, jsonb, jsonb) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_crear_tipo"(text) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_crear_tipo"(text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_crear_vale"(uuid, uuid, uuid, uuid, uuid[], text) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_crear_vale"(uuid, uuid, uuid, uuid, uuid[], text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_editar_bien"(uuid, jsonb) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_editar_bien"(uuid, jsonb) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_editar_vale"(uuid, uuid, uuid, uuid, uuid, uuid[], text) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_editar_vale"(uuid, uuid, uuid, uuid, uuid, uuid[], text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_fallar_entrega_vale"(uuid, text) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_fallar_entrega_vale"(uuid, text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_finalizar_entrega_vale"(uuid) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_finalizar_entrega_vale"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_guardar_mantenimiento"(uuid, text, date, text, text, numeric, text, text, uuid) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_guardar_mantenimiento"(uuid, text, date, text, text, numeric, text, text, uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_obtener_contactos_vale"(uuid) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_obtener_contactos_vale"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_obtener_detalle_bien"(uuid) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_obtener_detalle_bien"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_obtener_resumen"() FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_obtener_resumen"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_obtener_vale"(uuid) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_obtener_vale"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_renombrar_tipo"(uuid, text) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_renombrar_tipo"(uuid, text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."inventario_reservar_entrega_vale"(uuid, uuid) FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."inventario_reservar_entrega_vale"(uuid, uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "rrhh"."registrar_retiro_colaborador"(uuid, date, text) TO "postgres";

REVOKE ALL ON SCHEMA "autorizacion" FROM "authenticated";

GRANT USAGE ON SCHEMA "autorizacion" TO "authenticated";

GRANT CREATE, USAGE ON SCHEMA "financiero" TO "postgres";

REVOKE ALL ON SCHEMA "infraestructura" FROM "anon";

GRANT USAGE ON SCHEMA "infraestructura" TO "anon";

REVOKE ALL ON SCHEMA "infraestructura" FROM "authenticated";

GRANT USAGE ON SCHEMA "infraestructura" TO "authenticated";

REVOKE ALL ON TABLE "autorizacion"."acceso_paginas" FROM "authenticated";

GRANT INSERT, SELECT, UPDATE ON TABLE "autorizacion"."acceso_paginas" TO "authenticated";

REVOKE ALL ON TABLE "autorizacion"."areas" FROM "authenticated";

GRANT SELECT ON TABLE "autorizacion"."areas" TO "authenticated";

REVOKE ALL ON TABLE "autorizacion"."perfil" FROM "authenticated";

GRANT SELECT ON TABLE "autorizacion"."perfil" TO "authenticated";

REVOKE ALL ON TABLE "autorizacion"."roles" FROM "authenticated";

GRANT SELECT ON TABLE "autorizacion"."roles" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "financiero"."traslados_presupuestarios" TO "postgres";

REVOKE ALL ON TABLE "infraestructura"."instalaciones_deportivas" FROM "anon";

GRANT SELECT ON TABLE "infraestructura"."instalaciones_deportivas" TO "anon";

REVOKE ALL ON TABLE "infraestructura"."instalaciones_deportivas" FROM "authenticated";

GRANT SELECT ON TABLE "infraestructura"."instalaciones_deportivas" TO "authenticated";

REVOKE ALL ON TABLE "infraestructura"."regiones" FROM "anon";

GRANT SELECT ON TABLE "infraestructura"."regiones" TO "anon";

REVOKE ALL ON TABLE "infraestructura"."regiones" FROM "authenticated";

GRANT SELECT ON TABLE "infraestructura"."regiones" TO "authenticated";

REVOKE ALL ON TABLE "infraestructura"."tipos_instalacion" FROM "anon";

GRANT SELECT ON TABLE "infraestructura"."tipos_instalacion" TO "anon";

REVOKE ALL ON TABLE "infraestructura"."tipos_instalacion" FROM "authenticated";

GRANT SELECT ON TABLE "infraestructura"."tipos_instalacion" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."accesos" TO "anon", "authenticated", "postgres", "service_role";

REVOKE ALL ON TABLE "public"."paginas" FROM "authenticated";

GRANT SELECT ON TABLE "public"."paginas" TO "authenticated";

REVOKE ALL ON TABLE "rrhh"."colaborador_plaza" FROM "authenticated";

GRANT INSERT, SELECT, UPDATE ON TABLE "rrhh"."colaborador_plaza" TO "authenticated";

REVOKE ALL ON TABLE "rrhh"."colaboradores" FROM "authenticated";

GRANT INSERT, SELECT, UPDATE ON TABLE "rrhh"."colaboradores" TO "authenticated";

REVOKE ALL ON TABLE "rrhh"."contacto" FROM "authenticated";

GRANT INSERT, SELECT, UPDATE ON TABLE "rrhh"."contacto" TO "authenticated";

REVOKE ALL ON TABLE "rrhh"."contacto_emergencia" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "rrhh"."contacto_emergencia" TO "authenticated";

REVOKE ALL ON TABLE "rrhh"."hijos_colaborador" FROM "authenticated";

GRANT INSERT, SELECT ON TABLE "rrhh"."hijos_colaborador" TO "authenticated";

REVOKE ALL ON TABLE "rrhh"."informacion_academica" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "rrhh"."informacion_academica" TO "authenticated";

REVOKE ALL ON TABLE "rrhh"."plazas" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "rrhh"."plazas" TO "authenticated";

REVOKE ALL ON TABLE "rrhh"."renglones" FROM "authenticated";

GRANT SELECT ON TABLE "rrhh"."renglones" TO "authenticated";

REVOKE ALL ON TABLE "visitas"."informe_instalaciones" FROM "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "visitas"."informe_instalaciones" TO "anon";

REVOKE ALL ON TABLE "visitas"."informe_instalaciones" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "visitas"."informe_instalaciones" TO "authenticated";

REVOKE ALL ON TABLE "visitas"."informe_instalaciones" FROM "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "visitas"."informe_instalaciones" TO "service_role";

REVOKE ALL ON TABLE "visitas"."informes" FROM "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "visitas"."informes" TO "anon";

REVOKE ALL ON TABLE "visitas"."informes" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "visitas"."informes" TO "authenticated";

REVOKE ALL ON TABLE "visitas"."informes" FROM "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "visitas"."informes" TO "service_role";

REVOKE ALL ON TABLE "visitas"."reportes" FROM "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "visitas"."reportes" TO "anon";

REVOKE ALL ON TABLE "visitas"."reportes" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "visitas"."reportes" TO "authenticated";

REVOKE ALL ON TABLE "visitas"."reportes" FROM "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "visitas"."reportes" TO "service_role";

REVOKE ALL ON TABLE "public"."vw_acceso_paginas" FROM "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_acceso_paginas" TO "anon";

REVOKE ALL ON TABLE "public"."vw_acceso_paginas" FROM "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_acceso_paginas" TO "authenticated";

REVOKE ALL ON TABLE "public"."vw_acceso_paginas" FROM "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_acceso_paginas" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_colaboradores" TO "anon", "authenticated", "postgres", "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_correos_sin_perfil" TO "anon", "authenticated", "postgres", "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_informe_instalacion" TO "anon", "authenticated", "postgres", "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
  ON TABLE "public"."vw_informe_instalacion_reporte"
  TO "anon", "authenticated", "postgres", "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_informe_visitas" TO "anon", "authenticated", "postgres", "service_role";

REVOKE ALL ON TABLE "public"."vw_instalaciones_deportivas" FROM "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_instalaciones_deportivas" TO "anon";

REVOKE ALL ON TABLE "public"."vw_instalaciones_deportivas" FROM "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_instalaciones_deportivas" TO "authenticated";

REVOKE ALL ON TABLE "public"."vw_instalaciones_deportivas" FROM "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_instalaciones_deportivas" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_inventario_bienes" TO "authenticated", "postgres", "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_inventario_historial_traslados" TO "authenticated", "postgres", "service_role";

REVOKE ALL ON TABLE "public"."vw_inventario_mantenimientos" FROM "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_inventario_mantenimientos" TO "authenticated";

REVOKE ALL ON TABLE "public"."vw_inventario_mantenimientos" FROM "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_inventario_mantenimientos" TO "service_role";

REVOKE ALL ON TABLE "public"."vw_inventario_tipos" FROM "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_inventario_tipos" TO "authenticated";

REVOKE ALL ON TABLE "public"."vw_inventario_tipos" FROM "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_inventario_tipos" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_inventario_vales" TO "authenticated", "postgres", "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_perfil" TO "anon", "authenticated", "postgres", "service_role";

REVOKE ALL ON TABLE "public"."vw_plazas" FROM "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_plazas" TO "anon";

REVOKE ALL ON TABLE "public"."vw_plazas" FROM "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_plazas" TO "authenticated";

REVOKE ALL ON TABLE "public"."vw_plazas" FROM "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_plazas" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."vw_roles_areas" TO "anon", "authenticated", "postgres", "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "visitas"."vw_informe_instalacion_reporte" TO "postgres";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT SELECT, UPDATE, USAGE ON SEQUENCES TO "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT SELECT, UPDATE, USAGE ON SEQUENCES TO "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT SELECT, UPDATE, USAGE ON SEQUENCES TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT EXECUTE ON FUNCTIONS TO "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT EXECUTE ON FUNCTIONS TO "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT EXECUTE ON FUNCTIONS TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLES TO "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLES TO "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLES TO "service_role";

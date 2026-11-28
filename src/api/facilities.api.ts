import type {
  Facility,
  FacilityCatalogResponse,
  FacilityManagementResponse,
} from "@/interfaces/facilities.response";
import type {
  FacilityCatalogs,
  FacilityFormInput,
  FacilityManagementRecord,
} from "@/interfaces/facilities.interface";
import {
  mapFacilityCatalogResponse,
  mapFacilityManagementResponse,
} from "@/mappers/facilities.mapper";
import { supabase } from "@/supabase/client";

export interface ExternalFacilityName {
  instalacion_id: string;
  nombre_dafa: string;
}

const EXTERNAL_NAME_PAGE_SIZE = 1000;

export const fetchFacilities = async (): Promise<Facility[]> => {
    const { data = [], error } = await supabase
      .from('vw_instalaciones_deportivas')
      .select('*')
      .order('nombre_instalacion', { ascending: true })
      .order('region', {ascending: true} );

    if (error) {
      console.error("Error fetching facilities from Supabase:", error);
      throw new Error("Error fetching facilities");
    }

    return data as Facility[];
  };

export const fetchDafaFacilityNames = async (): Promise<ExternalFacilityName[]> => {
  const names: ExternalFacilityName[] = [];
  for (let from = 0; ; from += EXTERNAL_NAME_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("vw_instalaciones_dafa_names")
      .select("instalacion_id,nombre_dafa")
      .not("nombre_dafa", "is", null)
      .range(from, from + EXTERNAL_NAME_PAGE_SIZE - 1);
    if (error) throw error;
    const page = (data ?? []).filter((item) => item.instalacion_id && item.nombre_dafa) as ExternalFacilityName[];
    names.push(...page);
    if (page.length < EXTERNAL_NAME_PAGE_SIZE) return names;
  }
};

export const fetchFacilitiesForManagement = async (): Promise<FacilityManagementRecord[]> => {
  const { data, error } = await supabase
    .from("vw_instalaciones_gestion")
    .select("*")
    .order("es_activo", { ascending: false })
    .order("nombre_instalacion", { ascending: true });

  if (error) throw error;

  return ((data ?? []) as FacilityManagementResponse[]).map(
    mapFacilityManagementResponse,
  );
};

export const fetchFacilityCatalogs = async (): Promise<FacilityCatalogs> => {
  const { data, error } = await supabase.rpc("instalaciones_catalogos");

  if (error) throw error;
  if (!data || typeof data !== "object") {
    throw new Error("No se pudieron cargar los catálogos de instalaciones.");
  }

  return mapFacilityCatalogResponse(data as FacilityCatalogResponse);
};

export const saveFacility = async (input: FacilityFormInput): Promise<void> => {
  const { error } = await supabase.rpc("instalaciones_guardar", {
    p_id: input.id,
    p_nombre: input.nombre_instalacion,
    p_direccion: input.direccion,
    p_municipio: input.municipio,
    p_departamento: input.departamento,
    p_region_id: input.region_id,
    p_tipo_instalacion_id: input.tipo_instalacion_id,
    p_administrador: input.administrador,
    p_telefono_instalacion: input.telefono_instalacion,
    p_areas_deportivas: input.areas_deportivas,
    p_es_sede_regional: input.es_sede_regional,
    p_usufructo_inicio: input.usufructo_inicio,
    p_usufructo_fin: input.usufructo_fin,
    p_es_propiedad_cdag: input.es_propiedad_cdag,
    p_url_ubicacion: input.url_ubicacion,
    p_url_imagen: input.url_imagen,
  });

  if (error) throw error;
};

export const changeFacilityStatus = async (
  id: string,
  active: boolean,
): Promise<void> => {
  const { error } = await supabase.rpc("instalaciones_cambiar_estado", {
    p_id: id,
    p_es_activo: active,
  });

  if (error) throw error;
};

import type {
  AreaCatalogResponse,
  AreaManagementResponse,
  FacilityAreaSummaryResponse,
} from "@/interfaces/facilityAreas.response";
import type {
  AreaCatalogs,
  AreaElementInput,
  AreaTypeInput,
  ElementSubcategoryInput,
  ElementTypeInput,
  FacilityArea,
  FacilityAreaInput,
  FacilityAreaSummarySource,
} from "@/interfaces/facilityAreas.interface";
import {
  mapAreaCatalogResponse,
  mapFacilityAreaResponse,
  mapFacilityAreaSummaryResponse,
} from "@/mappers/facilityAreas.mapper";
import { supabase } from "@/supabase/client";

const FACILITY_AREA_SUMMARY_PAGE_SIZE = 1000;

export const fetchFacilityAreas = async (
  instalacionId: string,
): Promise<FacilityArea[]> => {
  const { data, error } = await supabase
    .from("vw_areas_gestion")
    .select("*")
    .eq("instalacion_id", instalacionId)
    .order("nombre", { ascending: true });

  if (error) throw error;

  return ((data ?? []) as AreaManagementResponse[]).map(mapFacilityAreaResponse);
};

export const fetchFacilityAreaSummary = async (): Promise<
  FacilityAreaSummarySource[]
> => {
  const rows: FacilityAreaSummaryResponse[] = [];

  for (
    let from = 0;
    ;
    from += FACILITY_AREA_SUMMARY_PAGE_SIZE
  ) {
    const { data, error } = await supabase
      .from("vw_areas_gestion")
      .select(
        "id, instalacion_id, area_padre_id, tipo_area_id, es_activo, deportes",
      )
      .order("id", { ascending: true })
      .range(from, from + FACILITY_AREA_SUMMARY_PAGE_SIZE - 1);

    if (error) throw error;

    const page = (data ?? []) as FacilityAreaSummaryResponse[];
    rows.push(...page);

    if (page.length < FACILITY_AREA_SUMMARY_PAGE_SIZE) break;
  }

  return rows.map(
    mapFacilityAreaSummaryResponse,
  );
};

export const fetchAreaCatalogs = async (): Promise<AreaCatalogs> => {
  const { data, error } = await supabase.rpc("areas_catalogos");

  if (error) throw error;
  if (!data || typeof data !== "object") {
    throw new Error("No se pudieron cargar los catálogos de áreas.");
  }

  return mapAreaCatalogResponse(data as AreaCatalogResponse);
};

export const saveFacilityArea = async (input: FacilityAreaInput): Promise<void> => {
  const { error } = await supabase.rpc("areas_guardar", { p_datos: input });
  if (error) throw error;
};

export const changeFacilityAreaStatus = async (
  id: string,
  active: boolean,
): Promise<void> => {
  const { error } = await supabase.rpc("areas_cambiar_estado", {
    p_id: id,
    p_es_activo: active,
  });
  if (error) throw error;
};

export const saveAreaElement = async (input: AreaElementInput): Promise<void> => {
  const { error } = await supabase.rpc("areas_elemento_guardar", { p_datos: input });
  if (error) throw error;
};

export const changeAreaElementStatus = async (
  id: string,
  active: boolean,
): Promise<void> => {
  const { error } = await supabase.rpc("areas_elemento_cambiar_estado", {
    p_id: id,
    p_es_activo: active,
  });
  if (error) throw error;
};

export const saveElementType = async (input: ElementTypeInput): Promise<void> => {
  const { error } = await supabase.rpc("areas_tipo_elemento_guardar", {
    p_datos: input,
  });
  if (error) throw error;
};

export const changeElementTypeStatus = async (
  id: string,
  active: boolean,
): Promise<void> => {
  const { error } = await supabase.rpc("areas_tipo_elemento_cambiar_estado", {
    p_id: id,
    p_es_activo: active,
  });
  if (error) throw error;
};

export const saveElementSubcategory = async (
  input: ElementSubcategoryInput,
): Promise<void> => {
  const { error } = await supabase.rpc("areas_subcategoria_elemento_guardar", {
    p_datos: input,
  });
  if (error) throw error;
};

export const changeElementSubcategoryStatus = async (
  id: string,
  active: boolean,
): Promise<void> => {
  const { error } = await supabase.rpc("areas_subcategoria_elemento_cambiar_estado", {
    p_id: id,
    p_es_activo: active,
  });
  if (error) throw error;
};

export const saveAreaType = async (input: AreaTypeInput): Promise<void> => {
  const { error } = await supabase.rpc("areas_tipo_area_guardar", {
    p_datos: input,
  });
  if (error) throw error;
};

export const changeAreaTypeStatus = async (
  id: string,
  active: boolean,
): Promise<void> => {
  const { error } = await supabase.rpc("areas_tipo_area_cambiar_estado", {
    p_id: id,
    p_es_activo: active,
  });
  if (error) throw error;
};

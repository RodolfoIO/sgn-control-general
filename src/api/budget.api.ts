import type {
  BudgetInfoResponse,
  BudgetRecord,
  SaveBudgetRecordVariables,
} from "@/interfaces/budgetInfo.response";
import type { BudgetActionDocumentCatalogs } from "@/interfaces/budgetActionDocument.interface";
import { supabase } from "@/supabase/client";

export const fetchBudget = async (): Promise<BudgetInfoResponse> => {
  const { data, error } = await supabase.rpc("presupuesto_obtener");

  if (error) {
    throw error;
  }

  return data as BudgetInfoResponse;
};

export const fetchBudgetDocumentCatalogs =
  async (): Promise<BudgetActionDocumentCatalogs> => {
    const { data, error } = await supabase.rpc(
      "presupuesto_documentos_catalogos",
    );

    if (error) {
      throw error;
    }

    return data as BudgetActionDocumentCatalogs;
  };

export const saveBudgetRecord = async ({
  tipo,
  id,
  datos,
}: SaveBudgetRecordVariables): Promise<BudgetRecord> => {
  const { data, error } = await supabase.rpc("presupuesto_guardar", {
    p_tipo: tipo,
    p_id: id ?? null,
    p_datos: datos,
  });

  if (error) {
    throw error;
  }

  return data as BudgetRecord;
};

export const deleteBudgetRecord = async (
  tipo: SaveBudgetRecordVariables["tipo"],
  id: string,
): Promise<BudgetRecord> => {
  const { data, error } = await supabase.rpc("presupuesto_eliminar", {
    p_tipo: tipo,
    p_id: id,
  });

  if (error) {
    throw error;
  }

  return data as BudgetRecord;
};

import type { Requisition } from "@/interfaces/requisition.interface";
import { requisitionParse } from "@/helpers/requisitionParse";
import type { RequisitionResponse } from "@/interfaces/requisition.response";
import type { EstadoRequisiciones } from "@/interfaces/budgetInfo.interface";

export const getRequisiciones = async (estados: EstadoRequisiciones[]): Promise<Requisition[]> => {
  const res = await fetch(import.meta.env.VITE_REQUISICIONES_API);

  if (!res.ok) {
    throw new Error("Requisition request failed");
  }

  const data = (await res.json()) as RequisitionResponse[];

  return requisitionParse(data,estados);
};
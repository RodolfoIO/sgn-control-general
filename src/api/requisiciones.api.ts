import type { RequisitionResponse } from "@/interfaces/requisition.response";

export const fetchRequisiciones = async (): Promise<RequisitionResponse[]> => {
  const res = await fetch(import.meta.env.VITE_REQUISICIONES_API);

  if (!res.ok) {
    throw new Error("Requisition request failed");
  }

  return res.json();
};
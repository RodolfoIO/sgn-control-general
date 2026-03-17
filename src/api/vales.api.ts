import type { ValesResponse } from "@/interfaces/vale.response";

export const fetchVales = async (): Promise<ValesResponse[]> => {
  const res = await fetch(import.meta.env.VITE_VALES_API);

  if (!res.ok) {
    throw new Error("Vale request failed");
  }

  return res.json();
};
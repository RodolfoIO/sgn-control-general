import type { BudgetInfoResponse } from "@/interfaces/budgetInfo.response";

export const getBudgetAction = async (): Promise<BudgetInfoResponse> => {
  try {
    const googleUrl = new URL(import.meta.env.VITE_GOOGLE_API);
    googleUrl.searchParams.append("info", "presupuesto");

    // 1️⃣ Traemos los responses
    const [
      presupuestoRes,
      requisicionesRes,
      valesRes,
      viaticosRes,
      gastosRes,
    ] = await Promise.all([
      fetch(googleUrl.toString()),
      fetch(import.meta.env.VITE_REQUISICIONES_API),
      fetch(import.meta.env.VITE_VALES_API),
      fetch(import.meta.env.VITE_VIATICOS_API),
      fetch(import.meta.env.VITE_GASTOS_API),
    ]);

    if (
      !presupuestoRes.ok ||
      !requisicionesRes.ok ||
      !valesRes.ok ||
      !viaticosRes.ok ||
      !gastosRes.ok
    ) {
      throw new Error("One of the requests failed");
    }

    // 2️⃣ Convertimos a JSON y tipamos explícitamente
    const [
      informacionPresupuestaria,
      requisiciones,
      vales,
      viaticos,
      gastos,
    ] = await Promise.all([
      presupuestoRes.json() as Promise<BudgetInfoResponse["informacionPresupuestaria"]>,
      requisicionesRes.json() as Promise<BudgetInfoResponse["requisiciones"]>,
      valesRes.json() as Promise<BudgetInfoResponse["vales"]>,
      viaticosRes.json() as Promise<BudgetInfoResponse["viaticos"]>,
      gastosRes.json() as Promise<BudgetInfoResponse["gastos"]>,
    ]);

    // 3️⃣ Retornamos exactamente lo que la interface exige
    return {
      informacionPresupuestaria,
      requisiciones,
      vales,
      viaticos,
      gastos,
    };
  } catch (error) {
    console.error("Error fetching budget:", error);
    throw error;
  }
};
import { create } from "zustand";

interface TicketStore {
  anio: number | "todos";
  setAnio: (anio: number | "todos") => void;
}

export const useTicketStore = create<TicketStore>((set) => ({
  anio: "todos",
  setAnio: (anio) => set({ anio }),
}));
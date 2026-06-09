import { create } from "zustand";

interface CollaboratorStore {
  preview: string | null;
  setPreview: (value: string | null) => void;
}

export const useCollaboratorStore = create<CollaboratorStore>((set) => ({
  preview: null,

  setPreview: (value) => set({ preview: value }),
}));
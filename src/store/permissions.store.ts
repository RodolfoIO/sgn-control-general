import type { PermissionResponse } from "@/interfaces/permissions.response";
import { create } from "zustand";

interface PermissionStore {
    permissions: PermissionResponse[];

    setPermissions: (permissions: PermissionResponse[]) => void;

    getPermission: () => PermissionResponse[] | undefined;
}

export const usePermissionStore = create<PermissionStore>((set, get) => ({
    permissions: [],

    setPermissions: (permissions) =>
        set({ permissions }),

    getPermission: () =>
        get().permissions,
}));
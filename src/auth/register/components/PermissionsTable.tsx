import { useEffect, useMemo, useState } from "react";

import { useRegisterDataQuery } from "@/queries/auth/useRegisterDataQuery";
import {
  useAllPermissionsQuery,
  useSavePermissionsMutation,
} from "@/queries/auth/usePermissionsQuery";
import { useBlocker } from "react-router";
import { Button } from "@/components/ui/button";

type PermissionState = {
  pagina_id: string;
  rol_id: string;
  area_id: string;

  view: boolean;
  edit: boolean;
  delete: boolean;

  originalView: boolean;
  originalEdit: boolean;
  originalDelete: boolean;
};

const PermissionsTable = ({ pageSelected }: { pageSelected: string }) => {
  const { data: registerData } = useRegisterDataQuery();
  const { data: permissionsData } = useAllPermissionsQuery();
  const { mutate, isPending } = useSavePermissionsMutation();

  const [permissions, setPermissions] = useState<PermissionState[]>([]);
  const [originalPermissions, setOriginalPermissions] = useState<
    PermissionState[]
  >([]);

  const permissionsMap = useMemo(() => {
    return new Map(
      permissions.map((permission) => [
        `${permission.rol_id}-${permission.area_id}`,

        permission,
      ]),
    );
  }, [permissions]);

  const uniqueRoleAreas = [
    ...new Map(
      registerData?.perfiles.map((item) => [
        `${item.rol}-${item.area}`,
        {
          rol_id: registerData?.rolesAreas.find((ra) => ra.rol === item.rol)
            ?.id,
          rol: item.rol,
          area_id: registerData?.rolesAreas.find((ra) => ra.rol === item.area)
            ?.id,
          area: item.area,
        },
      ]) ?? [],
    ).values(),
  ].sort((a, b) => {
    const roleCompare = (a.rol ?? "").localeCompare(b.rol ?? "");

    return roleCompare !== 0
      ? roleCompare
      : (a.area ?? "").localeCompare(b.area ?? "");
  });

  const hasChanges =
    JSON.stringify(permissions) !== JSON.stringify(originalPermissions);

  const blocker = useBlocker(hasChanges);

  useEffect(() => {
    if (blocker.state === "blocked") {
      const confirmLeave = window.confirm(
        "Hay cambios sin guardar. ¿Deseas salir?",
      );

      if (confirmLeave) {
        blocker.proceed();
      } else {
        blocker.reset();
      }
    }
  }, [blocker]);

  useEffect(() => {
    if (!registerData || !permissionsData || !pageSelected) return;

    const initial: PermissionState[] = uniqueRoleAreas.map((roleArea) => {
      const existing = permissionsData?.find(
        (p) => p.pagina_id === pageSelected && p.rol_id === roleArea.rol_id && p.area_id === roleArea.area_id,
      );
      return {
        pagina_id: pageSelected,
        rol_id: roleArea.rol_id!,
        area_id: roleArea.area_id!,

        view: existing?.permiso_ver ?? false,
        edit: existing?.permiso_editar ?? false,
        delete: existing?.permiso_eliminar ?? false,

        originalView: existing?.permiso_ver ?? false,
        originalEdit: existing?.permiso_editar ?? false,
        originalDelete: existing?.permiso_eliminar ?? false,
      };
    });

    setPermissions(initial);
  }, [registerData, permissionsData, pageSelected]);

  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasChanges) return;

      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", beforeUnload);

    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [hasChanges]);

  const handleSave = () => {
    const payload = Object.values(permissions)
      .filter(
        (permission) =>
          permission.view !== permission.originalView ||
          permission.edit !== permission.originalEdit ||
          permission.delete !== permission.originalDelete,
      )
      .map((permission) => ({
        pagina_id: permission.pagina_id,
        rol_id: permission.rol_id,
        area_id: permission.area_id,

        permiso_ver: permission.view,
        permiso_editar: permission.edit,
        permiso_eliminar: permission.delete,
      }));

    if (!payload.length) return;

    mutate(payload, {
      onSuccess() {
        setPermissions((prev) =>
          prev.map((item) => ({
            ...item,
            originalView: item.view,
            originalEdit: item.edit,
            originalDelete: item.delete,
          })),
        );
      },
    });
    setOriginalPermissions(structuredClone(permissions));
  };

  const handlePermissionChange = (
    rolId: string,
    areaId: string,
    permission: "view" | "edit" | "delete",
    checked: boolean,
  ) => {
    setPermissions((prev) =>
      prev.map((item) => {
        if (item.rol_id !== rolId || item.area_id !== areaId) {
          return item;
        }

        switch (permission) {
          case "view":
            return {
              ...item,
              view: checked,
              edit: checked ? item.edit : false,
              delete: checked ? item.delete : false,
            };

          case "edit":
            return {
              ...item,
              view: checked ? true : item.view,
              edit: checked,
              delete: checked ? item.delete : false,
            };

          case "delete":
            return {
              ...item,
              view: checked,
              edit: checked,
              delete: checked,
            };
        }
      }),
    );
  };

  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
        <table className="min-w-full border-collapse">
          <thead className="bg-slate-100">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-semibold">Rol</th>
              <th className="px-4 py-3 text-left text-sm font-semibold">
                Área
              </th>
              <th className="px-4 py-3 text-center text-sm font-semibold">
                Ver
              </th>
              <th className="px-4 py-3 text-center text-sm font-semibold">
                Editar
              </th>
              <th className="px-4 py-3 text-center text-sm font-semibold">
                Eliminar
              </th>
            </tr>
          </thead>

          <tbody>
            {uniqueRoleAreas.map((roleArea) => {
              const key = `${roleArea.rol}-${roleArea.area}`;
              const permission = permissionsMap.get(
                `${roleArea.rol_id}-${roleArea.area_id}`,
              );

              return (
                <tr
                  key={key}
                  className="border-t hover:bg-slate-50 transition-colors"
                >
                  <td className="px-4 py-3 capitalize">{roleArea.rol}</td>
                  <td className="px-4 py-3 capitalize">{roleArea.area}</td>

                  <td className="px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={permission?.view ?? false}
                      onChange={(e) =>
                        handlePermissionChange(
                          roleArea.rol_id!,
                          roleArea.area_id!,
                          "view",
                          e.target.checked,
                        )
                      }
                      className="h-4 w-4 cursor-pointer"
                    />
                  </td>

                  <td className="px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={permission?.edit ?? false}
                      onChange={(e) =>
                        handlePermissionChange(
                          roleArea.rol_id!,
                          roleArea.area_id!,
                          "edit",
                          e.target.checked,
                        )
                      }
                      className="h-4 w-4 cursor-pointer"
                    />
                  </td>

                  <td className="px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={permission?.delete ?? false}
                      onChange={(e) =>
                        handlePermissionChange(
                          roleArea.rol_id!,
                          roleArea.area_id!,
                          "delete",
                          e.target.checked,
                        )
                      }
                      className="h-4 w-4 cursor-pointer"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end mt-5">
        <Button disabled={!hasChanges || isPending} onClick={handleSave}>
          Guardar cambios
        </Button>
      </div>
    </>
  );
};

export default PermissionsTable;

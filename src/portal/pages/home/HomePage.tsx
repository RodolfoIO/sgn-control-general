import { LoaderModal } from "@/components/loader";
import NoPermission from "@/components/NoPermission";
import { Input } from "@/components/ui/input";
import { useAccessInfo } from "@/hooks/useAccessInfo";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { useMemo, useState } from "react";

interface Acceso {
  id: string;
  nombre: string;
  enlace: string;
  coordinacion: string;
  etiquetas: string[] | null;
  roles_autorizados: string[] | null;
  areas_autorizadas: string[] | null;
}

export function HomePage() {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage("home", user);

  if (!canView) {
    return (
      <NoPermission />
    );
  }
  const { accessData, loading } = useAccessInfo();
  const [search, setSearch] = useState("");

  /**
   * ------------------------------------------------
   * 1. Filtrar accesos permitidos por rol y área
   * ------------------------------------------------
   */
  const authorizedAccess = useMemo(() => {
    if (!user) return [];

    // Si es héroe -> acceso total
    if (user.rol === "heroe") {
      return accessData;
    }

    return accessData.filter((item) => {
      const roleAuthorized =
        !item.roles_autorizados ||
        item.roles_autorizados.length === 0 ||
        item.roles_autorizados.includes(user.rol);

      const areaAuthorized =
        !item.areas_autorizadas ||
        item.areas_autorizadas.length === 0 ||
        item.areas_autorizadas.includes(user.area);

      return roleAuthorized && areaAuthorized;
    });
  }, [accessData, user]);

  /**
   * ------------------------------------------------
   * 2. Agrupar por coordinación
   * ------------------------------------------------
   */
  const groupedAccess = useMemo(() => {
    return authorizedAccess.reduce<Record<string, Acceso[]>>((acc, item) => {
      if (!acc[item.coordinacion]) {
        acc[item.coordinacion] = [];
      }

      acc[item.coordinacion].push(item);
      return acc;
    }, {});
  }, [authorizedAccess]);

  /**
   * ------------------------------------------------
   * 3. Filtrar por búsqueda
   * ------------------------------------------------
   */
  const filteredGroups = useMemo(() => {
    const text = search.toLowerCase().trim();

    if (!text) return groupedAccess;

    const result: Record<string, Acceso[]> = {};

    Object.entries(groupedAccess).forEach(([coord, items]) => {
      const filtered = items.filter((item) => {
        const tags = item.etiquetas?.join(" ").toLowerCase();

        return (
          item.nombre.toLowerCase().includes(text) ||
          tags?.includes(text)
        );
      });

      if (filtered.length > 0) {
        result[coord] = filtered;
      }
    });

    return result;
  }, [groupedAccess, search]);

  const hasAccess = Object.keys(filteredGroups).length > 0;

  return (
    <div className="p-6">
      <h1 className="text-center text-2xl font-bold text-[#1F3361] mb-8">
        Accesos a controles internos de la Subgerencia de Gestión Nacional
      </h1>

      <div className="flex justify-center mb-10">
        <Input
          type="text"
          placeholder="Buscar por nombre o etiquetas..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-5xl"
        />
      </div>

      {!loading && !hasAccess && (
        <div className="max-w-5xl mx-auto bg-white rounded-xl p-10 shadow-md text-center">
          <p className="text-gray-500">
            No tienes accesos disponibles para tu rol o área.
          </p>
        </div>
      )}

      <div className="space-y-8">
        {Object.entries(filteredGroups).map(([coord, items]) => (
          <div
            key={coord}
            className="max-w-5xl mx-auto bg-white rounded-xl p-6 shadow-md"
          >
            <h2 className="text-lg font-semibold text-[#1F3361] border-b-2 border-[#1F3361] pb-2 mb-5">
              {coord}
            </h2>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
              {items.map((item) => (
                <a
                  key={item.id}
                  href={item.enlace}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center bg-[#1F3361] text-white p-4 rounded-lg text-center text-sm shadow-md transition-all duration-200 hover:bg-[#15264A] hover:-translate-y-1"
                >
                  {item.nombre}
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>

      <LoaderModal open={loading} />
    </div>
  );
}
import { useMemo, useState } from "react";
import { Settings2 } from "lucide-react";
import { Link } from "react-router";

import { LoaderModal } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeWhitespace } from "@/helpers/normalizeWhitespace";
import { useAccessInfo } from "@/hooks/useAccessInfo";
import type { Acceso } from "@/interfaces/buttonAccess.interface";
import { textToCompare } from "@/lib/handleString";
import { isSafeHttpUrl } from "@/lib/isSafeHttpUrl";
import type { AuthUser } from "@/store/auth.store";

interface Props {
  user: AuthUser;
  canManageAccesses?: boolean;
}

const ButtonGridAccess = ({ user, canManageAccesses }: Props) => {
  const { accessData, loading } = useAccessInfo();
  const [search, setSearch] = useState("");

  /**
   * ------------------------------------------------
   * 1. Filtrar accesos permitidos por rol y área
   * ------------------------------------------------
   */
  const authorizedAccess = useMemo(() => {
    if (!user) return [];

    const safeAccess = accessData.filter((item) =>
      isSafeHttpUrl(item.enlace),
    );

    // Si es héroe -> acceso total
    if (user.rol === "heroe") {
      return safeAccess;
    }

    return safeAccess.filter((item) => {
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
      const coordinacion =
        normalizeWhitespace(item.coordinacion) || "Sin coordinación";

      if (!acc[coordinacion]) {
        acc[coordinacion] = [];
      }

      acc[coordinacion].push(item);
      return acc;
    }, {});
  }, [authorizedAccess]);

  /**
   * ------------------------------------------------
   * 3. Filtrar por búsqueda
   * ------------------------------------------------
   */
  const filteredGroups = useMemo(() => {
    const text = textToCompare(search);

    if (!text) return groupedAccess;

    const result: Record<string, Acceso[]> = {};

    Object.entries(groupedAccess).forEach(([coord, items]) => {
      const filtered = items.filter((item) => {
        const searchable = [item.nombre, ...(item.etiquetas ?? [])]
          .map(textToCompare)
          .join(" ");

        return searchable.includes(text);
      });

      if (filtered.length > 0) {
        result[coord] = filtered;
      }
    });

    return result;
  }, [groupedAccess, search]);

  const hasAccess = Object.keys(filteredGroups).length > 0;
  const hasAuthorizedAccess = authorizedAccess.length > 0;

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-8 flex flex-col items-center justify-between gap-3 sm:flex-row">
        <h1 className="text-center text-2xl font-bold text-primary sm:text-left">
          Accesos a controles internos de la Subgerencia de Gestión Nacional
        </h1>
        {canManageAccesses && (
          <Button asChild variant="outline">
            <Link to="/home/accesos/gestion">
              <Settings2 className="size-4" />
              Gestionar accesos
            </Link>
          </Button>
        )}
      </div>

      <div className="flex justify-center mb-10">
        <Input
          type="text"
          aria-label="Buscar accesos por nombre o etiquetas"
          placeholder="Buscar por nombre o etiquetas..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-5xl"
        />
      </div>

      {!loading && !hasAuthorizedAccess && (
        <div className="max-w-5xl mx-auto bg-card rounded-xl p-10 shadow-md text-center">
          <p className="text-muted-foreground">
            No tienes accesos disponibles para tu rol o área.
          </p>
        </div>
      )}

      {!loading && hasAuthorizedAccess && !hasAccess && (
        <div className="max-w-5xl mx-auto bg-card rounded-xl p-10 shadow-md text-center">
          <p className="text-muted-foreground">
            No se encontraron accesos para “{search.trim()}”.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => setSearch("")}
          >
            Limpiar búsqueda
          </Button>
        </div>
      )}

      <div className="space-y-8">
        {Object.entries(filteredGroups).map(([coord, items]) => (
          <div
            key={coord}
            className="max-w-5xl mx-auto bg-card rounded-xl p-4 shadow-md sm:p-6"
          >
            <h2 className="text-lg font-semibold text-primary border-b-2 border-primary pb-2 mb-5">
              {coord}
            </h2>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
              {items.map((item) => (
                <a
                  key={item.id}
                  href={item.enlace}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center bg-primary text-primary-foreground p-4 rounded-lg text-center text-sm shadow-md transition-all duration-200 hover:bg-primary/90 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
  )
}

export default ButtonGridAccess;

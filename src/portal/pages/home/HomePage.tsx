import { LoaderModal } from "@/components/loader";
import { Input } from "@/components/ui/input";
import { getAccessButtonsAction } from "@/portal/actions/getAccessButtons.action";
import { useEffect, useMemo, useState } from "react";

interface Acceso {
  id: number;
  label: string;
  link: string;
  coordinacion: string;
  tags: string[];
  acceso_directores: boolean;
  acceso_administradores: boolean;
}

export function HomePage() {
  const [data, setData] = useState<Acceso[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchButtons = async () => {
      const buttons = await getAccessButtonsAction();
      setData(buttons);
      setLoading(false);
    };

    fetchButtons();
  }, []);

  // 🔹 Agrupar por coordinación
  const grouped = useMemo(() => {
    return data.reduce<Record<string, Acceso[]>>((acc, item) => {
      if (!acc[item.coordinacion]) {
        acc[item.coordinacion] = [];
      }
      acc[item.coordinacion].push(item);
      return acc;
    }, {});
  }, [data]);

  // 🔹 Filtrado
  const filteredGroups = useMemo(() => {
    const texto = search.toLowerCase();

    const result: Record<string, Acceso[]> = {};

    Object.entries(grouped).forEach(([coord, items]) => {
      const filtrados = items.filter((item) => {
        const tagsString = item.tags.join(" ").toLowerCase();

        return (
          item.label.toLowerCase().includes(texto) || tagsString.includes(texto)
        );
      });

      if (filtrados.length > 0) {
        result[coord] = filtrados;
      }
    });

    return result;
  }, [grouped, search]);

  return (
    <div className="p-6">
      {/* Título */}
      <h1 className="text-center text-2xl font-bold text-[#1F3361] mb-8">
        Accesos a controles internos de la Subgerencia de Gestión Nacional
      </h1>

      {/* Buscador */}
      <div className="flex justify-center mb-10">
        <Input
          type="text"
          placeholder="Buscar por nombre o etiquetas..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-5xl"
        />
      </div>

      {/* Secciones */}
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
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center bg-[#1F3361] text-white p-4 rounded-lg text-center text-sm shadow-md transition-all duration-200 hover:bg-[#15264A] hover:-translate-y-1"
                >
                  {item.label}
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

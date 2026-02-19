import { FilterTags } from "@/components/FilterTags";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Link, useLocation } from "react-router";
import { getFacilitiesAction } from "../actions/getFacilities.action";
import { useEffect, useState } from "react";
import type { Facility } from "@/interfaces/facilities.response";
import { LoaderModal } from "@/components/loader";
import { FacilitiesTable } from "../components/FacilitiesTable";

export const PublicPage = () => {
  const { pathname } = useLocation()
  const [data, setData] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  // const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    region: [] as string[],
    departamento: [] as string[],
    tipo_instalacion: [] as string[],
    area_deportiva: [] as string[],
  });
  function toggleFilter<K extends keyof typeof filters>(key: K, value: string) {
    setFilters((prev) => {
      const exists = prev[key].includes(value);

      return {
        ...prev,
        [key]: exists
          ? prev[key].filter((v) => v !== value)
          : [...prev[key], value],
      };
    });
  }
  const filteredData = data.filter((item) => {
    return (
      (!filters.region.length || filters.region.includes(item.region)) &&
      (!filters.departamento.length ||
        filters.departamento.includes(item.departamento)) &&
      (!filters.tipo_instalacion.length ||
        filters.tipo_instalacion.includes(item.tipo_instalacion)) &&
      (!filters.area_deportiva.length ||
        filters.area_deportiva.some((area) =>
          item.area_deportiva?.includes(area),
        ))
    );
  });

  useEffect(() => {
    const loadFacilities = async () => {
      const facilities = await getFacilitiesAction();
      setData(facilities);
      setLoading(false);
    };
    loadFacilities();
  }, []);

  function getUniqueValues<T, K extends keyof T>(
    data: T[],
    key: K,
    options?: { splitByComma?: boolean },
  ): string[] {
    const values = data.map((item) => item[key]).filter(Boolean);

    if (options?.splitByComma) {
      return [
        ...new Set(
          values.flatMap((value) =>
            String(value)
              .split(",")
              .map((v) => v.trim()),
          ),
        ),
      ];
    }

    return [...new Set(values.map((v) => String(v)))];
  }
const totalFacilities = data.length;
  function orderItems(items: string[]) {
    return items.sort((a, b) =>
      String(a).localeCompare(String(b), "es", { sensitivity: "base" }),
    );
  }

  const regiones = getUniqueValues(data, "region");
  const departamentos = orderItems(getUniqueValues(data, "departamento"));
  const tiposInstalacion = getUniqueValues(data, "tipo_instalacion");
  const areasDeportivas = orderItems(
    getUniqueValues(data, "area_deportiva", { splitByComma: true }),
  );

  return (
    <>
      <div className="flex flex-col bg-gray-100 min-h-screen">
        <div className="flex justify-between p-4">
          <div>
            <h1 className="text-3xl">Directorio de Instalaciones Deportivas</h1>
            <h2 className="text-xl">Subgerencia de Gestion Nacional</h2>
          </div>
          {
            pathname === "/" && (<div className="items-center">
              <Link to={"/login"}>
                <Button>Iniciar sesion</Button>
              </Link>
              </div>)
          }
          
        </div>
        <div className="grid grid-cols-3 gap-4 m-4">
          <Card>
            <CardHeader>Regiones</CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {regiones.map((region) => (
                <FilterTags
                  key={region}
                  tag={region}
                  color="blue"
                  active={filters.region.includes(region)}
                  onClick={() => toggleFilter("region", region)}
                />
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>Departamentos</CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {departamentos.map((departamento) => (
                <FilterTags
                  key={departamento}
                  tag={departamento}
                  color="green"
                  active={filters.departamento.includes(departamento)}
                  onClick={() => toggleFilter("departamento", departamento)}
                />
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>Tipo</CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {tiposInstalacion.map((tipo) => (
                <FilterTags
                  key={tipo}
                  tag={tipo}
                  color="sky"
                  active={filters.tipo_instalacion.includes(tipo)}
                  onClick={() => toggleFilter("tipo_instalacion", tipo)}
                />
              ))}
            </CardContent>
          </Card>
        </div>
        <div className="grid grid-cols-1 gap-4 mx-4">
          <Card>
            <CardHeader>Areas deportivas</CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {areasDeportivas.map((area) => (
                <FilterTags
                  key={area}
                  tag={area}
                  color="purple"
                  active={filters.area_deportiva.includes(area)}
                  onClick={() => toggleFilter("area_deportiva", area)}
                />
              ))}
            </CardContent>
          </Card>
        </div>
        <p className="mx-4 mt-4 text-gray-400">{filteredData.length} de {totalFacilities} registros</p>
        <div className="grid grid-cols-1 m-4">
          <FacilitiesTable data={filteredData} />
        </div>
      </div>
      <LoaderModal open={loading} message="Sincronizando..." />
    </>
  );
};

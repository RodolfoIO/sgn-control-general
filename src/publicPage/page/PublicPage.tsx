import { FilterTags } from "@/components/FilterTags";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Link, useLocation } from "react-router";
import { useState } from "react";
import { LoaderModal } from "@/components/loader";
import { FacilitiesTable } from "../components/FacilitiesTable";
import { useFacilities } from "@/hooks/useFacilities";

export const PublicPage = () => {
  const { pathname } = useLocation()
  const isPublicDirectory = pathname === "/";
  const {facilitiesData, isLoading} = useFacilities();
  const activeFacilities = facilitiesData.filter( i => i.es_activo);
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
  const filteredData = activeFacilities.filter((item) => {
    return (
      (!filters.region.length || filters.region.includes(item.region)) &&
      (!filters.departamento.length ||
        filters.departamento.includes(item.departamento)) &&
      (!filters.tipo_instalacion.length ||
        filters.tipo_instalacion.includes(item.tipo_instalacion)) &&
      (!filters.area_deportiva.length ||
        filters.area_deportiva.some((area) =>
          item.areas_deportivas?.includes(area),
        ))
    );
  });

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
const totalFacilities = activeFacilities.length;
  function orderItems(items: string[]) {
    return items.sort((a, b) =>
      String(a).localeCompare(String(b), "es", { sensitivity: "base" }),
    );
  }

  const regiones = getUniqueValues(activeFacilities, "region");
  const departamentos = orderItems(getUniqueValues(activeFacilities, "departamento"));
  const tiposInstalacion = getUniqueValues(activeFacilities, "tipo_instalacion");
  const areasDeportivas = orderItems(
    getUniqueValues(activeFacilities, "areas_deportivas", { splitByComma: true }),
  );

  return (
    <>
      <div className="flex flex-col bg-gray-100 min-h-screen">
        <div className="flex justify-between p-4">
          <div>
            <h1 className="text-3xl">
              {isPublicDirectory
                ? "Directorio de Instalaciones Deportivas"
                : "Instalaciones"}
            </h1>
            <h2 className="text-xl">Subgerencia de Gestion Nacional</h2>
          </div>
          {
            isPublicDirectory && (<div className="items-center">
              <Link to={"/login"}>
                <Button>Iniciar sesion</Button>
              </Link>
              </div>)
          }
          
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 m-4">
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
      <LoaderModal open={isLoading} message="Cargando informacion..." />
    </>
  );
};

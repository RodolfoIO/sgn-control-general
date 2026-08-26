import { useMemo, useState } from "react";

import { SearchInput } from "@/components/SearchInput";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { textToCompare } from "@/lib/handleString";
import { usePersonalDirectoryQuery } from "@/queries/directory/usePersonalDirectoryQuery";
import {
  PersonalDirectoryTable,
  PersonalDirectoryTableSkeleton,
} from "../components/PersonalDirectoryTable";

const CollaboratorsDirectoryPage = () => {
  const [search, setSearch] = useState("");
  const { data = [], isLoading, isError } = usePersonalDirectoryQuery();

  const filteredData = useMemo(() => {
    const terms = textToCompare(search).split(/\s+/).filter(Boolean);

    if (terms.length === 0) return data;

    return data.filter((collaborator) => {
      const searchableValues = [
        collaborator.nombre,
        collaborator.puesto,
        collaborator.instalacion,
        collaborator.telefono,
        collaborator.correo,
      ].map(textToCompare);

      return terms.every((term) =>
        searchableValues.some((value) => value.includes(term)),
      );
    });
  }, [data, search]);

  return (
    <Card className="p-6 sm:p-10">
      <CardHeader>
        <CardTitle className="text-xl">Colaboradores</CardTitle>
        <CardDescription>
          Directorio de contacto del personal activo de SGN.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <SearchInput onSearch={setSearch} />

        {!isLoading && !isError && (
          <p className="mb-2 text-sm text-muted-foreground">
            {filteredData.length} de {data.length} registros
          </p>
        )}

        {isLoading ? (
          <PersonalDirectoryTableSkeleton />
        ) : isError ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            No fue posible cargar el directorio de colaboradores.
          </div>
        ) : (
          <PersonalDirectoryTable data={filteredData} />
        )}
      </CardContent>
    </Card>
  );
};

export default CollaboratorsDirectoryPage;

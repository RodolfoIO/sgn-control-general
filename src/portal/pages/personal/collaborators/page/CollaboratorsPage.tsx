import { useState } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SkeletonTable } from "../components/SkeletonTable";
import { useCollaboratorsQuery } from "@/queries/useCollaboratorQuery";
import { CollaboratorsTable } from "../components/CollaboratorsTable";
import { SearchInput } from "../components/searchInput";
import { removeAccents } from "@/lib/handleString";

export const CollaboratorsPage = () => {
  const [search, setSearch] = useState("");

  const { data, isLoading } = useCollaboratorsQuery();

  const filteredData = data?.filter((collaborator) => {
    const terms = removeAccents(search ?? "")
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  
    if (terms.length === 0) return true;
  
    return terms.every((term) =>
      removeAccents(collaborator.nombres ?? "").toLowerCase().includes(term) ||
      removeAccents(collaborator.apellidos ?? "").toLowerCase().includes(term) ||
      removeAccents(collaborator.puesto ?? "").toLowerCase().includes(term) ||
      removeAccents(collaborator.instalacion ?? "").toLowerCase().includes(term)
    );
  });

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Listado de colaboradores</CardTitle>
          <CardDescription>Detalle de colaboradores ingresados</CardDescription>
          <CardAction>
            <Link to="/home/personal/colaborador/new">
              <Button className="p-6">Agregar nuevo</Button>
            </Link>
          </CardAction>
        </CardHeader>
        <CardContent>
          <SearchInput onSearch={setSearch} />
          {isLoading ? (
            <SkeletonTable />
          ) : (
            <CollaboratorsTable data={filteredData} />
          )}
        </CardContent>
      </Card>
    </>
  );
};

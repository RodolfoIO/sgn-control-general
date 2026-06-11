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

export const CollaboratorsPage = () => {
  const [search, setSearch] = useState("");

  const {data, isLoading} = useCollaboratorsQuery();

  const filteredData = data?.filter((collaborator) => {
    const value = search?.toLowerCase();

    return (
      (collaborator.nombres ?? "").toLowerCase().includes(value) ||
      (collaborator.apellidos ?? "").toLowerCase().includes(value) ||
      (collaborator.puesto ?? "").toLowerCase().includes(value) ||
      (collaborator.instalacion ?? "").toLowerCase().includes(value)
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
          {isLoading ? <SkeletonTable /> : <CollaboratorsTable data={filteredData} />}
        </CardContent>
      </Card>
    </>
  );
};

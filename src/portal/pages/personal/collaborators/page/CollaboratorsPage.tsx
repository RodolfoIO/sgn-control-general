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
import { ButtonGroup } from "@/components/ui/button-group";

export const CollaboratorsPage = () => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("active");

  const { data, isLoading } = useCollaboratorsQuery();

  const filteredData = data?.filter((collaborator) => {
    // Filtro por estado
    const matchesStatus =
      statusFilter === "all"
        ? true
        : statusFilter === "active"
          ? collaborator.es_activo
          : !collaborator.es_activo;

    // Filtro por búsqueda
    const terms = removeAccents(search ?? "")
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    const matchesSearch =
      terms.length === 0 ||
      terms.every(
        (term) =>
          removeAccents(collaborator.nombres ?? "")
            .toLowerCase()
            .includes(term) ||
          removeAccents(collaborator.apellidos ?? "")
            .toLowerCase()
            .includes(term) ||
          removeAccents(collaborator.puesto ?? "")
            .toLowerCase()
            .includes(term) ||
          removeAccents(collaborator.instalacion ?? "")
            .toLowerCase()
            .includes(term),
      );

    return matchesStatus && matchesSearch;
  });

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Listado de colaboradores</CardTitle>
          <CardDescription>Detalle de colaboradores</CardDescription>
          <CardAction>
            <Link to="/home/personal/colaborador/new">
              <Button className="p-6">Agregar nuevo</Button>
            </Link>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div>
            <ButtonGroup className="mb-4">

              <Button
                variant={statusFilter === "active" ? "default" : "outline"}
                onClick={() => setStatusFilter("active")}
              >
                Activos
              </Button>

              <Button
                variant={statusFilter === "inactive" ? "default" : "outline"}
                onClick={() => setStatusFilter("inactive")}
              >
                Inactivos
              </Button>
              <Button
                variant={statusFilter === "all" ? "default" : "outline"}
                onClick={() => setStatusFilter("all")}
              >
                Todos
              </Button>
            </ButtonGroup>
          </div>
          <SearchInput onSearch={setSearch} />
          <h2 className="mb-2">
          {filteredData?.length} registros
          </h2> 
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

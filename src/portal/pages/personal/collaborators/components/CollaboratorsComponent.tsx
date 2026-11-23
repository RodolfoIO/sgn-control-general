import { useMemo, useState } from "react";
import { useCollaboratorsQuery } from "@/queries/personal/useCollaboratorQuery";
import { removeAccents } from "@/lib/handleString";
import { useFacilities } from "@/hooks/useFacilities";
import { useAuthStore } from "@/store/auth.store";
import { getFacilitiesAvailableToUser } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";
import { canUserViewRegionalCollaborator } from "../helpers/collaboratorAccess";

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

import { CollaboratorsTable } from "../components/CollaboratorsTable";
import { SearchInput } from "@/components/SearchInput";

import { ButtonGroup } from "@/components/ui/button-group";

interface Props {
  canEdit?: boolean;
  canDelete?: boolean;
}

const CollaboratorsComponent = ({ canEdit, canDelete }: Props) => {
  const user = useAuthStore((state) => state.user);
  const [search, setSearch] = useState("");
  const canManageUnassigned = Boolean(canEdit || canDelete);

  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("active");

  const [renglonFilter, setRenglonFilter] = useState<string[]>([
    "011",
    "021",
    "022",
  ]);

  const { data, isLoading: isCollaboratorsLoading } = useCollaboratorsQuery();
  const { facilitiesData, isLoading: isFacilitiesLoading } = useFacilities();

  const availableFacilityIds = useMemo(
    () =>
      new Set(
        getFacilitiesAvailableToUser(facilitiesData, user).map(
          (facility) => facility.id,
        ),
      ),
    [facilitiesData, user],
  );

  const isLoading = isCollaboratorsLoading || isFacilitiesLoading;

  const filteredData = data?.filter((collaborator) => {
    const isUnassigned = !collaborator.instalacion_id;
    // Solo mostrar colaboradores de las instalaciones permitidas para el usuario.
    const matchesFacility = isUnassigned
      ? canManageUnassigned
      : availableFacilityIds.has(collaborator.instalacion_id);
    const matchesRegionalVisibility = canUserViewRegionalCollaborator(
      collaborator,
      user,
      facilitiesData,
    );

    // Filtro por renglon
    const matchesRenglon = renglonFilter.includes(collaborator.renglon ?? "");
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

    return (
      matchesFacility &&
      matchesRegionalVisibility &&
      matchesStatus &&
      matchesSearch &&
      matchesRenglon
    );
  });

  const handleToggleRenglon = (renglon: string) => {
    setRenglonFilter((prev) =>
      prev.includes(renglon)
        ? prev.filter((r) => r !== renglon)
        : [...prev, renglon],
    );
  };
  return (
    <Card className="p-10">
      <CardHeader>
        <CardTitle className="text-xl">Listado de colaboradores</CardTitle>
        <CardDescription>Detalle de colaboradores</CardDescription>
        {canEdit && (
          <CardAction>
            <Link to="/home/personal/colaborador/new">
              <Button className="p-6">Agregar nuevo</Button>
            </Link>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <div className="flex flex-row gap-4">
          <div>
            Estatus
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
          <div>
            <div className="flex flex-row items-center gap-1">
              <div>Renglones</div>
              <span
                className="text-blue-500 cursor-pointer text-sm hover:underline"
                onClick={() => setRenglonFilter([])}
              >
                (Limpiar)
              </span>
            </div>
            <ButtonGroup className="mb-4">
              <Button
                variant={renglonFilter.includes("011") ? "default" : "outline"}
                onClick={() => handleToggleRenglon("011")}
              >
                011
              </Button>

              <Button
                variant={renglonFilter.includes("021") ? "default" : "outline"}
                onClick={() => handleToggleRenglon("021")}
              >
                021
              </Button>
              <Button
                variant={renglonFilter.includes("022") ? "default" : "outline"}
                onClick={() => handleToggleRenglon("022")}
              >
                022
              </Button>
              <Button
                variant={renglonFilter.includes("018") ? "default" : "outline"}
                onClick={() => handleToggleRenglon("018")}
              >
                018
              </Button>
              <Button
                variant={renglonFilter.includes("029") ? "default" : "outline"}
                onClick={() => handleToggleRenglon("029")}
              >
                029
              </Button>
              <Button
                variant={renglonFilter.includes("") ? "default" : "outline"}
                onClick={() => handleToggleRenglon("")}
              >
                Sin asignar
              </Button>
            </ButtonGroup>
          </div>
        </div>

        <SearchInput onSearch={setSearch} />
        <h2 className="mb-2">{filteredData?.length} registros</h2>
        {isLoading ? (
          <SkeletonTable />
        ) : (
          <CollaboratorsTable data={filteredData} />
        )}
      </CardContent>
    </Card>
  );
};

export default CollaboratorsComponent;

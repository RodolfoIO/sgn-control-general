import { CircleAlert, Network } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { AreaCatalogs } from "@/interfaces/facilityAreas.interface";
import {
  useAreaCatalogsQuery,
  useFacilityAreaSummaryQuery,
} from "@/queries/useFacilityAreasQuery";
import { FacilityAreaSummaryTable } from "../components/FacilityAreaSummaryTable";

const EMPTY_CATALOGS: AreaCatalogs = {
  instalaciones: [],
  deportes: [],
  tipos_area: [],
  categorias_elemento: [],
  subcategorias_elemento: [],
  tipos_elemento: [],
};

const FacilityAreaSummaryPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const catalogsQuery = useAreaCatalogsQuery();
  const summaryQuery = useFacilityAreaSummaryQuery();
  const catalogs = catalogsQuery.data ?? EMPTY_CATALOGS;

  const openInstallation = (installationId: string) => {
    navigate(
      `/home/directorio/instalaciones/areas?instalacion=${encodeURIComponent(installationId)}`,
    );
  };

  if (catalogsQuery.isError) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="flex items-center gap-3 py-10 text-destructive">
          <CircleAlert className="size-5 shrink-0" />
          <div>
            <p>No fue posible cargar los catálogos de áreas.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Verifique su permiso y vuelva a intentarlo.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <main className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Directorio SGN
          </p>
          <h1 className="mt-1 text-3xl font-semibold">
            Resumen de áreas por región
          </h1>
          <p className="mt-2 max-w-4xl text-muted-foreground">
            Consulte la cobertura de áreas, subáreas, deportes y tipos de área
            de las instalaciones dentro de su alcance.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/home/directorio/instalaciones/areas">
            <Network className="size-4" /> Gestionar áreas
          </Link>
        </Button>
      </div>

      <FacilityAreaSummaryTable
        installations={catalogs.instalaciones}
        areas={summaryQuery.data ?? []}
        isLoading={summaryQuery.isLoading}
        isError={summaryQuery.isError}
        error={summaryQuery.error}
        selectedInstallationId={searchParams.get("instalacion") ?? ""}
        onSelectInstallation={openInstallation}
      />
    </main>
  );
};

export default FacilityAreaSummaryPage;

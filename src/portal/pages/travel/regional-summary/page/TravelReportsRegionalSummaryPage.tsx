import { useMemo, useState } from "react";
import { AlertCircle, Building2, CalendarDays, CheckCircle2, Clock3, ListChecks } from "lucide-react";
import { Link } from "react-router";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useFacilities } from "@/hooks/useFacilities";
import { useGetConfirmedTravelInformsQuery } from "@/queries/travels/useTravelsQuery";
import { useAuthStore } from "@/store/auth.store";
import { getMonthOptions } from "../../gantt/helpers/facilityReportGantt";
import { getFacilitiesAvailableToUser } from "../../gantt/helpers/facilityReportAccess";
import {
  ALL_MONTHS,
  buildFacilityReportSummaries,
  getSummaryYearOptions,
  groupSummariesByRegion,
} from "../helpers/travelReportRegionalSummary";

const currentYearValue = () => String(new Date().getFullYear());
const currentMonthValue = () =>
  String(new Date().getMonth() + 1).padStart(2, "0");

const TravelReportsRegionalSummaryPage = () => {
  const user = useAuthStore((state) => state.user);
  const [selectedYear, setSelectedYear] = useState(currentYearValue);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthValue);
  const {
    facilitiesData,
    isLoading: isFacilitiesLoading,
    isError: isFacilitiesError,
  } = useFacilities();
  const {
    data: confirmedInforms = [],
    isLoading: isInformsLoading,
    isError: isInformsError,
  } = useGetConfirmedTravelInformsQuery();

  const availableFacilities = useMemo(
    () => getFacilitiesAvailableToUser(facilitiesData, user),
    [facilitiesData, user],
  );
  const yearOptions = useMemo(
    () => getSummaryYearOptions(confirmedInforms),
    [confirmedInforms],
  );
  const monthOptions = useMemo(() => getMonthOptions(), []);
  const summaries = useMemo(
    () =>
      buildFacilityReportSummaries(
        availableFacilities,
        confirmedInforms,
        selectedYear,
        selectedMonth,
      ),
    [availableFacilities, confirmedInforms, selectedMonth, selectedYear],
  );
  const regionalSummaries = useMemo(
    () => groupSummariesByRegion(summaries),
    [summaries],
  );
  const hasReports = summaries.some((summary) => summary.total > 0);
  const isLoading = isFacilitiesLoading || isInformsLoading;
  const isError = isFacilitiesError || isInformsError;

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Resumen regional de reportes
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Seguimiento por región e instalación de los reportes de visitas confirmadas.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Año</label>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {yearOptions.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Mes</label>
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-full sm:w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_MONTHS}>Todos los meses</SelectItem>
                {monthOptions.map((month) => (
                  <SelectItem key={month.value} value={month.value}>
                    <span className="capitalize">{month.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {isError ? (
        <Card>
          <CardContent className="flex items-center gap-3 p-6 text-sm text-red-700">
            <AlertCircle className="size-5 shrink-0" />
            No fue posible cargar las instalaciones o los reportes confirmados.
          </CardContent>
        </Card>
      ) : availableFacilities.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
            <Building2 className="size-6" />
            No tienes instalaciones deportivas asignadas para consultar.
          </CardContent>
        </Card>
      ) : (
        <>
          {!hasReports && (
            <Card>
              <CardContent className="p-4 text-sm text-muted-foreground">
                No hay reportes confirmados para el período seleccionado. Las instalaciones se muestran con métricas en cero.
              </CardContent>
            </Card>
          )}

          {regionalSummaries.map((regionalSummary) => (
            <Card key={regionalSummary.region} className="overflow-hidden">
              <CardHeader className="border-b py-4">
                <CardTitle className="text-base">{regionalSummary.region}</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto p-0">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-muted/50 text-left text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 font-medium">Instalación</th>
                      <th className="px-5 py-3 text-right font-medium">Reportes</th>
                      <th className="px-5 py-3 text-right font-medium">Finalizados</th>
                      <th className="px-5 py-3 text-right font-medium">En proceso</th>
                      <th className="px-5 py-3 text-right font-medium">Fuera de tiempo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regionalSummary.facilities.map((summary) => (
                      <tr key={summary.facilityId} className="border-t">
                        <td className="px-5 py-3 font-medium">
                          <Link
                            className="text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            to={`/home/visitas/cronograma?instalacion=${encodeURIComponent(summary.facilityId)}`}
                          >
                            {summary.facilityName}
                          </Link>
                        </td>
                        <td className="px-5 py-3 text-right">{summary.total}</td>
                        <td className="px-5 py-3 text-right text-emerald-700">{summary.completed}</td>
                        <td className="px-5 py-3 text-right text-amber-700">{summary.inProgress}</td>
                        <td className="px-5 py-3 text-right text-red-700">{summary.overdue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          ))}
        </>
      )}

      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><ListChecks className="size-3.5" />Reportes totales</span>
        <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-emerald-600" />Finalizados</span>
        <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5 text-amber-600" />En proceso</span>
        <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5 text-red-600" />Fuera de tiempo</span>
      </div>
    </div>
  );
};

export default TravelReportsRegionalSummaryPage;

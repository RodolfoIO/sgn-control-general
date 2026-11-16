import { useMemo, useState, type ReactNode } from "react";
import { BarChart3, CalendarDays, Users } from "lucide-react";
import { Bar } from "react-chartjs-2";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import ChartDataLabels from "chartjs-plugin-datalabels";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PAGE_PERMISSIONS, HERO_ROLE } from "@/constants/pagePermissions";
import type { MonthlyAdmissionRecord } from "@/interfaces/admissions/dailyAdmission.interface";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import { useAdmissionsFacilitiesQuery, useAdmissionsYearOverviewQuery } from "@/queries/admissions/useDailyAdmissionsQuery";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend, ChartDataLabels);

const ALL = "__todas__";
const NO_REGION = "__sin_region__";
const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const getCurrentYear = () => Number(new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Guatemala",
  year: "numeric",
}).format(new Date()));
const getTodayInGuatemala = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Guatemala",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const getExpectedReportDays = (year: number) => {
  const [todayYear, todayMonth, todayDay] = getTodayInGuatemala().split("-").map(Number);
  if (year > todayYear) return 0;
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const daysInMonth = new Date(year, month, 0).getDate();
    if (year < todayYear || month < todayMonth) return daysInMonth;
    if (month === todayMonth) return todayDay;
    return 0;
  }).reduce((sum, days) => sum + days, 0);
};
const asMessage = (error: unknown) => error instanceof Error ? error.message : "Ocurrió un error inesperado.";

type YearMonthSummary = { hombres: number; mujeres: number; reportes: number };
type MissingReportRow = YearMonthSummary & {
  key: string;
  nombre: string;
  instalaciones: number;
  diasSinReporte: number;
};
const emptySummary = (): YearMonthSummary => ({ hombres: 0, mujeres: 0, reportes: 0 });
const sumReports = (reports: MonthlyAdmissionRecord[]) => reports.reduce(
  (summary, report) => ({
    hombres: summary.hombres + report.hombres,
    mujeres: summary.mujeres + report.mujeres,
    reportes: summary.reportes + 1,
  }),
  { hombres: 0, mujeres: 0, reportes: 0 },
);

const MonthlyAdmissionsPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage(PAGE_PERMISSIONS.dailyAdmissions, user);
  const facilitiesQuery = useAdmissionsFacilitiesQuery();
  const facilities = useMemo(() => facilitiesQuery.data ?? [], [facilitiesQuery.data]);
  const regions = useMemo(
    () => [...new Set(facilities.map((facility) => facility.region ?? NO_REGION))]
      .sort((left, right) => left.localeCompare(right, "es")),
    [facilities],
  );
  const currentYear = getCurrentYear();
  const [year, setYear] = useState(currentYear);
  const [selectedRegion, setSelectedRegion] = useState(ALL);
  const [selectedFacilityId, setSelectedFacilityId] = useState(ALL);
  const years = Array.from({ length: 10 }, (_, index) => currentYear - index);

  const facilitiesInRegion = facilities.filter((facility) =>
    selectedRegion === ALL || (facility.region ?? NO_REGION) === selectedRegion,
  );
  const facilityId = facilitiesInRegion.some((facility) => facility.id === selectedFacilityId)
    ? selectedFacilityId
    : ALL;
  const selectedFacilities = facilityId === ALL
    ? facilitiesInRegion
    : facilitiesInRegion.filter((facility) => facility.id === facilityId);
  const reportsQuery = useAdmissionsYearOverviewQuery(selectedFacilities, year);
  const reports = useMemo(() => reportsQuery.data ?? [], [reportsQuery.data]);
  const monthlyTotals = useMemo(() => {
    const totals = Array.from({ length: 12 }, emptySummary);
    for (const report of reports) {
      const monthIndex = Number(report.fecha.slice(5, 7)) - 1;
      if (monthIndex < 0 || monthIndex > 11) continue;
      totals[monthIndex].hombres += report.hombres;
      totals[monthIndex].mujeres += report.mujeres;
      totals[monthIndex].reportes += 1;
    }
    return totals;
  }, [reports]);
  const annualTotals = useMemo(() => sumReports(reports), [reports]);
  const facilitiesReporting = new Set(reports.map((report) => report.instalacion_id)).size;
  const missingReportRows = useMemo(() => {
    const expectedDays = getExpectedReportDays(year);
    const reportsByFacility = new Map<string, MonthlyAdmissionRecord[]>();
    for (const report of reports) {
      const facilityReports = reportsByFacility.get(report.instalacion_id) ?? [];
      facilityReports.push(report);
      reportsByFacility.set(report.instalacion_id, facilityReports);
    }

    const groups = new Map<string, MissingReportRow>();
    for (const facility of selectedFacilities) {
      const groupByRegion = selectedRegion === ALL;
      const groupKey = groupByRegion ? facility.region ?? NO_REGION : facility.id;
      const groupName = groupByRegion
        ? (facility.region ?? "Sin región")
        : facility.nombre_instalacion;
      const row = groups.get(groupKey) ?? {
        key: groupKey,
        nombre: groupName,
        instalaciones: 0,
        diasSinReporte: 0,
        ...emptySummary(),
      };
      const facilityReports = reportsByFacility.get(facility.id) ?? [];
      row.instalaciones += 1;
      row.reportes += facilityReports.length;
      row.diasSinReporte += Math.max(0, expectedDays - new Set(facilityReports.map((report) => report.fecha)).size);
      for (const report of facilityReports) {
        row.hombres += report.hombres;
        row.mujeres += report.mujeres;
      }
      groups.set(groupKey, row);
    }

    return [...groups.values()].sort((left, right) => left.nombre.localeCompare(right.nombre, "es"));
  }, [reports, selectedFacilities, selectedRegion, year]);
  const missingReportTotals = missingReportRows.reduce((totals, row) => ({
    instalaciones: totals.instalaciones + row.instalaciones,
    diasSinReporte: totals.diasSinReporte + row.diasSinReporte,
    reportes: totals.reportes + row.reportes,
    hombres: totals.hombres + row.hombres,
    mujeres: totals.mujeres + row.mujeres,
  }), { instalaciones: 0, diasSinReporte: 0, reportes: 0, hombres: 0, mujeres: 0 });
  const regionName = selectedRegion === ALL ? "Todas las regiones" : selectedRegion === NO_REGION ? "Sin región" : selectedRegion;
  const selectedFacility = selectedFacilities.length === 1 && facilityId !== ALL ? selectedFacilities[0] : null;
  const scopeLabel = selectedFacility?.nombre_instalacion
    ?? (selectedRegion !== ALL ? `Región ${regionName}` : user?.rol === HERO_ROLE ? "Nacional" : "Todas las instalaciones de tu alcance");
  const totalTitle = user?.rol === HERO_ROLE && selectedRegion === ALL && facilityId === ALL
    ? "Ingreso nacional"
    : "Ingreso de la selección";
  const chartData = {
    labels: MONTHS,
    datasets: [
      {
        label: "Hombres",
        data: monthlyTotals.map((month) => month.reportes ? month.hombres : null),
        backgroundColor: "#3b82f6",
        borderRadius: 4,
        stack: "ingresos",
      },
      {
        label: "Mujeres",
        data: monthlyTotals.map((month) => month.reportes ? month.mujeres : null),
        backgroundColor: "#ec4899",
        borderRadius: 4,
        stack: "ingresos",
      },
    ],
  };

  if (facilitiesQuery.isLoading) return <PageState title="Cargando instalaciones…" />;
  if (facilitiesQuery.isError) return <PageState title="No se pudieron cargar las instalaciones." detail={asMessage(facilitiesQuery.error)} onRetry={() => void facilitiesQuery.refetch()} />;
  if (!canView) return <PageState title="Sin permiso para consultar ingresos." detail="Solicita el permiso Ver en Autorizaciones." />;
  if (facilities.length === 0) return <PageState title="No hay instalaciones disponibles" detail="No encontramos instalaciones activas dentro de las plazas asignadas a tu usuario." />;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Control de ingresos</p>
        <h1 className="mt-1 text-3xl font-semibold capitalize">Visualización mensual</h1>
        <p className="mt-2 text-muted-foreground">Compara los ingresos de hombres y mujeres mes a mes por región e instalación deportiva.</p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FilterSelect id="monthly-year" label="Año" value={String(year)} onChange={(value) => setYear(Number(value))}>
          {years.map((option) => <SelectItem key={option} value={String(option)}>{option}</SelectItem>)}
        </FilterSelect>
        <FilterSelect id="monthly-region" label="Región" value={selectedRegion} onChange={(value) => {
          setSelectedRegion(value);
          setSelectedFacilityId(ALL);
        }}>
          <SelectItem value={ALL}>Todas las regiones</SelectItem>
          {regions.map((option) => <SelectItem key={option} value={option}>{option === NO_REGION ? "Sin región" : option}</SelectItem>)}
        </FilterSelect>
        <FilterSelect id="monthly-facility" label="Instalación deportiva" value={facilityId} onChange={setSelectedFacilityId}>
          <SelectItem value={ALL}>{selectedRegion === ALL ? "Todas las instalaciones" : "Todas las instalaciones de la región"}</SelectItem>
          {facilitiesInRegion.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion}</SelectItem>)}
        </FilterSelect>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Users} label={totalTitle} value={annualTotals.hombres + annualTotals.mujeres} detail={scopeLabel} />
        <MetricCard icon={Users} label="Hombres" value={annualTotals.hombres} detail={`Total acumulado · ${year}`} />
        <MetricCard icon={Users} label="Mujeres" value={annualTotals.mujeres} detail={`Total acumulado · ${year}`} />
        <MetricCard icon={CalendarDays} label="Reportes" value={annualTotals.reportes} detail={`${facilitiesReporting} instalaciones con reportes`} />
      </section>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5" />Ingresos mensuales · {scopeLabel} · {year}</CardTitle></CardHeader>
        <CardContent>
          {reportsQuery.isLoading ? <p className="py-8 text-center text-muted-foreground">Cargando ingresos…</p> : reportsQuery.isError ? (
            <div className="py-8 text-center"><p className="text-destructive">No se pudieron cargar los ingresos del año.</p><p className="mt-2 text-sm text-muted-foreground">{asMessage(reportsQuery.error)}</p><Button className="mt-3" variant="outline" onClick={() => void reportsQuery.refetch()}>Reintentar</Button></div>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap gap-4 text-sm text-muted-foreground"><span><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm bg-blue-500" />Hombres</span><span><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm bg-pink-500" />Mujeres</span><span>Una columna vacía indica que no hay reportes; un total de 0 sí corresponde a días reportados con cero ingresos.</span></div>
              <div className="h-80"><Bar data={chartData} options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    callbacks: {
                      footer: (items) => {
                        const monthIndex = items[0]?.dataIndex;
                        if (monthIndex == null) return "";
                        const month = monthlyTotals[monthIndex];
                        return month.reportes
                          ? `Total: ${(month.hombres + month.mujeres).toLocaleString("es-GT")} · ${month.reportes} reportes`
                          : "Sin reportes";
                      },
                    },
                  },
                  datalabels: {
                    labels: {
                      amount: {
                        color: "#fff",
                        font: { size: 10, weight: "bold" },
                        formatter: (value: unknown) => value == null || Number(value) === 0 ? null : Number(value).toLocaleString("es-GT"),
                      },
                      total: {
                        color: "#0f172a",
                        anchor: "end",
                        align: "end",
                        offset: 3,
                        font: { size: 10, weight: "bold" },
                        formatter: (value: unknown, context) => {
                          if (context.datasetIndex !== 1 || value == null) return null;
                          const month = monthlyTotals[context.dataIndex];
                          return month.reportes ? (month.hombres + month.mujeres).toLocaleString("es-GT") : null;
                        },
                      },
                    },
                  },
                },
                scales: {
                  x: { stacked: true, grid: { display: false } },
                  y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } },
                },
              }} /></div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{selectedRegion === ALL ? "Días sin reporte por región" : "Días sin reporte por instalación"} · {year}</CardTitle>
          <p className="text-sm text-muted-foreground">Se cuentan los días transcurridos del año; los días futuros no se consideran pendientes.</p>
        </CardHeader>
        <CardContent>
          {reportsQuery.isLoading ? <p className="py-6 text-center text-muted-foreground">Cargando detalle…</p> : reportsQuery.isError ? (
            <p className="py-6 text-center text-destructive">No se pudo cargar el detalle de faltantes.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-3 font-medium">{selectedRegion === ALL ? "Región" : "Instalación deportiva"}</th>{selectedRegion === ALL && <th className="px-3 py-3 text-right font-medium">Instalaciones</th>}<th className="px-3 py-3 text-right font-medium">Reportes diarios</th><th className="px-3 py-3 text-right font-medium">Días sin reporte</th><th className="px-3 py-3 text-right font-medium">Hombres</th><th className="px-3 py-3 text-right font-medium">Mujeres</th><th className="px-3 py-3 text-right font-medium">Total</th></tr></thead>
                <tbody>{missingReportRows.map((row) => <tr key={row.key} className="border-b last:border-0"><td className="px-3 py-3 font-medium">{row.nombre}</td>{selectedRegion === ALL && <td className="px-3 py-3 text-right tabular-nums">{row.instalaciones.toLocaleString("es-GT")}</td>}<td className="px-3 py-3 text-right tabular-nums">{row.reportes.toLocaleString("es-GT")}</td><td className="px-3 py-3 text-right font-semibold tabular-nums">{row.diasSinReporte.toLocaleString("es-GT")}</td><td className="px-3 py-3 text-right tabular-nums">{row.hombres.toLocaleString("es-GT")}</td><td className="px-3 py-3 text-right tabular-nums">{row.mujeres.toLocaleString("es-GT")}</td><td className="px-3 py-3 text-right font-semibold tabular-nums">{(row.hombres + row.mujeres).toLocaleString("es-GT")}</td></tr>)}</tbody>
                <tfoot><tr className="border-t-2 bg-muted/40 font-semibold"><td className="px-3 py-3">Total</td>{selectedRegion === ALL && <td className="px-3 py-3 text-right tabular-nums">{missingReportTotals.instalaciones.toLocaleString("es-GT")}</td>}<td className="px-3 py-3 text-right tabular-nums">{missingReportTotals.reportes.toLocaleString("es-GT")}</td><td className="px-3 py-3 text-right tabular-nums">{missingReportTotals.diasSinReporte.toLocaleString("es-GT")}</td><td className="px-3 py-3 text-right tabular-nums">{missingReportTotals.hombres.toLocaleString("es-GT")}</td><td className="px-3 py-3 text-right tabular-nums">{missingReportTotals.mujeres.toLocaleString("es-GT")}</td><td className="px-3 py-3 text-right tabular-nums">{(missingReportTotals.hombres + missingReportTotals.mujeres).toLocaleString("es-GT")}</td></tr></tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">Solo se incluyen reportes visibles según tu permiso y las instalaciones disponibles por tus plazas activas. Selecciona “Todas las regiones” y “Todas las instalaciones” para el total de tu alcance.</p>
    </div>
  );
};

const FilterSelect = ({ id, label, value, onChange, children }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) => (
  <div className="space-y-2"><Label htmlFor={id}>{label}</Label><Select value={value} onValueChange={onChange}><SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger><SelectContent>{children}</SelectContent></Select></div>
);

const MetricCard = ({ icon: Icon, label, value, detail }: {
  icon: typeof Users;
  label: string;
  value: number;
  detail: string;
}) => (
  <Card><CardContent className="flex items-start justify-between gap-3 p-5"><div><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value.toLocaleString("es-GT")}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div><Icon className="h-5 w-5 shrink-0 text-primary" /></CardContent></Card>
);

const PageState = ({ title, detail, onRetry }: { title: string; detail?: string; onRetry?: () => void }) => (
  <Card><CardContent className="flex min-h-48 flex-col items-center justify-center gap-2 p-8 text-center"><h1 className="text-lg font-semibold">{title}</h1>{detail && <p className="max-w-xl text-sm text-muted-foreground">{detail}</p>}{onRetry && <Button variant="outline" onClick={onRetry}>Reintentar</Button>}</CardContent></Card>
);

export default MonthlyAdmissionsPage;

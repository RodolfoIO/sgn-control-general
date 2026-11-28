import { useMemo, useState, type FormEvent } from "react";
import { BarChart3, CalendarDays, Check, CircleAlert, Pencil, Trash2, Users } from "lucide-react";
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
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import type { DailyAdmission } from "@/interfaces/admissions/dailyAdmission.interface";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { useAuthStore } from "@/store/auth.store";
import {
  useAdmissionsFacilitiesQuery,
  useCreateDailyAdmissionMutation,
  useDailyAdmissionsQuery,
  useDeleteDailyAdmissionMutation,
  useUpdateDailyAdmissionMutation,
} from "@/queries/admissions/useDailyAdmissionsQuery";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend, ChartDataLabels);

const NO_REGION = "__sin_region__";
const ALL_REGIONS = "__todas_las_regiones__";
const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

const getTodayInGuatemala = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const getPreviousDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  const previousDate = new Date(Date.UTC(year, month - 1, day - 1));
  return `${previousDate.getUTCFullYear()}-${String(previousDate.getUTCMonth() + 1).padStart(2, "0")}-${String(previousDate.getUTCDate()).padStart(2, "0")}`;
};

const getCurrentMonth = () => getTodayInGuatemala().slice(0, 7);
const getMonthDays = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(year, monthNumber, 0).getDate();
};
const formatLongDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-GT", { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, day, 12)));
};
const formatMonth = (value: string) => {
  const [year, month] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-GT", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, 1, 12)));
};
const asMessage = (error: unknown) => error instanceof Error ? error.message : "Ocurrió un error inesperado.";

const DailyAdmissionsPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canCreate, canEdit, canDelete } = useGetPermissionsByPage(PAGE_PERMISSIONS.dailyAdmissions, user);
  const canUpdate = canEdit || canDelete;
  const facilitiesQuery = useAdmissionsFacilitiesQuery();
  const facilities = useMemo(() => facilitiesQuery.data ?? [], [facilitiesQuery.data]);
  const regions = useMemo(
    () => [...new Set(facilities.map((facility) => facility.region ?? NO_REGION))]
      .sort((left, right) => left.localeCompare(right, "es")),
    [facilities],
  );
  const [selectedRegion, setSelectedRegion] = useState(ALL_REGIONS);
  const [selectedFacilityId, setSelectedFacilityId] = useState("");
  const region = selectedRegion === ALL_REGIONS || regions.includes(selectedRegion)
    ? selectedRegion
    : ALL_REGIONS;
  const facilitiesForSelection = region === ALL_REGIONS
    ? facilities
    : facilities.filter((facility) => (facility.region ?? NO_REGION) === region);
  const facilityId = facilitiesForSelection.some((facility) => facility.id === selectedFacilityId)
    ? selectedFacilityId
    : facilitiesForSelection[0]?.id ?? "";
  const currentMonth = getCurrentMonth();
  const currentYear = Number(currentMonth.slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const [monthNumber, setMonthNumber] = useState(currentMonth.slice(5, 7));
  const month = `${year}-${monthNumber}`;
  const years = Array.from({ length: 5 }, (_, index) => currentYear - index);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DailyAdmission | null>(null);
  const [newReportDate, setNewReportDate] = useState("");

  const reportsQuery = useDailyAdmissionsQuery(facilityId, month);
  const createMutation = useCreateDailyAdmissionMutation(facilityId, month);
  const updateMutation = useUpdateDailyAdmissionMutation(facilityId, month);
  const deleteMutation = useDeleteDailyAdmissionMutation(facilityId, month);
  const reports = useMemo(() => reportsQuery.data ?? [], [reportsQuery.data]);
  const today = getTodayInGuatemala();
  const latestReportableDate = getPreviousDate(today);
  const dayCount = getMonthDays(month);
  const lastElapsedDay = month === latestReportableDate.slice(0, 7)
    ? Number(latestReportableDate.slice(8, 10))
    : month < latestReportableDate.slice(0, 7) ? dayCount : 0;
  const reportedCount = reports.length;
  const pendingCount = Math.max(0, lastElapsedDay - reportedCount);
  const totalEntries = reports.reduce((sum, report) => sum + report.hombres + report.mujeres, 0);

  const chartData = useMemo(() => {
    const byDate = new Map(reports.map((report) => [report.fecha, report]));
    const dates = Array.from({ length: dayCount }, (_, index) =>
      `${month}-${String(index + 1).padStart(2, "0")}`,
    );
    return {
      labels: dates.map((date) => date.slice(8, 10)),
      datasets: [
        {
          label: "Hombres",
          data: dates.map((date) => byDate.has(date) ? byDate.get(date)!.hombres : null),
          borderColor: "#2563eb",
          backgroundColor: "#3b82f6",
          borderRadius: 3,
          stack: "daily-admissions",
        },
        {
          label: "Mujeres",
          data: dates.map((date) => byDate.has(date) ? byDate.get(date)!.mujeres : null),
          borderColor: "#db2777",
          backgroundColor: "#ec4899",
          borderRadius: 3,
          stack: "daily-admissions",
        },
      ],
    };
  }, [dayCount, month, reports]);

  const openCreate = (date = month === today.slice(0, 7) ? latestReportableDate : `${month}-01`) => {
    setEditing(null);
    setNewReportDate(date);
    setDialogOpen(true);
  };
  const openEdit = (report: DailyAdmission) => {
    setEditing(report);
    setDialogOpen(true);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fecha = String(form.get("fecha") ?? "");
    const hombres = Number(form.get("hombres"));
    const mujeres = Number(form.get("mujeres"));
    if (!Number.isSafeInteger(hombres) || hombres < 0 || hombres > 2147483647 ||
      !Number.isSafeInteger(mujeres) || mujeres < 0 || mujeres > 2147483647) {
      toast.error("Ingresa cantidades enteras no negativas.");
      return;
    }
    if (fecha > latestReportableDate) {
      toast.error("Solo puedes registrar ingresos hasta el día anterior a la consulta.");
      return;
    }

    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.id, values: { hombres, mujeres } });
        toast.success("Reporte actualizado.");
      } else {
        await createMutation.mutateAsync({ instalacion_id: facilityId, fecha, hombres, mujeres });
        toast.success("Reporte registrado.");
      }
      setDialogOpen(false);
    } catch (error) {
      const message = asMessage(error);
      toast.error(message.includes("unique") || message.includes("duplicate")
        ? "Ya existe un reporte para esa fecha e instalación."
        : message);
    }
  };

  const handleDelete = async (report: DailyAdmission) => {
    if (!window.confirm(`¿Eliminar el reporte del ${formatLongDate(report.fecha)}? Se guardará una auditoría.`)) return;
    try {
      await deleteMutation.mutateAsync(report.id);
      toast.success("Reporte eliminado.");
    } catch (error) {
      toast.error(asMessage(error));
    }
  };

  if (facilitiesQuery.isLoading) return <PageState title="Cargando instalaciones…" />;
  if (facilitiesQuery.isError) return <PageState title="No se pudieron cargar las instalaciones." detail={asMessage(facilitiesQuery.error)} onRetry={() => void facilitiesQuery.refetch()} />;
  if (facilities.length === 0) {
    return <PageState title="No hay instalaciones disponibles" detail="No encontramos instalaciones activas dentro de las plazas asignadas a tu usuario." />;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Control de ingresos</p>
          <h1 className="mt-1 text-3xl font-semibold capitalize">Ingresos diarios</h1>
          <p className="mt-2 text-muted-foreground">Registra y consulta los ingresos por instalación deportiva. El registro está disponible hasta el día anterior a la consulta.</p>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="admissions-region">Región</Label>
          <Select
            value={region}
            onValueChange={(value) => {
              setSelectedRegion(value);
              setSelectedFacilityId("");
            }}
          >
            <SelectTrigger id="admissions-region" className="w-full"><SelectValue placeholder="Selecciona una región" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_REGIONS}>Todas las regiones</SelectItem>
              {regions.map((regionOption) => <SelectItem key={regionOption} value={regionOption}>{regionOption === NO_REGION ? "Sin región" : regionOption}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="admissions-facility">Instalación deportiva</Label>
          <Select value={facilityId} onValueChange={setSelectedFacilityId}>
            <SelectTrigger id="admissions-facility" className="w-full"><SelectValue placeholder="Selecciona una instalación" /></SelectTrigger>
            <SelectContent>
              {facilitiesForSelection.map((facility) => <SelectItem key={facility.id} value={facility.id}>{facility.nombre_instalacion}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="admissions-year">Año</Label>
          <Select value={String(year)} onValueChange={(value) => setYear(Number(value))}>
            <SelectTrigger id="admissions-year" className="w-full"><SelectValue placeholder="Selecciona un año" /></SelectTrigger>
            <SelectContent>{years.map((yearOption) => <SelectItem key={yearOption} value={String(yearOption)}>{yearOption}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="admissions-month">Mes</Label>
          <Select value={monthNumber} onValueChange={setMonthNumber}>
            <SelectTrigger id="admissions-month" className="w-full"><SelectValue placeholder="Selecciona un mes" /></SelectTrigger>
            <SelectContent>{MONTHS.map((monthName, index) => <SelectItem key={monthName} value={String(index + 1).padStart(2, "0")}>{monthName}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <MetricCard icon={CalendarDays} label={`Días reportados · ${formatMonth(month)}`} value={reportedCount} detail={`de ${lastElapsedDay} días habilitados`} />
        <MetricCard icon={CircleAlert} label="Días pendientes" value={pendingCount} detail="sin reporte hasta ayer" />
        <MetricCard icon={Users} label="Personas registradas" value={totalEntries.toLocaleString("es-GT")} detail="hombres y mujeres en el mes" />
      </section>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5" />Ingresos diarios de {formatMonth(month)}</CardTitle></CardHeader>
        <CardContent>
          <div className="mb-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm bg-blue-500" />Hombres</span>
            <span><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm bg-pink-500" />Mujeres</span>
            <span>Los valores dentro de cada columna son hombres y mujeres; el número superior es el total. Un día sin columna no tiene reporte.</span>
          </div>
          <div className="h-72"><Bar data={chartData} options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  footer: (items) => {
                    const item = items[0];
                    if (!item) return "";
                    const male = item.chart.data.datasets[0]?.data[item.dataIndex];
                    const female = item.chart.data.datasets[1]?.data[item.dataIndex];
                    if (male == null || female == null) return "Sin reporte";
                    return `Total del día: ${Number(male) + Number(female)}`;
                  },
                },
              },
              datalabels: {
                labels: {
                  quantity: {
                    color: "#fff",
                    font: { size: 10, weight: "bold" },
                    formatter: (value: unknown) => value == null || Number(value) === 0
                      ? null
                      : Number(value).toLocaleString("es-GT"),
                  },
                  total: {
                    color: "#0f172a",
                    anchor: "end",
                    align: "end",
                    offset: 3,
                    font: { size: 10, weight: "bold" },
                    formatter: (value: unknown, context) => {
                      if (context.datasetIndex !== 1 || value == null) return null;
                      const male = context.chart.data.datasets[0]?.data[context.dataIndex];
                      if (male == null) return null;
                      return (Number(male) + Number(value)).toLocaleString("es-GT");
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Detalle diario</CardTitle></CardHeader>
        <CardContent>
          {reportsQuery.isLoading ? <p className="py-8 text-center text-muted-foreground">Cargando reportes…</p> : reportsQuery.isError ? (
            <div className="py-8 text-center"><p className="text-destructive">No se pudieron cargar los reportes.</p><p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">{asMessage(reportsQuery.error)}</p><Button className="mt-3" variant="outline" onClick={() => void reportsQuery.refetch()}>Reintentar</Button></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-sm">
                <thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-3 font-medium">Fecha</th><th className="px-3 py-3 font-medium">Estado</th><th className="px-3 py-3 text-right font-medium">Hombres</th><th className="px-3 py-3 text-right font-medium">Mujeres</th><th className="px-3 py-3 font-medium">Registrado por</th><th className="px-3 py-3 font-medium">Último editor</th><th className="px-3 py-3 text-right font-medium">Acciones</th></tr></thead>
                <tbody>
                  {Array.from({ length: dayCount }, (_, index) => {
                    const date = `${month}-${String(index + 1).padStart(2, "0")}`;
                    const report = reports.find((item) => item.fecha === date);
                    const isReportable = date <= latestReportableDate;
                    return (
                      <tr key={date} className="border-b last:border-0">
                        <td className="px-3 py-3">{formatLongDate(date)}</td>
                        <td className="px-3 py-3">{report ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700"><Check className="h-3 w-3" />Reportado</span> : <span className={`rounded-full px-2 py-1 text-xs font-medium ${isReportable ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-500"}`}>{isReportable ? "Pendiente" : date === today ? "No habilitado hoy" : "Fecha futura"}</span>}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{report ? report.hombres.toLocaleString("es-GT") : "—"}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{report ? report.mujeres.toLocaleString("es-GT") : "—"}</td>
                        <td className="px-3 py-3">{report?.registrado_nombre ?? "—"}</td>
                        <td className="px-3 py-3">{report?.actualizado_nombre ?? "—"}</td>
                        <td className="px-3 py-3 text-right">
                          {report && <div className="inline-flex gap-1">{canUpdate && isReportable && <Button variant="ghost" size="icon-sm" aria-label={`Editar reporte ${date}`} title="Editar cantidades" onClick={() => openEdit(report)}><Pencil /></Button>}{canDelete && <Button variant="ghost" size="icon-sm" aria-label={`Eliminar reporte ${date}`} onClick={() => void handleDelete(report)}><Trash2 className="text-destructive" /></Button>}</div>}
                          {!report && canCreate && isReportable && <Button variant="outline" size="sm" onClick={() => openCreate(date)}>Registrar</Button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <AdmissionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        report={editing}
        facilityName={facilities.find((facility) => facility.id === facilityId)?.nombre_instalacion ?? ""}
        defaultDate={newReportDate || (month === today.slice(0, 7) ? latestReportableDate : `${month}-01`)}
        latestReportableDate={latestReportableDate}
        isPending={createMutation.isPending || updateMutation.isPending}
        onSave={handleSave}
      />
    </div>
  );
};

const MetricCard = ({ icon: Icon, label, value, detail }: { icon: typeof CalendarDays; label: string; value: number | string; detail: string }) => (
  <Card><CardContent className="flex items-start justify-between gap-3 p-5"><div><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div><Icon className="h-5 w-5 text-primary" /></CardContent></Card>
);

const AdmissionDialog = ({
  open,
  onOpenChange,
  report,
  facilityName,
  defaultDate,
  latestReportableDate,
  isPending,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  report: DailyAdmission | null;
  facilityName: string;
  defaultDate: string;
  latestReportableDate: string;
  isPending: boolean;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
}) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{report ? "Editar cantidades" : "Nuevo reporte diario"}</DialogTitle>
        <DialogDescription>{facilityName}</DialogDescription>
      </DialogHeader>
      <form key={`${report?.id ?? defaultDate}-${report?.hombres ?? "new"}-${report?.mujeres ?? "new"}`} onSubmit={onSave} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="admission-date">Fecha</Label><Input id="admission-date" name="fecha" type="date" max={latestReportableDate} defaultValue={report?.fecha ?? defaultDate} disabled={Boolean(report)} required /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="admission-men">Hombres</Label><Input id="admission-men" name="hombres" type="number" min="0" max="2147483647" step="1" defaultValue={report?.hombres ?? 0} required /></div>
          <div className="space-y-2"><Label htmlFor="admission-women">Mujeres</Label><Input id="admission-women" name="mujeres" type="number" min="0" max="2147483647" step="1" defaultValue={report?.mujeres ?? 0} required /></div>
        </div>
        {report && <p className="text-xs text-muted-foreground">La fecha y la instalación no se pueden cambiar. Para corregirlas, elimina el reporte y crea uno nuevo.</p>}
        <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button><Button type="submit" disabled={isPending}>{isPending ? "Guardando…" : report ? "Guardar cambios" : "Registrar"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
);

const PageState = ({ title, detail, onRetry }: { title: string; detail?: string; onRetry?: () => void }) => (
  <Card><CardContent className="flex min-h-48 flex-col items-center justify-center gap-2 p-8 text-center"><h1 className="text-lg font-semibold">{title}</h1>{detail && <p className="max-w-xl text-sm text-muted-foreground">{detail}</p>}{onRetry && <Button variant="outline" onClick={onRetry}>Reintentar</Button>}</CardContent></Card>
);

export default DailyAdmissionsPage;

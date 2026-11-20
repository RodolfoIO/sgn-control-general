import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Eye,
  RefreshCw,
  Search,
  Table2,
} from "lucide-react";

import NoPermission from "@/components/NoPermission";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { formatCurrency } from "@/helpers/parseCurrency";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import type {
  BudgetActionDocument,
  BudgetActionDocumentType,
} from "@/interfaces/budgetActionDocument.interface";
import { useBudgetActionDocumentsQuery } from "@/queries/budget/useBudgetActionDocumentsQuery";
import { useAuthStore } from "@/store/auth.store";
import { BudgetActionDocumentDetailDialog } from "./components/BudgetActionDocumentDetailDialog";

const PAGE_SIZE = 25;
const ALL_ACTIONS = "__todas_las_acciones__";
const ALL_STATUSES = "__todos_los_estados__";
const ALL_GENERAL_STATUSES = "__todos_los_estados_generales__";
const ALL_DOCUMENT_TYPES = "__todos_los_tipos__";

const TYPE_LABELS: Record<BudgetActionDocumentType, string> = {
  requisicion: "Requisición",
  vale: "Vale",
  gasto: "Gasto",
  viatico: "Viático",
};

const normalizeSearchText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .trim();

const matchesSearch = (document: BudgetActionDocument, search: string) => {
  const term = normalizeSearchText(search);
  if (!term) return true;

  return normalizeSearchText(
    [
      TYPE_LABELS[document.type],
      document.documentNumber,
      document.action,
      document.justification,
      document.status,
      document.generalStatus,
      document.year,
    ].join(" "),
  ).includes(term);
};

const BudgetActionDocumentsPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.budgetActionDocuments,
    user,
  );
  const query = useBudgetActionDocumentsQuery(canView);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedAction, setSelectedAction] = useState(ALL_ACTIONS);
  const [selectedStatus, setSelectedStatus] = useState(ALL_STATUSES);
  const [selectedGeneralStatus, setSelectedGeneralStatus] = useState(
    ALL_GENERAL_STATUSES,
  );
  const [selectedType, setSelectedType] = useState(ALL_DOCUMENT_TYPES);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selectedDocument, setSelectedDocument] =
    useState<BudgetActionDocument | null>(null);

  const years = useMemo(
    () =>
      [...new Set(query.data.map((document) => document.year))]
        .filter((year) => year > 0)
        .sort((left, right) => right - left),
    [query.data],
  );

  const selectedYearValue =
    selectedYear !== null && years.includes(selectedYear)
      ? selectedYear
      : years[0];

  const yearDocuments = useMemo(
    () =>
      selectedYearValue === undefined
        ? []
        : query.data.filter((document) => document.year === selectedYearValue),
    [query.data, selectedYearValue],
  );

  const actionOptions = useMemo(() => {
    const actions = new Map<string, string>();
    yearDocuments.forEach((document) => {
      if (!actions.has(document.actionKey)) {
        actions.set(document.actionKey, document.action);
      }
    });

    return [...actions.entries()].sort((left, right) =>
      left[1].localeCompare(right[1], "es"),
    );
  }, [yearDocuments]);

  const selectedActionValue =
    selectedAction === ALL_ACTIONS ||
    actionOptions.some(([actionKey]) => actionKey === selectedAction)
      ? selectedAction
      : ALL_ACTIONS;

  const actionDocuments = useMemo(
    () =>
      selectedActionValue === ALL_ACTIONS
        ? yearDocuments
        : yearDocuments.filter(
            (document) => document.actionKey === selectedActionValue,
          ),
    [selectedActionValue, yearDocuments],
  );

  const statusOptions = useMemo(
    () =>
      [...new Set(actionDocuments.map((document) => document.status))].sort(
        (left, right) => left.localeCompare(right, "es"),
      ),
    [actionDocuments],
  );

  const selectedStatusValue =
    selectedStatus === ALL_STATUSES || statusOptions.includes(selectedStatus)
      ? selectedStatus
      : ALL_STATUSES;

  const generalStatusOptions = useMemo(
    () =>
      [
        ...new Set(
          actionDocuments
            .map((document) => document.generalStatus)
            .filter((status): status is string => Boolean(status)),
        ),
      ].sort((left, right) => left.localeCompare(right, "es")),
    [actionDocuments],
  );

  const selectedGeneralStatusValue =
    selectedGeneralStatus === ALL_GENERAL_STATUSES ||
    generalStatusOptions.includes(selectedGeneralStatus)
      ? selectedGeneralStatus
      : ALL_GENERAL_STATUSES;

  const documentsBeforeTypeFilter = useMemo(
    () =>
      actionDocuments.filter(
        (document) =>
          (selectedStatusValue === ALL_STATUSES ||
            document.status === selectedStatusValue) &&
          (selectedGeneralStatusValue === ALL_GENERAL_STATUSES ||
            document.generalStatus === selectedGeneralStatusValue) &&
          matchesSearch(document, search),
      ),
    [
      actionDocuments,
      search,
      selectedGeneralStatusValue,
      selectedStatusValue,
    ],
  );

  const typeCounts = useMemo(
    () =>
      documentsBeforeTypeFilter.reduce<Record<BudgetActionDocumentType, number>>(
        (counts, document) => ({
          ...counts,
          [document.type]: counts[document.type] + 1,
        }),
        { requisicion: 0, vale: 0, gasto: 0, viatico: 0 },
      ),
    [documentsBeforeTypeFilter],
  );

  const filteredDocuments = useMemo(
    () =>
      selectedType === ALL_DOCUMENT_TYPES
        ? documentsBeforeTypeFilter
        : documentsBeforeTypeFilter.filter(
            (document) => document.type === selectedType,
          ),
    [documentsBeforeTypeFilter, selectedType],
  );

  const totals = useMemo(
    () =>
      filteredDocuments.reduce(
        (result, document) => ({
          estimated: result.estimated + document.estimatedAmount,
          real: result.real + (document.realAmount ?? 0),
          withRealAmount:
            result.withRealAmount + (document.realAmount !== null ? 1 : 0),
        }),
        { estimated: 0, real: 0, withRealAmount: 0 },
      ),
    [filteredDocuments],
  );

  const pageCount = Math.max(1, Math.ceil(filteredDocuments.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleDocuments = filteredDocuments.slice(
    currentPage * PAGE_SIZE,
    (currentPage + 1) * PAGE_SIZE,
  );

  const handleYearChange = (value: string) => {
    setSelectedYear(Number(value));
    setSelectedAction(ALL_ACTIONS);
    setSelectedStatus(ALL_STATUSES);
    setSelectedGeneralStatus(ALL_GENERAL_STATUSES);
    setPage(0);
  };

  const handleActionChange = (value: string) => {
    setSelectedAction(value);
    setSelectedStatus(ALL_STATUSES);
    setSelectedGeneralStatus(ALL_GENERAL_STATUSES);
    setPage(0);
  };

  const handleStatusChange = (value: string) => {
    setSelectedStatus(value);
    setPage(0);
  };

  const handleGeneralStatusChange = (value: string) => {
    setSelectedGeneralStatus(value);
    setPage(0);
  };

  const handleTypeChange = (value: string) => {
    setSelectedType(value);
    setSelectedGeneralStatus(ALL_GENERAL_STATUSES);
    setPage(0);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(0);
  };

  if (!canView) {
    return <NoPermission />;
  }

  if (query.isLoading) {
    return <BudgetActionDocumentsLoading />;
  }

  const allSourcesFailed =
    query.sourceErrors.length === 4 && query.data.length === 0;

  return (
    <main className="container mx-auto space-y-6 px-4 py-8">
      <header>
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Table2 className="size-4" />
          Presupuesto
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Documentos por acción presupuestaria
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Consulte requisiciones, vales, gastos y viáticos agrupados por la
          acción presupuestaria a la que pertenecen.
        </p>
      </header>

      {query.sourceErrors.length > 0 && (
        <Card className="border-amber-300 bg-amber-50 py-0 text-amber-950">
          <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex gap-3">
              <CircleAlert className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-medium">
                  {allSourcesFailed
                    ? "No fue posible cargar la consulta."
                    : "La consulta está incompleta."}
                </p>
                <p className="mt-1 text-sm">
                  No se pudo cargar:{" "}
                  {query.sourceErrors
                    .map((source) => source.label)
                    .join(", ")}
                  . Los conjuntos disponibles se muestran en la tabla.
                </p>
                {allSourcesFailed && (
                  <p className="mt-1 text-xs opacity-80">
                    {query.sourceErrors[0]?.message}
                  </p>
                )}
              </div>
            </div>
            <Button
              className="w-fit border-amber-300 bg-white text-amber-950 hover:bg-amber-100"
              disabled={query.isFetching}
              onClick={() => void query.refetchAll()}
              size="sm"
              variant="outline"
            >
              <RefreshCw className={query.isFetching ? "animate-spin" : ""} />
              {query.isFetching ? "Reintentando..." : "Reintentar"}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className="gap-4 py-5">
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(240px,1fr)_180px_minmax(260px,1fr)_190px_190px]">
          <div className="space-y-2">
            <label
              className="text-sm font-medium"
              htmlFor="budget-action-search"
            >
              Buscar
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                id="budget-action-search"
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="Documento, justificación o estado..."
                value={search}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label
              className="text-sm font-medium"
              htmlFor="budget-action-year"
            >
              Año
            </label>
            <Select
              disabled={years.length === 0}
              onValueChange={handleYearChange}
              value={
                selectedYearValue === undefined
                  ? undefined
                  : String(selectedYearValue)
              }
            >
              <SelectTrigger className="w-full" id="budget-action-year">
                <SelectValue placeholder="Sin años disponibles" />
              </SelectTrigger>
              <SelectContent>
                {years.map((year) => (
                  <SelectItem key={year} value={String(year)}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label
              className="text-sm font-medium"
              htmlFor="budget-action-filter"
            >
              Acción presupuestaria
            </label>
            <Select
              disabled={actionOptions.length === 0}
              onValueChange={handleActionChange}
              value={selectedActionValue}
            >
              <SelectTrigger className="w-full" id="budget-action-filter">
                <SelectValue placeholder="Todas las acciones" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_ACTIONS}>Todas las acciones</SelectItem>
                {actionOptions.map(([actionKey, actionLabel]) => (
                  <SelectItem key={actionKey} value={actionKey}>
                    <span className="line-clamp-1">{actionLabel}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label
              className="text-sm font-medium"
              htmlFor="budget-action-status"
            >
              Estado
            </label>
            <Select
              disabled={statusOptions.length === 0}
              onValueChange={handleStatusChange}
              value={selectedStatusValue}
            >
              <SelectTrigger className="w-full" id="budget-action-status">
                <SelectValue placeholder="Todos los estados" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_STATUSES}>Todos los estados</SelectItem>
                {statusOptions.map((status) => (
                  <SelectItem key={status} value={status}>
                    <span className="line-clamp-1">{status}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label
              className="text-sm font-medium"
              htmlFor="budget-action-general-status"
            >
              Estado general
            </label>
            <Select
              disabled={
                !query.hasGeneralStatuses ||
                generalStatusOptions.length === 0
              }
              onValueChange={handleGeneralStatusChange}
              value={selectedGeneralStatusValue}
            >
              <SelectTrigger
                className="w-full"
                id="budget-action-general-status"
              >
                <SelectValue
                  placeholder={
                    query.isCatalogLoading
                      ? "Cargando estados..."
                      : "Sin estados disponibles"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_GENERAL_STATUSES}>
                  Todos los estados generales
                </SelectItem>
                {generalStatusOptions.map((status) => (
                  <SelectItem key={status} value={status}>
                    <span className="line-clamp-1">{status}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {query.catalogError && (
              <p className="text-xs text-amber-700">
                Los estados generales no están disponibles.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <Tabs onValueChange={handleTypeChange} value={selectedType}>
        <TabsList
          aria-label="Filtrar por tipo de documento"
          className="h-auto w-full flex-wrap justify-start"
        >
          <TabsTrigger className="gap-2" value={ALL_DOCUMENT_TYPES}>
            Todos
            <TabCount value={documentsBeforeTypeFilter.length} />
          </TabsTrigger>
          <TabsTrigger className="gap-2" value="requisicion">
            Requisiciones
            <TabCount value={typeCounts.requisicion} />
          </TabsTrigger>
          <TabsTrigger className="gap-2" value="vale">
            Vales
            <TabCount value={typeCounts.vale} />
          </TabsTrigger>
          <TabsTrigger className="gap-2" value="gasto">
            Gastos
            <TabCount value={typeCounts.gasto} />
          </TabsTrigger>
          <TabsTrigger className="gap-2" value="viatico">
            Viáticos
            <TabCount value={typeCounts.viatico} />
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryMetric
          label="Documentos"
          value={filteredDocuments.length.toLocaleString("es-GT")}
        />
        <SummaryMetric
          label="Monto estimado"
          value={formatCurrency(totals.estimated)}
        />
        <SummaryMetric
          description={
            totals.withRealAmount === 0
              ? "Ningún documento tiene monto real registrado"
              : `${totals.withRealAmount.toLocaleString("es-GT")} documentos con monto real`
          }
          label="Monto real"
          value={formatCurrency(totals.real)}
        />
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b px-4 py-4 sm:px-6">
          <CardTitle>Documentos encontrados</CardTitle>
          <p className="text-sm text-muted-foreground">
            Los documentos anulados o rechazados también se incluyen.
          </p>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1380px] text-sm">
            <thead className="bg-muted/60 text-left">
              <tr>
                <TableHeading className="w-32">Tipo</TableHeading>
                <TableHeading className="w-44">
                  Número de documento
                </TableHeading>
                <TableHeading className="w-80">
                  Acción presupuestaria
                </TableHeading>
                <TableHeading className="w-96">Justificación</TableHeading>
                <TableHeading className="w-40 text-right">
                  Monto estimado
                </TableHeading>
                <TableHeading className="w-40 text-right">
                  Monto real
                </TableHeading>
                <TableHeading className="w-48">Estado</TableHeading>
                <TableHeading className="w-48">Estado general</TableHeading>
                <TableHeading className="w-28 text-right">Acciones</TableHeading>
              </tr>
            </thead>
            <tbody>
              {visibleDocuments.length === 0 ? (
                <tr>
                  <td
                    className="px-6 py-14 text-center text-muted-foreground"
                    colSpan={9}
                  >
                    {query.sourceErrors.length > 0
                      ? "No hay datos disponibles con los conjuntos que pudieron cargarse."
                      : "No hay documentos que coincidan con los filtros seleccionados."}
                  </td>
                </tr>
              ) : (
                visibleDocuments.map((document) => (
                  <tr className="border-t align-top" key={document.id}>
                    <td className="px-4 py-3">
                      <Badge
                        className="cursor-default"
                        variant={
                          document.type === "gasto" ? "default" : "secondary"
                        }
                      >
                        {TYPE_LABELS[document.type]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-medium tabular-nums">
                      {document.documentNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p
                        className="line-clamp-2 max-w-80"
                        title={document.action}
                      >
                        {document.action}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {document.justification ? (
                        <p
                          className="line-clamp-3 max-w-96"
                          title={document.justification}
                        >
                          {document.justification}
                        </p>
                      ) : (
                        <span className="text-muted-foreground">
                          Sin justificación
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                      {formatCurrency(document.estimatedAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                      {document.realAmount === null
                        ? "Sin registrar"
                        : formatCurrency(document.realAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        className="max-w-48 cursor-default whitespace-normal text-left"
                        variant="outline"
                      >
                        {document.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm">
                        {document.generalStatus ??
                          (document.type === "gasto"
                            ? "No aplica"
                            : query.hasGeneralStatuses
                              ? "Sin asignar"
                              : "No disponible")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        aria-label={`Ver detalle de ${TYPE_LABELS[document.type]} ${document.documentNumber}`}
                        onClick={() => setSelectedDocument(document)}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        <Eye />
                        Ver detalle
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-sm text-muted-foreground">
            {filteredDocuments.length === 0
              ? "0 documentos"
              : `Mostrando ${
                  currentPage * PAGE_SIZE + 1
                }–${Math.min(
                  (currentPage + 1) * PAGE_SIZE,
                  filteredDocuments.length,
                )} de ${filteredDocuments.length.toLocaleString(
                  "es-GT",
                )} documentos`}
          </p>
          <div className="flex items-center gap-2">
            <Button
              disabled={currentPage === 0}
              onClick={() => setPage(Math.max(0, currentPage - 1))}
              size="sm"
              type="button"
              variant="outline"
            >
              <ChevronLeft />
              Anterior
            </Button>
            <span className="min-w-28 text-center text-sm tabular-nums">
              Página {currentPage + 1} de {pageCount}
            </span>
            <Button
              disabled={currentPage + 1 >= pageCount}
              onClick={() => setPage(Math.min(pageCount - 1, currentPage + 1))}
              size="sm"
              type="button"
              variant="outline"
            >
              Siguiente
              <ChevronRight />
            </Button>
          </div>
        </div>
      </Card>

      <BudgetActionDocumentDetailDialog
        document={selectedDocument}
        generalStatusAvailable={query.hasGeneralStatuses}
        onOpenChange={(open) => {
          if (!open) setSelectedDocument(null);
        }}
        open={Boolean(selectedDocument)}
      />
    </main>
  );
};

const TableHeading = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <th
    className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground ${className}`}
    scope="col"
  >
    {children}
  </th>
);

const SummaryMetric = ({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description?: string;
}) => (
  <Card className="gap-1 py-4">
    <CardContent>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      {description && (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      )}
    </CardContent>
  </Card>
);

const TabCount = ({ value }: { value: number }) => (
  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
    {value.toLocaleString("es-GT")}
  </span>
);

const BudgetActionDocumentsLoading = () => (
  <main className="container mx-auto space-y-6 px-4 py-8">
    <div className="space-y-2">
      <Skeleton className="h-5 w-28" />
      <Skeleton className="h-8 w-96 max-w-full" />
      <Skeleton className="h-4 w-[42rem] max-w-full" />
    </div>
    <Skeleton className="h-28 w-full rounded-xl" />
    <div className="grid gap-3 sm:grid-cols-3">
      <Skeleton className="h-24 rounded-xl" />
      <Skeleton className="h-24 rounded-xl" />
      <Skeleton className="h-24 rounded-xl" />
    </div>
    <Skeleton className="h-96 w-full rounded-xl" />
  </main>
);

export default BudgetActionDocumentsPage;

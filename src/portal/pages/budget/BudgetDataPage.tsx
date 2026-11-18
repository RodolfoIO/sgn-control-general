import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import {
  ArrowLeft,
  ArrowLeftRight,
  CircleAlert,
  ClipboardList,
  Pencil,
  Plane,
  Plus,
  ReceiptText,
  Search,
  ShieldCheck,
  Tags,
  Trash2,
  WalletCards,
} from "lucide-react";
import { toast } from "sonner";

import NoPermission from "@/components/NoPermission";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import {
  budgetRecordToForm,
  budgetTypeLabels,
  emptyBudgetForm,
  validateBudgetForm,
  type BudgetFormErrors,
  type BudgetFormState,
} from "@/features/budget/schemas";
import { formatCurrency } from "@/helpers/parseCurrency";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import type {
  BudgetInfoResponse,
  BudgetRecord,
  BudgetRecordType,
  SaveBudgetRecordVariables,
} from "@/interfaces/budgetInfo.response";
import {
  useBudgetManagementQuery,
  useDeleteBudgetRecordMutation,
  useSaveBudgetRecordMutation,
} from "@/queries/budget/useBudgetManagementQuery";
import { useAuthStore } from "@/store/auth.store";

type BudgetDataTab =
  | "presupuesto"
  | "traslados"
  | "compromisos"
  | "estado_requisicion"
  | "categoria_gasto"
  | "estado_vale"
  | "estado_viatico";

interface EditorState {
  tipo: BudgetRecordType;
  id: string | null;
  values: BudgetFormState;
}

interface DeleteState {
  tipo: BudgetRecordType;
  id: string;
  label: string;
}

const dateFormatter = new Intl.DateTimeFormat("es-GT", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const formatDate = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
};

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .trim();

const matchesSearch = (record: BudgetRecord, term: string) => {
  const normalizedTerm = normalize(term);
  return !normalizedTerm || normalize(JSON.stringify(record)).includes(normalizedTerm);
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "No fue posible completar la operación.";
};

const recordLabel = (tipo: BudgetRecordType, record: BudgetRecord) => {
  if (tipo === "presupuesto_asignado" && "documento" in record) {
    return record.documento;
  }
  if (tipo === "traslado_fondo" && "traslado" in record) {
    return record.traslado;
  }
  if (tipo === "compromiso" && "compromiso" in record) {
    return record.compromiso;
  }
  if (tipo === "estado_requisicion" && "estado_pedido" in record) {
    return record.estado_pedido;
  }
  if (tipo === "categoria_gasto" && "numero_gasto" in record) {
    return record.numero_gasto;
  }
  if (tipo === "estado_vale" && "estado_vale" in record) {
    return record.estado_vale;
  }
  if (tipo === "estado_viatico" && "estado_viatico" in record) {
    return record.estado_viatico;
  }
  return budgetTypeLabels[tipo];
};

const BudgetDataPage = () => {
  const user = useAuthStore((state) => state.user);
  const { canView, canEdit, canDelete } = useGetPermissionsByPage(
    PAGE_PERMISSIONS.budgetAccount,
    user,
  );
  const budgetQuery = useBudgetManagementQuery();
  const saveMutation = useSaveBudgetRecordMutation();
  const deleteMutation = useDeleteBudgetRecordMutation();
  const [activeTab, setActiveTab] = useState<BudgetDataTab>("presupuesto");
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("todos");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [toDelete, setToDelete] = useState<DeleteState | null>(null);

  const data = budgetQuery.data;
  const years = useMemo(() => {
    if (!data) return [];
    return [
      ...new Set([
        ...data.presupuestoAsignado.map((item) => item.anio),
        ...data.trasladoFondos.map((item) => item.anio),
        ...data.compromisosPresupuestarios.map((item) => item.anio),
      ]),
    ].sort((a, b) => b - a);
  }, [data]);

  const tabTypes: Record<BudgetDataTab, BudgetRecordType> = {
    presupuesto: "presupuesto_asignado",
    traslados: "traslado_fondo",
    compromisos: "compromiso",
    estado_requisicion: "estado_requisicion",
    categoria_gasto: "categoria_gasto",
    estado_vale: "estado_vale",
    estado_viatico: "estado_viatico",
  };
  const activeCreateType = tabTypes[activeTab];
  const yearFilterEnabled = [
    "presupuesto",
    "traslados",
    "compromisos",
  ].includes(activeTab);

  const filterByYear = <T extends { anio: number }>(items: T[]) =>
    yearFilter === "todos"
      ? items
      : items.filter((item) => item.anio === Number(yearFilter));

  const openCreate = () => {
    setEditor({
      tipo: activeCreateType,
      id: null,
      values: emptyBudgetForm(activeCreateType),
    });
  };

  const openEdit = (tipo: BudgetRecordType, record: BudgetRecord) => {
    setEditor({
      tipo,
      id: record.id,
      values: budgetRecordToForm(tipo, record),
    });
  };

  const requestDelete = (tipo: BudgetRecordType, record: BudgetRecord) => {
    setToDelete({ tipo, id: record.id, label: recordLabel(tipo, record) });
  };

  const handleSave = async (variables: SaveBudgetRecordVariables) => {
    try {
      await saveMutation.mutateAsync(variables);
      setEditor(null);
      toast.success(
        variables.id
          ? "El registro se actualizó correctamente."
          : "El registro se creó correctamente.",
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
      throw error;
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteMutation.mutateAsync({
        tipo: toDelete.tipo,
        id: toDelete.id,
      });
      setToDelete(null);
      toast.success("El registro se eliminó y quedó guardado en la auditoría.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  if (!canView) {
    return <NoPermission />;
  }

  if (budgetQuery.isError) {
    return (
      <main className="container mx-auto px-4 py-10">
        <Card className="border-destructive/40">
          <CardContent className="flex items-center gap-3 text-destructive">
            <CircleAlert className="size-5 shrink-0" />
            <div>
              <p className="font-medium">No fue posible cargar el presupuesto.</p>
              <p className="text-sm">{getErrorMessage(budgetQuery.error)}</p>
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="container mx-auto space-y-6 px-4 py-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <Button asChild className="mb-3 -ml-3" variant="ghost">
            <Link to="/home/presupuesto">
              <ArrowLeft />
              Volver al estado de cuenta
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">
            Datos presupuestarios
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Administre el presupuesto, los movimientos y las listas que
            clasifican requisiciones, gastos, vales y viáticos.
          </p>
        </div>
        {canEdit && (
          <Button onClick={openCreate}>
            <Plus />
            Nuevo {budgetTypeLabels[activeCreateType].toLocaleLowerCase("es")}
          </Button>
        )}
      </div>

      <Card className="gap-4 py-5">
        <CardContent className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_220px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Buscar registros presupuestarios"
              className="pl-9"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar documento, estado, categoría o descripción..."
              value={search}
            />
          </div>
          <select
            aria-label="Filtrar por año"
            className="h-9 rounded-md border bg-transparent px-3 text-sm disabled:opacity-50"
            disabled={!yearFilterEnabled}
            onChange={(event) => setYearFilter(event.target.value)}
            value={yearFilter}
          >
            <option value="todos">Todos los años</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {budgetQuery.isLoading || !data ? (
        <LoadingTables />
      ) : (
        <Tabs
          onValueChange={(value) => setActiveTab(value as BudgetDataTab)}
          value={activeTab}
        >
          <TabsList className="h-auto w-full flex-wrap justify-start">
            <TabsTrigger value="presupuesto">
              <WalletCards />
              Presupuesto
            </TabsTrigger>
            <TabsTrigger value="traslados">
              <ArrowLeftRight />
              Traslados
            </TabsTrigger>
            <TabsTrigger value="compromisos">
              <ShieldCheck />
              Compromisos
            </TabsTrigger>
            <TabsTrigger value="estado_requisicion">
              <ClipboardList />
              Requisiciones
            </TabsTrigger>
            <TabsTrigger value="categoria_gasto">
              <Tags />
              Categorías de gasto
            </TabsTrigger>
            <TabsTrigger value="estado_vale">
              <ReceiptText />
              Vales
            </TabsTrigger>
            <TabsTrigger value="estado_viatico">
              <Plane />
              Viáticos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="presupuesto">
            <BudgetAssignedTable
              canDelete={canDelete}
              canEdit={canEdit}
              items={filterByYear(data.presupuestoAsignado).filter((item) =>
                matchesSearch(item, search),
              )}
              onDelete={(record) => requestDelete("presupuesto_asignado", record)}
              onEdit={(record) => openEdit("presupuesto_asignado", record)}
            />
          </TabsContent>

          <TabsContent value="traslados">
            <TransfersTable
              canDelete={canDelete}
              canEdit={canEdit}
              items={filterByYear(data.trasladoFondos).filter((item) =>
                matchesSearch(item, search),
              )}
              onDelete={(record) => requestDelete("traslado_fondo", record)}
              onEdit={(record) => openEdit("traslado_fondo", record)}
            />
          </TabsContent>

          <TabsContent value="compromisos">
            <CommitmentsTable
              canDelete={canDelete}
              canEdit={canEdit}
              items={filterByYear(data.compromisosPresupuestarios).filter(
                (item) => matchesSearch(item, search),
              )}
              onDelete={(record) => requestDelete("compromiso", record)}
              onEdit={(record) => openEdit("compromiso", record)}
            />
          </TabsContent>

          <TabsContent value="estado_requisicion">
            <SimpleCatalogTable
              canDelete={canDelete}
              canEdit={canEdit}
              codeLabel="Estado del pedido"
              description="Administre los estados operativos que se convierten en el estado general de las requisiciones."
              items={data.estadoRequisiciones.filter((item) =>
                matchesSearch(item, search),
              )}
              onDelete={(record) =>
                requestDelete("estado_requisicion", record)
              }
              onEdit={(record) => openEdit("estado_requisicion", record)}
              renderCode={(item) => item.estado_pedido}
              renderExtra={(item) => (
                <Badge variant={item.codificado ? "default" : "outline"}>
                  {item.codificado ? "Codificado" : "No codificado"}
                </Badge>
              )}
              renderValue={(item) => item.estado_general}
              title="Lista administrable de requisiciones"
              valueLabel="Estado general"
            />
          </TabsContent>
          <TabsContent value="categoria_gasto">
            <SimpleCatalogTable
              canDelete={canDelete}
              canEdit={canEdit}
              codeLabel="Número de gasto"
              description="Administre la categoría asignada a cada documento de gasto."
              items={data.categoriaGastos.filter((item) =>
                matchesSearch(item, search),
              )}
              onDelete={(record) => requestDelete("categoria_gasto", record)}
              onEdit={(record) => openEdit("categoria_gasto", record)}
              renderCode={(item) => item.numero_gasto}
              renderExtra={() => null}
              renderValue={(item) => item.tipo_gasto}
              title="Lista administrable de categorías de gasto"
              valueLabel="Categoría"
            />
          </TabsContent>
          <TabsContent value="estado_vale">
            <SimpleCatalogTable
              canDelete={canDelete}
              canEdit={canEdit}
              codeLabel="Estado del vale"
              description="Administre la lista utilizada para agrupar los vales en los indicadores."
              items={data.estadoVales.filter((item) =>
                matchesSearch(item, search),
              )}
              onDelete={(record) => requestDelete("estado_vale", record)}
              onEdit={(record) => openEdit("estado_vale", record)}
              renderCode={(item) => item.estado_vale}
              renderExtra={() => null}
              renderValue={(item) => item.estado_general}
              title="Lista administrable de vales"
              valueLabel="Estado general"
            />
          </TabsContent>
          <TabsContent value="estado_viatico">
            <SimpleCatalogTable
              canDelete={canDelete}
              canEdit={canEdit}
              codeLabel="Estado del viático"
              description="Administre la lista utilizada para agrupar los viáticos en los indicadores."
              items={data.estadoViaticos.filter((item) =>
                matchesSearch(item, search),
              )}
              onDelete={(record) => requestDelete("estado_viatico", record)}
              onEdit={(record) => openEdit("estado_viatico", record)}
              renderCode={(item) => item.estado_viatico}
              renderExtra={() => null}
              renderValue={(item) => item.estado_general}
              title="Lista administrable de viáticos"
              valueLabel="Estado general"
            />
          </TabsContent>
        </Tabs>
      )}

      {editor && (
        <BudgetRecordDialog
          canEdit={canEdit}
          editor={editor}
          isSaving={saveMutation.isPending}
          key={`${editor.tipo}-${editor.id ?? "nuevo"}`}
          onCancel={() => setEditor(null)}
          onSubmit={handleSave}
        />
      )}

      <Dialog
        onOpenChange={(open) => !open && setToDelete(null)}
        open={Boolean(toDelete)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar registro</DialogTitle>
            <DialogDescription>
              Se eliminará “{toDelete?.label}”. El dashboard dejará de incluirlo,
              pero Supabase conservará una copia completa en la auditoría.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              disabled={deleteMutation.isPending}
              onClick={() => setToDelete(null)}
              variant="outline"
            >
              Cancelar
            </Button>
            <Button
              disabled={deleteMutation.isPending}
              onClick={handleDelete}
              variant="destructive"
            >
              <Trash2 />
              {deleteMutation.isPending ? "Eliminando..." : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
};

const BudgetAssignedTable = ({
  items,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: {
  items: BudgetInfoResponse["presupuestoAsignado"];
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (record: BudgetInfoResponse["presupuestoAsignado"][number]) => void;
  onDelete: (record: BudgetInfoResponse["presupuestoAsignado"][number]) => void;
}) => (
  <TableCard
    description="Documentos que conforman el techo presupuestario por año."
    title="Presupuesto asignado"
    total={items.length}
  >
    <table className="w-full min-w-190 text-sm">
      <thead>
        <TableHeader
          columns={["Documento", "Año", "Fecha", "Presupuesto"]}
          showActions={canEdit || canDelete}
        />
      </thead>
      <tbody>
        {items.length === 0 ? (
          <EmptyRow colSpan={5} />
        ) : (
          items.map((item) => (
            <tr className="border-t" key={item.id}>
              <td className="px-4 py-3 font-medium">{item.documento}</td>
              <td className="px-4 py-3">{item.anio}</td>
              <td className="px-4 py-3">{formatDate(item.fecha)}</td>
              <td className="px-4 py-3 text-right font-medium tabular-nums">
                {formatCurrency(item.presupuesto)}
              </td>
              <RowActions
                canDelete={canDelete}
                canEdit={canEdit}
                label={item.documento}
                onDelete={() => onDelete(item)}
                onEdit={() => onEdit(item)}
              />
            </tr>
          ))
        )}
      </tbody>
    </table>
  </TableCard>
);

const TransfersTable = ({
  items,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: {
  items: BudgetInfoResponse["trasladoFondos"];
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (record: BudgetInfoResponse["trasladoFondos"][number]) => void;
  onDelete: (record: BudgetInfoResponse["trasladoFondos"][number]) => void;
}) => (
  <TableCard
    description="Movimientos que modifican el techo disponible."
    title="Traslados de fondos"
    total={items.length}
  >
    <table className="w-full min-w-230 text-sm">
      <thead>
        <TableHeader
          columns={["Traslado", "Año", "Fecha", "Monto", "Descripción"]}
          showActions={canEdit || canDelete}
        />
      </thead>
      <tbody>
        {items.length === 0 ? (
          <EmptyRow colSpan={6} />
        ) : (
          items.map((item) => (
            <tr className="border-t" key={item.id}>
              <td className="px-4 py-3 font-medium">{item.traslado}</td>
              <td className="px-4 py-3">{item.anio}</td>
              <td className="px-4 py-3">{formatDate(item.fecha)}</td>
              <td className="px-4 py-3 text-right font-medium tabular-nums">
                {formatCurrency(item.monto)}
              </td>
              <td className="max-w-90 px-4 py-3 text-muted-foreground">
                {item.descripcion || "Sin descripción"}
              </td>
              <RowActions
                canDelete={canDelete}
                canEdit={canEdit}
                label={item.traslado}
                onDelete={() => onDelete(item)}
                onEdit={() => onEdit(item)}
              />
            </tr>
          ))
        )}
      </tbody>
    </table>
  </TableCard>
);

const CommitmentsTable = ({
  items,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: {
  items: BudgetInfoResponse["compromisosPresupuestarios"];
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (
    record: BudgetInfoResponse["compromisosPresupuestarios"][number],
  ) => void;
  onDelete: (
    record: BudgetInfoResponse["compromisosPresupuestarios"][number],
  ) => void;
}) => (
  <TableCard
    description="Montos reservados que se descuentan del saldo operativo."
    title="Compromisos presupuestarios"
    total={items.length}
  >
    <table className="w-full min-w-150 text-sm">
      <thead>
        <TableHeader
          columns={["Compromiso", "Año", "Monto"]}
          showActions={canEdit || canDelete}
        />
      </thead>
      <tbody>
        {items.length === 0 ? (
          <EmptyRow colSpan={4} />
        ) : (
          items.map((item) => (
            <tr className="border-t" key={item.id}>
              <td className="px-4 py-3 font-medium">{item.compromiso}</td>
              <td className="px-4 py-3">{item.anio}</td>
              <td className="px-4 py-3 text-right font-medium tabular-nums">
                {formatCurrency(item.monto)}
              </td>
              <RowActions
                canDelete={canDelete}
                canEdit={canEdit}
                label={item.compromiso}
                onDelete={() => onDelete(item)}
                onEdit={() => onEdit(item)}
              />
            </tr>
          ))
        )}
      </tbody>
    </table>
  </TableCard>
);

const SimpleCatalogTable = <T extends { id: string }>({
  title,
  description,
  codeLabel,
  valueLabel,
  items,
  canEdit,
  canDelete,
  renderCode,
  renderValue,
  renderExtra,
  onEdit,
  onDelete,
}: {
  title: string;
  description: string;
  codeLabel: string;
  valueLabel: string;
  items: T[];
  canEdit: boolean;
  canDelete: boolean;
  renderCode: (item: T) => string;
  renderValue: (item: T) => string;
  renderExtra: (item: T) => ReactNode;
  onEdit: (record: T) => void;
  onDelete: (record: T) => void;
}) => (
  <TableCard description={description} title={title} total={items.length}>
    <table className="w-full min-w-150 text-sm">
      <thead>
        <TableHeader
          columns={[codeLabel, valueLabel, "Clasificación"]}
          showActions={canEdit || canDelete}
        />
      </thead>
      <tbody>
        {items.length === 0 ? (
          <EmptyRow colSpan={4} />
        ) : (
          items.map((item) => (
            <tr className="border-t" key={item.id}>
              <td className="px-4 py-3 font-medium">{renderCode(item)}</td>
              <td className="px-4 py-3">{renderValue(item)}</td>
              <td className="px-4 py-3">{renderExtra(item)}</td>
              <RowActions
                canDelete={canDelete}
                canEdit={canEdit}
                label={renderCode(item)}
                onDelete={() => onDelete(item)}
                onEdit={() => onEdit(item)}
              />
            </tr>
          ))
        )}
      </tbody>
    </table>
  </TableCard>
);

const TableCard = ({
  title,
  description,
  total,
  children,
}: {
  title: string;
  description: string;
  total: number;
  children: ReactNode;
}) => (
  <Card className="mt-3 overflow-hidden py-0">
    <CardHeader className="border-b bg-muted/20 px-4 py-4 sm:px-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription className="mt-1">{description}</CardDescription>
        </div>
        <Badge variant="outline">{total} registros</Badge>
      </div>
    </CardHeader>
    <CardContent className="overflow-x-auto p-0">{children}</CardContent>
  </Card>
);

const TableHeader = ({
  columns,
  showActions,
}: {
  columns: string[];
  showActions: boolean;
}) => (
  <tr className="bg-muted/50 text-left">
    {columns.map((column, index) => (
      <th
        className={`px-4 py-3 font-medium ${index >= 3 ? "text-right" : ""}`}
        key={column}
      >
        {column}
      </th>
    ))}
    {showActions && <th className="px-4 py-3 text-right font-medium">Acciones</th>}
  </tr>
);

const EmptyRow = ({ colSpan }: { colSpan: number }) => (
  <tr className="border-t">
    <td className="px-4 py-12 text-center text-muted-foreground" colSpan={colSpan}>
      No hay registros que coincidan con los filtros.
    </td>
  </tr>
);

const RowActions = ({
  label,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: {
  label: string;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) => {
  if (!canEdit && !canDelete) return null;

  return (
    <td className="px-4 py-3 text-right">
      <div className="inline-flex gap-1">
        {canEdit && (
          <Button
            aria-label={`Editar ${label}`}
            onClick={onEdit}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Pencil />
          </Button>
        )}
        {canDelete && (
          <Button
            aria-label={`Eliminar ${label}`}
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={onDelete}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Trash2 />
          </Button>
        )}
      </div>
    </td>
  );
};

const LoadingTables = () => (
  <Card>
    <CardContent className="space-y-3">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </CardContent>
  </Card>
);

const BudgetRecordDialog = ({
  editor,
  canEdit,
  isSaving,
  onCancel,
  onSubmit,
}: {
  editor: EditorState;
  canEdit: boolean;
  isSaving: boolean;
  onCancel: () => void;
  onSubmit: (variables: SaveBudgetRecordVariables) => Promise<void>;
}) => {
  const [values, setValues] = useState<BudgetFormState>(editor.values);
  const [errors, setErrors] = useState<BudgetFormErrors>({});
  const [formError, setFormError] = useState("");

  const setValue = (key: string, value: string | boolean) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canEdit) return;

    const validation = validateBudgetForm(editor.tipo, values);
    if (!validation.success) {
      setErrors(validation.errors);
      setFormError("Revise los campos marcados antes de guardar.");
      return;
    }

    setFormError("");
    try {
      await onSubmit({
        tipo: editor.tipo,
        id: editor.id,
        datos: validation.datos,
      });
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  };

  return (
    <Dialog onOpenChange={(open) => !open && onCancel()} open>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editor.id ? "Editar" : "Crear"}{" "}
            {budgetTypeLabels[editor.tipo].toLocaleLowerCase("es")}
          </DialogTitle>
          <DialogDescription>
            Los cambios se reflejarán inmediatamente en el Estado de cuenta.
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <BudgetFormFields
            errors={errors}
            setValue={setValue}
            tipo={editor.tipo}
            values={values}
          />
          {formError && (
            <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {formError}
            </p>
          )}
          <DialogFooter>
            <Button
              disabled={isSaving}
              onClick={onCancel}
              type="button"
              variant="outline"
            >
              Cancelar
            </Button>
            <Button disabled={isSaving || !canEdit} type="submit">
              {isSaving ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const BudgetFormFields = ({
  tipo,
  values,
  errors,
  setValue,
}: {
  tipo: BudgetRecordType;
  values: BudgetFormState;
  errors: BudgetFormErrors;
  setValue: (key: string, value: string | boolean) => void;
}) => {
  if (tipo === "presupuesto_asignado") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          error={errors.documento}
          label="Documento"
          onChange={(value) => setValue("documento", value)}
          value={String(values.documento ?? "")}
        />
        <TextField
          error={errors.anio}
          label="Año"
          onChange={(value) => setValue("anio", value)}
          type="number"
          value={String(values.anio ?? "")}
        />
        <TextField
          error={errors.presupuesto}
          label="Presupuesto"
          onChange={(value) => setValue("presupuesto", value)}
          step="0.01"
          type="number"
          value={String(values.presupuesto ?? "")}
        />
        <TextField
          error={errors.fecha}
          label="Fecha"
          onChange={(value) => setValue("fecha", value)}
          type="date"
          value={String(values.fecha ?? "")}
        />
      </div>
    );
  }
  if (tipo === "traslado_fondo") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          error={errors.traslado}
          label="Traslado"
          onChange={(value) => setValue("traslado", value)}
          value={String(values.traslado ?? "")}
        />
        <TextField
          error={errors.fecha}
          label="Fecha"
          onChange={(value) => setValue("fecha", value)}
          type="date"
          value={String(values.fecha ?? "")}
        />
        <TextField
          error={errors.monto}
          label="Monto"
          onChange={(value) => setValue("monto", value)}
          step="0.01"
          type="number"
          value={String(values.monto ?? "")}
        />
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="budget-transfer-description">Descripción</Label>
          <Textarea
            aria-invalid={Boolean(errors.descripcion)}
            id="budget-transfer-description"
            onChange={(event) => setValue("descripcion", event.target.value)}
            value={String(values.descripcion ?? "")}
          />
          <FieldError message={errors.descripcion} />
        </div>
      </div>
    );
  }
  if (tipo === "compromiso") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          error={errors.compromiso}
          label="Compromiso"
          onChange={(value) => setValue("compromiso", value)}
          value={String(values.compromiso ?? "")}
        />
        <TextField
          error={errors.anio}
          label="Año"
          onChange={(value) => setValue("anio", value)}
          type="number"
          value={String(values.anio ?? "")}
        />
        <TextField
          error={errors.monto}
          label="Monto"
          onChange={(value) => setValue("monto", value)}
          step="0.01"
          type="number"
          value={String(values.monto ?? "")}
        />
      </div>
    );
  }
  if (tipo === "estado_requisicion") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          error={errors.estado_pedido}
          label="Estado de pedido"
          onChange={(value) => setValue("estado_pedido", value)}
          value={String(values.estado_pedido ?? "")}
        />
        <TextField
          error={errors.estado_general}
          label="Estado general"
          onChange={(value) => setValue("estado_general", value)}
          value={String(values.estado_general ?? "")}
        />
        <div className="flex items-center justify-between rounded-md border px-3 py-2 sm:col-span-2">
          <div>
            <Label htmlFor="requisition-coded">Documento codificado</Label>
            <p className="mt-1 text-xs text-muted-foreground">
              Se usa para identificar el monto como codificado.
            </p>
          </div>
          <Switch
            checked={Boolean(values.codificado)}
            id="requisition-coded"
            onCheckedChange={(checked) => setValue("codificado", checked)}
          />
        </div>
      </div>
    );
  }
  if (tipo === "categoria_gasto") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          error={errors.numero_gasto}
          label="Número de gasto"
          onChange={(value) => setValue("numero_gasto", value)}
          value={String(values.numero_gasto ?? "")}
        />
        <TextField
          error={errors.tipo_gasto}
          label="Categoría"
          onChange={(value) => setValue("tipo_gasto", value)}
          value={String(values.tipo_gasto ?? "")}
        />
      </div>
    );
  }
  if (tipo === "estado_vale") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          error={errors.estado_vale}
          label="Estado de vale"
          onChange={(value) => setValue("estado_vale", value)}
          value={String(values.estado_vale ?? "")}
        />
        <TextField
          error={errors.estado_general}
          label="Estado general"
          onChange={(value) => setValue("estado_general", value)}
          value={String(values.estado_general ?? "")}
        />
      </div>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        error={errors.estado_viatico}
        label="Estado de viático"
        onChange={(value) => setValue("estado_viatico", value)}
        value={String(values.estado_viatico ?? "")}
      />
      <TextField
        error={errors.estado_general}
        label="Estado general"
        onChange={(value) => setValue("estado_general", value)}
        value={String(values.estado_general ?? "")}
      />
    </div>
  );
};

const TextField = ({
  label,
  value,
  onChange,
  error,
  type = "text",
  step,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: "text" | "number" | "date";
  step?: string;
}) => (
  <div className="space-y-2">
    <Label>{label}</Label>
    <Input
      aria-invalid={Boolean(error)}
      onChange={(event) => onChange(event.target.value)}
      step={step}
      type={type}
      value={value}
    />
    <FieldError message={error} />
  </div>
);

const FieldError = ({ message }: { message?: string }) =>
  message ? <p className="text-xs text-destructive">{message}</p> : null;

export default BudgetDataPage;

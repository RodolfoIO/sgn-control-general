import { useMemo, useState } from "react";
import {
  CircleAlert,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  SearchX,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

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
import { Skeleton } from "@/components/ui/skeleton";
import type { Acceso } from "@/interfaces/buttonAccess.interface";
import { getErrorMessage } from "@/lib/getErrorMessage";
import { textToCompare } from "@/lib/handleString";
import { isSafeHttpUrl } from "@/lib/isSafeHttpUrl";
import {
  useAccesosCatalogosQuery,
  useAccesosManagementQuery,
  useDeleteAccesoMutation,
} from "@/queries/useAccesosQuery";
import { AccesoFormDialog } from "./AccesoFormDialog";

interface AccesosManagerProps {
  canEdit: boolean;
  canDelete: boolean;
}

const formatDateTime = (value?: string | null) => {
  if (!value) return "Sin registro";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin registro";

  return new Intl.DateTimeFormat("es-GT", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
};

const CompactValues = ({
  values,
  emptyLabel,
}: {
  values: string[] | null;
  emptyLabel: string;
}) => {
  const list = values ?? [];

  if (list.length === 0) {
    return <Badge variant="outline">{emptyLabel}</Badge>;
  }

  const visible = list.slice(0, 2);

  return (
    <div className="flex flex-wrap gap-1">
      {visible.map((value) => (
        <Badge key={value} variant="secondary">
          {value}
        </Badge>
      ))}
      {list.length > visible.length && (
        <Badge
          variant="outline"
          title={list.slice(visible.length).join(", ")}
        >
          +{list.length - visible.length}
        </Badge>
      )}
    </div>
  );
};

const AccessLink = ({ acceso }: { acceso: Acceso }) => {
  if (!isSafeHttpUrl(acceso.enlace)) {
    return (
      <span className="break-all text-xs text-destructive">
        Enlace no válido: {acceso.enlace}
      </span>
    );
  }

  return (
    <a
      href={acceso.enlace}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-center gap-1 text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <span className="min-w-0 truncate">{acceso.enlace}</span>
      <ExternalLink className="size-3 shrink-0" />
    </a>
  );
};

const AccessActions = ({
  acceso,
  canEdit,
  canDelete,
  editDisabled,
  onEdit,
  onDelete,
}: {
  acceso: Acceso;
  canEdit: boolean;
  canDelete: boolean;
  editDisabled?: boolean;
  onEdit: (acceso: Acceso) => void;
  onDelete: (acceso: Acceso) => void;
}) => {
  if (!canEdit && !canDelete) return null;

  return (
    <div className="flex justify-end gap-1">
      {canEdit && (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={`Editar ${acceso.nombre}`}
          title={
            editDisabled
              ? "Cargando catálogos de roles y áreas"
              : "Editar acceso"
          }
          disabled={editDisabled}
          onClick={() => onEdit(acceso)}
        >
          <Pencil className="size-4" />
        </Button>
      )}
      {canDelete && (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label={`Eliminar ${acceso.nombre}`}
          title="Eliminar acceso"
          onClick={() => onDelete(acceso)}
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
};

export const AccesosManager = ({ canEdit, canDelete }: AccesosManagerProps) => {
  const accesosQuery = useAccesosManagementQuery();
  const catalogsQuery = useAccesosCatalogosQuery();
  const deleteMutation = useDeleteAccesoMutation();

  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingAcceso, setEditingAcceso] = useState<Acceso | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Acceso | null>(null);

  const accesos = useMemo(() => accesosQuery.data ?? [], [accesosQuery.data]);
  const catalogs = catalogsQuery.data;

  const filteredAccesos = useMemo(() => {
    const text = textToCompare(search);

    if (!text) return accesos;

    return accesos.filter((acceso) => {
      const searchable = [
        acceso.nombre,
        acceso.enlace,
        acceso.coordinacion,
        ...(acceso.etiquetas ?? []),
        ...(acceso.roles_autorizados ?? []),
        ...(acceso.areas_autorizadas ?? []),
      ]
        .map(textToCompare)
        .join(" ");

      return searchable.includes(text);
    });
  }, [accesos, search]);

  const openCreate = () => {
    setEditingAcceso(null);
    setFormOpen(true);
  };

  const openEdit = (acceso: Acceso) => {
    if (!catalogs) return;
    setEditingAcceso(acceso);
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success("El acceso fue eliminado correctamente.");
      setDeleteTarget(null);
    } catch (error) {
      toast.error("No fue posible eliminar el acceso.", {
        description: getErrorMessage(error, "Intente nuevamente."),
      });
    }
  };

  if (accesosQuery.isError || catalogsQuery.isError) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="flex flex-col gap-4 py-10 text-destructive sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <CircleAlert className="size-5 shrink-0" />
            <div>
              <p>No fue posible cargar la gestión de accesos.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Verifique su permiso y vuelva a intentarlo.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void accesosQuery.refetch();
              void catalogsQuery.refetch();
            }}
          >
            <RefreshCw className="size-4" />
            Reintentar
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <main className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Gestión de accesos
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Administre los enlaces internos y defina qué roles y áreas pueden
            verlos.
          </p>
        </div>
        {canEdit && (
          <Button onClick={openCreate} disabled={catalogsQuery.isLoading}>
            <Plus className="size-4" />
            Agregar acceso
          </Button>
        )}
      </div>

      {!canEdit && (
        <Card className="border-border bg-muted/50">
          <CardContent className="py-4 text-sm text-muted-foreground">
            Su usuario puede consultar los accesos, pero no tiene permiso para
            agregarlos o editarlos.
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Enlaces configurados</CardTitle>
          <CardDescription>
            Un acceso sin roles ni áreas seleccionados queda visible para todos
            los usuarios autorizados a la cuadrícula de accesos.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Input
              value={search}
              aria-label="Buscar accesos"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre, enlace, coordinación, etiqueta, rol o área..."
              className="sm:max-w-xl"
            />
            <p
              className="text-sm text-muted-foreground"
              aria-live="polite"
            >
              {filteredAccesos.length} de {accesos.length} registros
            </p>
          </div>

          {accesosQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredAccesos.length === 0 ? (
            <div className="rounded-lg border border-dashed py-14 text-center">
              <SearchX className="mx-auto mb-3 size-9 text-muted-foreground/60" />
              <p className="font-medium">No se encontraron accesos</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Cambie la búsqueda o registre un acceso nuevo.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-lg border md:block">
                <table className="w-full min-w-[1040px] text-left text-sm">
                  <thead className="bg-muted text-foreground">
                    <tr>
                      <th className="px-4 py-3 font-medium">Acceso</th>
                      <th className="px-4 py-3 font-medium">Coordinación</th>
                      <th className="px-4 py-3 font-medium">Etiquetas</th>
                      <th className="px-4 py-3 font-medium">Roles</th>
                      <th className="px-4 py-3 font-medium">Áreas</th>
                      <th className="px-4 py-3 font-medium">
                        Última actualización
                      </th>
                      {(canEdit || canDelete) && (
                        <th className="px-4 py-3 text-right font-medium">
                          Acciones
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAccesos.map((acceso) => (
                      <tr
                        key={acceso.id}
                        className="border-b last:border-b-0 hover:bg-muted/50"
                      >
                        <td className="max-w-[280px] px-4 py-4 align-top">
                          <p className="font-medium break-words">{acceso.nombre}</p>
                          <div className="mt-1">
                            <AccessLink acceso={acceso} />
                          </div>
                        </td>
                        <td className="max-w-[200px] px-4 py-4 align-top break-words">
                          {acceso.coordinacion}
                        </td>
                        <td className="max-w-[220px] px-4 py-4 align-top">
                          <CompactValues
                            values={acceso.etiquetas}
                            emptyLabel="Sin etiquetas"
                          />
                        </td>
                        <td className="max-w-[220px] px-4 py-4 align-top">
                          <CompactValues
                            values={acceso.roles_autorizados}
                            emptyLabel="Todos"
                          />
                        </td>
                        <td className="max-w-[220px] px-4 py-4 align-top">
                          <CompactValues
                            values={acceso.areas_autorizadas}
                            emptyLabel="Todas"
                          />
                        </td>
                        <td className="max-w-[180px] px-4 py-4 align-top text-xs text-muted-foreground">
                          {formatDateTime(acceso.actualizado_at)}
                        </td>
                        {(canEdit || canDelete) && (
                          <td className="px-4 py-4 align-top">
                            <AccessActions
                              acceso={acceso}
                              canEdit={canEdit}
                              canDelete={canDelete}
                              editDisabled={!catalogs}
                              onEdit={openEdit}
                              onDelete={setDeleteTarget}
                            />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 md:hidden">
                {filteredAccesos.map((acceso) => (
                  <div key={acceso.id} className="rounded-lg border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium break-words">{acceso.nombre}</p>
                        <p className="mt-1 text-xs text-muted-foreground break-words">
                          {acceso.coordinacion}
                        </p>
                      </div>
                      <AccessActions
                        acceso={acceso}
                        canEdit={canEdit}
                        canDelete={canDelete}
                        editDisabled={!catalogs}
                        onEdit={openEdit}
                        onDelete={setDeleteTarget}
                      />
                    </div>

                    <div className="mt-3">
                      <AccessLink acceso={acceso} />
                    </div>

                    <dl className="mt-4 space-y-3 text-sm">
                      <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                          Etiquetas
                        </dt>
                        <dd className="mt-1">
                          <CompactValues
                            values={acceso.etiquetas}
                            emptyLabel="Sin etiquetas"
                          />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                          Roles
                        </dt>
                        <dd className="mt-1">
                          <CompactValues
                            values={acceso.roles_autorizados}
                            emptyLabel="Todos"
                          />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                          Áreas
                        </dt>
                        <dd className="mt-1">
                          <CompactValues
                            values={acceso.areas_autorizadas}
                            emptyLabel="Todas"
                          />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-muted-foreground">
                          Última actualización
                        </dt>
                        <dd className="mt-1 text-xs">
                          {formatDateTime(acceso.actualizado_at)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {formOpen && catalogs && (
        <AccesoFormDialog
          open={formOpen}
          acceso={editingAcceso}
          catalogs={catalogs}
          onOpenChange={(open) => {
            setFormOpen(open);
            if (!open) setEditingAcceso(null);
          }}
        />
      )}

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar acceso</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `“${deleteTarget.nombre}” se eliminará de la cuadrícula de accesos. Esta acción no se puede deshacer.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={() => setDeleteTarget(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              aria-busy={deleteMutation.isPending}
              onClick={handleDelete}
            >
              {deleteMutation.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
};

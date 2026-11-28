import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { GUATEMALA_DEPARTMENTS } from "@/constants/departments";
import {
  facilityFormSchema,
  toFacilityFormInput,
  type FacilityFormValues,
} from "@/features/facilities/schemas";
import type {
  FacilityCatalogs,
  FacilityManagementRecord,
} from "@/interfaces/facilities.interface";
import { useSaveFacilityMutation } from "@/queries/useFacilitiesQuery";
import { AreasTagInput } from "./AreasTagInput";

interface FacilityFormDialogProps {
  open: boolean;
  facility: FacilityManagementRecord | null;
  catalogs: FacilityCatalogs;
  onOpenChange: (open: boolean) => void;
}

type FacilityTextFieldName =
  | "nombre_instalacion"
  | "direccion"
  | "municipio"
  | "departamento"
  | "administrador"
  | "telefono_instalacion"
  | "usufructo_inicio"
  | "usufructo_fin"
  | "url_ubicacion"
  | "url_imagen";

const EMPTY_VALUES: FacilityFormValues = {
  nombre_instalacion: "",
  direccion: "",
  municipio: "",
  departamento: "",
  region_id: "",
  tipo_instalacion_id: "",
  administrador: "",
  telefono_instalacion: "",
  areas_deportivas: [],
  es_sede_regional: false,
  usufructo_inicio: "",
  usufructo_fin: "",
  es_propiedad_cdag: false,
  url_ubicacion: "",
  url_imagen: "",
};

const toFormValues = (
  facility: FacilityManagementRecord | null,
): FacilityFormValues =>
  facility
    ? {
        nombre_instalacion: facility.nombre_instalacion,
        direccion: facility.direccion ?? "",
        municipio: facility.municipio ?? "",
        departamento: facility.departamento ?? "",
        region_id: facility.region_id ?? "",
        tipo_instalacion_id: facility.tipo_instalacion_id ?? "",
        administrador: facility.administrador ?? "",
        telefono_instalacion: facility.telefono_instalacion ?? "",
        areas_deportivas: facility.areas_deportivas,
        es_sede_regional: facility.es_sede_regional,
        usufructo_inicio: facility.usufructo_inicio ?? "",
        usufructo_fin: facility.usufructo_fin ?? "",
        es_propiedad_cdag: facility.es_propiedad_cdag,
        url_ubicacion: facility.url_ubicacion ?? "",
        url_imagen: facility.url_imagen ?? "",
      }
    : EMPTY_VALUES;

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return "Intente nuevamente.";
};

export const FacilityFormDialog = ({
  open,
  facility,
  catalogs,
  onOpenChange,
}: FacilityFormDialogProps) => {
  const saveMutation = useSaveFacilityMutation();
  const form = useForm<FacilityFormValues>({
    resolver: zodResolver(facilityFormSchema),
    defaultValues: toFormValues(facility),
  });

  useEffect(() => {
    if (open) {
      form.reset(toFormValues(facility));
    }
  }, [facility, form, open]);

  const imageUrl = useWatch({ control: form.control, name: "url_imagen" });

  const handleSubmit = async (values: FacilityFormValues) => {
    try {
      await saveMutation.mutateAsync(
        toFacilityFormInput(values, facility?.id ?? null),
      );
      toast.success(
        facility
          ? "La instalación fue actualizada correctamente."
          : "La instalación fue creada correctamente.",
      );
      onOpenChange(false);
    } catch (error) {
      toast.error("No fue posible guardar la instalación.", {
        description: getErrorMessage(error),
      });
    }
  };

  const renderTextField = (
    name: FacilityTextFieldName,
    label: string,
    options?: {
      type?: "text" | "date" | "tel" | "url";
      placeholder?: string;
      colSpan?: string;
      maxLength?: number;
    },
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className={options?.colSpan}>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              {...field}
              type={options?.type ?? "text"}
              maxLength={options?.maxLength}
              placeholder={options?.placeholder}
              value={field.value ?? ""}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {facility ? "Editar instalación" : "Agregar instalación"}
          </DialogTitle>
          <DialogDescription>
            {facility
              ? "Actualice la ficha de la instalación. Los cambios se reflejan en el directorio y en los módulos que usan el catálogo."
              : "La instalación se creará activa y quedará disponible en el directorio."}
          </DialogDescription>
        </DialogHeader>

        {facility && (
          <div className="grid gap-3 rounded-lg border bg-muted/30 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Encargado actual
              </p>
              <p>{facility.encargado || "Sin encargado asignado"}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Teléfono del encargado
              </p>
              <p>{facility.telefono_encargado || "Sin información"}</p>
            </div>
          </div>
        )}

        <Form {...form}>
          <form
            noValidate
            className="space-y-6"
            onSubmit={form.handleSubmit(handleSubmit)}
          >
            <section className="space-y-4">
              <div>
                <h3 className="font-semibold">Identificación</h3>
                <p className="text-sm text-muted-foreground">
                  Datos principales para ubicar la instalación en el catálogo.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {renderTextField(
                  "nombre_instalacion",
                  "Nombre de la instalación",
                  { colSpan: "sm:col-span-2", maxLength: 160 },
                )}
                <FormField
                  control={form.control}
                  name="region_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Región</FormLabel>
                      <Select
                        value={field.value || undefined}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Seleccione una región" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {catalogs.regiones.map((region) => (
                            <SelectItem key={region.id} value={region.id}>
                              {region.nombre}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="tipo_instalacion_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tipo de instalación</FormLabel>
                      <Select
                        value={field.value || undefined}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Seleccione un tipo" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {catalogs.tipos_instalacion.map((tipo) => (
                            <SelectItem key={tipo.id} value={tipo.id}>
                              {tipo.nombre}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </section>

            <section className="space-y-4 border-t pt-5">
              <div>
                <h3 className="font-semibold">Ubicación</h3>
                <p className="text-sm text-muted-foreground">
                  La dirección se muestra en el directorio de instalaciones.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {renderTextField("direccion", "Dirección", {
                  colSpan: "sm:col-span-2",
                  maxLength: 500,
                })}
                {renderTextField("municipio", "Municipio", {
                  maxLength: 120,
                })}
                <FormField
                  control={form.control}
                  name="departamento"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Departamento</FormLabel>
                      <Select
                        value={field.value || "__none__"}
                        onValueChange={(value) =>
                          field.onChange(value === "__none__" ? "" : value)
                        }
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Seleccione departamento" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__none__">Sin especificar</SelectItem>
                          {GUATEMALA_DEPARTMENTS.map((department) => (
                            <SelectItem key={department} value={department}>
                              {department}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {renderTextField("url_ubicacion", "Enlace de ubicación", {
                  type: "url",
                  placeholder: "https://maps.google.com/...",
                  colSpan: "sm:col-span-2",
                })}
              </div>
            </section>

            <section className="space-y-4 border-t pt-5">
              <div>
                <h3 className="font-semibold">Contacto y operación</h3>
                <p className="text-sm text-muted-foreground">
                  El encargado se obtiene de la plaza asignada en RRHH y solo se
                  muestra como referencia.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {renderTextField("administrador", "Administrador", {
                  maxLength: 200,
                })}
                {renderTextField("telefono_instalacion", "Teléfono de la instalación", {
                  type: "tel",
                  maxLength: 50,
                })}
                <FormField
                  control={form.control}
                  name="es_sede_regional"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <FormLabel>Sede regional</FormLabel>
                        <p className="text-xs text-muted-foreground">
                          Marque si funciona como sede de su región.
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="es_propiedad_cdag"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <FormLabel>Propiedad CDAG</FormLabel>
                        <p className="text-xs text-muted-foreground">
                          Indique si la instalación pertenece a CDAG.
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </section>

            <section className="space-y-4 border-t pt-5">
              <div>
                <h3 className="font-semibold">Áreas deportivas</h3>
                <p className="text-sm text-muted-foreground">
                  Presione Enter o use Agregar para incorporar cada disciplina o
                  área disponible.
                </p>
              </div>
              <FormField
                control={form.control}
                name="areas_deportivas"
                render={({ field }) => (
                  <FormItem>
                    <AreasTagInput
                      value={field.value}
                      onChange={field.onChange}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </section>

            <section className="space-y-4 border-t pt-5">
              <div>
                <h3 className="font-semibold">Condición legal y recursos</h3>
                <p className="text-sm text-muted-foreground">
                  Registre el período de usufructo y los enlaces de referencia.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {renderTextField("usufructo_inicio", "Inicio de usufructo", {
                  type: "date",
                })}
                {renderTextField("usufructo_fin", "Fin de usufructo", {
                  type: "date",
                })}
                {renderTextField("url_imagen", "URL de imagen", {
                  type: "url",
                  placeholder: "https://...",
                  colSpan: "sm:col-span-2",
                })}
              </div>
              {imageUrl && /^https:\/\//i.test(imageUrl) && (
                <div className="overflow-hidden rounded-lg border bg-muted/20 p-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">
                    Vista previa de la imagen
                  </p>
                  <img
                    src={imageUrl}
                    alt="Vista previa de la instalación"
                    className="h-44 w-full rounded-md object-cover"
                  />
                </div>
              )}
            </section>

            <DialogFooter className="border-t pt-5">
              <Button
                type="button"
                variant="outline"
                disabled={saveMutation.isPending}
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                {facility ? "Guardar cambios" : "Crear instalación"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

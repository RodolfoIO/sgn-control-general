import type { UseFormReturn } from "react-hook-form";

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CollaboratorFormValues } from "../NewCollaboratorForm";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Props {
  form: UseFormReturn<CollaboratorFormValues>;
}

export function PersonalInfoCard({ form }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Información Personal</CardTitle>
      </CardHeader>

      <CardContent className="grid md:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="nombres"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombres</FormLabel>

              <FormControl>
                <Input placeholder="Agregar nombres" {...field} />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="apellidos"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Apellidos</FormLabel>

              <FormControl>
                <Input placeholder="Agregar apellidos" {...field} />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="es_femenino"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Género</FormLabel>

              <Select
                value={String(field.value)}
                onValueChange={(value) => field.onChange(value === "true")}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Seleccione un género" />
                  </SelectTrigger>
                </FormControl>

                <SelectContent>
                  <SelectItem value="true">Femenino</SelectItem>
                  <SelectItem value="false">Masculino</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="fecha_nacimiento"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Fecha de Nacimiento</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="lugar_nacimiento"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Lugar de nacimiento</FormLabel>

              <Select
                onValueChange={field.onChange}
                defaultValue={field.value?.toString()}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Seleccione departamento" />
                  </SelectTrigger>
                </FormControl>

                <SelectContent>
                  <SelectItem value="Alta Verapaz">Alta Verapaz</SelectItem>
                  <SelectItem value="Baja Verapaz">Baja Verapaz</SelectItem>
                  <SelectItem value="Chimaltenango">Chimaltenango</SelectItem>
                  <SelectItem value="Chiquimula">Chiquimula</SelectItem>
                  <SelectItem value="El Progreso">El Progreso</SelectItem>
                  <SelectItem value="Escuintla">Escuintla</SelectItem>
                  <SelectItem value="Guatemala">Guatemala</SelectItem>
                  <SelectItem value="Huehuetenango">Huehuetenango</SelectItem>
                  <SelectItem value="Izabal">Izabal</SelectItem>
                  <SelectItem value="Jalapa">Jalapa</SelectItem>
                  <SelectItem value="Jutiapa">Jutiapa</SelectItem>
                  <SelectItem value="Petén">Petén</SelectItem>
                  <SelectItem value="Quetzaltenango">Quetzaltenango</SelectItem>
                  <SelectItem value="Quiché">Quiché</SelectItem>
                  <SelectItem value="Retalhuleu">Retalhuleu</SelectItem>
                  <SelectItem value="Sacatepéquez">Sacatepéquez</SelectItem>
                  <SelectItem value="San Marcos">San Marcos</SelectItem>
                  <SelectItem value="Santa Rosa">Santa Rosa</SelectItem>
                  <SelectItem value="Sololá">Sololá</SelectItem>
                  <SelectItem value="Suchitepéquez">Suchitepéquez</SelectItem>
                  <SelectItem value="Totonicapán">Totonicapán</SelectItem>
                  <SelectItem value="Zacapa">Zacapa</SelectItem>
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="estado_civil"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Estado Civil</FormLabel>

              <Select
                onValueChange={field.onChange}
                defaultValue={field.value?.toString()}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Seleccione un género" />
                  </SelectTrigger>
                </FormControl>

                <SelectContent>
                  <SelectItem value="soltero">Soltero/a</SelectItem>
                  <SelectItem value="casado">Casado/a</SelectItem>
                  <SelectItem value="divorciado">Divorciado/a</SelectItem>
                  <SelectItem value="viudo">Viudo/a</SelectItem>
                  <SelectItem value="unido">Unido/a</SelectItem>
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="dpi"
          render={({ field }) => (
            <FormItem>
              <FormLabel>DPI</FormLabel>

              <FormControl>
                <Input placeholder="Agregar DPI" {...field} />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="nit"
          render={({ field }) => (
            <FormItem>
              <FormLabel>NIT</FormLabel>

              <FormControl>
                <Input placeholder="Agregar NIT" {...field} />
              </FormControl>
            </FormItem>
          )}
        />
      </CardContent>
    </Card>
  );
}

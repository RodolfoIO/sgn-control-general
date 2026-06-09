import type { UseFormReturn } from "react-hook-form";

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";

import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CollaboratorFormValues } from "../NewCollaboratorForm";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";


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
                <Input
                  placeholder="Juan Pérez"
                  {...field}
                />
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
                <Input
                  placeholder="Juan Pérez"
                  {...field}
                />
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
      onValueChange={field.onChange}
      defaultValue={field.value?.toString()}
    >
      <FormControl>
        <SelectTrigger>
          <SelectValue placeholder="Seleccione un género" />
        </SelectTrigger>
      </FormControl>

      <SelectContent>
        <SelectItem value="true">Femenino</SelectItem>
        <SelectItem value="false">Masculino</SelectItem>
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
                <Input {...field} />
              </FormControl>
            </FormItem>
          )}
        />
      </CardContent>
    </Card>
  );
}
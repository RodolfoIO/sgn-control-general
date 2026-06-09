import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import Field from '../Field';
import SectionCard from '../SectionCard';
import type { PersonalInfo } from '../../page/types';

const schema = z.object({
  fullName: z.string().min(1, 'Requerido'),
  birthDate: z.string().min(1, 'Requerido'),
  gender: z.string().min(1, 'Requerido'),
  nationalId: z.string().min(1, 'Requerido'),
  nationality: z.string().min(1, 'Requerido'),
  maritalStatus: z.string().min(1, 'Requerido'),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  data: PersonalInfo;
  onSave: (data: PersonalInfo) => void;
}

export default function PersonalSection({ data, onSave }: Props) {
  const [open, setOpen] = useState(false);

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: data });

  const handleOpen = () => { form.reset(data); setOpen(true); };

  const handleSubmit = (values: FormValues) => {
    onSave(values);
    setOpen(false);
    toast( 'Información personal actualizada.' );
  };

  return (
    <>
      <SectionCard title="Información Personal" onEdit={handleOpen}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <Field label="Nombre Completo" value={data.fullName} />
          <Field label="Fecha de Nacimiento" value={data.birthDate} />
          <Field label="Género" value={data.gender} />
          <Field label="CURP / ID Nacional" value={data.nationalId} />
          <Field label="Nacionalidad" value={data.nationality} />
          <Field label="Estado Civil" value={data.maritalStatus} />
        </div>
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Editar Información Personal</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="fullName" render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Nombre Completo</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="birthDate" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha de Nacimiento</FormLabel>
                    <FormControl><Input type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="gender" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Género</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccionar" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="Masculino">Masculino</SelectItem>
                        <SelectItem value="Femenino">Femenino</SelectItem>
                        <SelectItem value="No binario">No binario</SelectItem>
                        <SelectItem value="Prefiero no decir">Prefiero no decir</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="nationalId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>CURP / ID Nacional</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="nationality" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nacionalidad</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="maritalStatus" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Estado Civil</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccionar" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="Soltero">Soltero/a</SelectItem>
                        <SelectItem value="Casado">Casado/a</SelectItem>
                        <SelectItem value="Divorciado">Divorciado/a</SelectItem>
                        <SelectItem value="Viudo">Viudo/a</SelectItem>
                        <SelectItem value="Unión Libre">Unión Libre</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                <Button type="submit">Guardar</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}

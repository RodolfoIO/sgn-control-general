// import { useState } from 'react';
// import { useForm } from 'react-hook-form';
// import { z } from 'zod';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
// import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
// import { Input } from '@/components/ui/input';
// import { Button } from '@/components/ui/button';
// import { Badge } from '@/components/ui/badge';
// import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
// import { Users, Trash2 } from 'lucide-react';
// import SectionCard from '../SectionCard';
// import { toast } from 'sonner';

// const schema = z.object({
//   name: z.string().min(1, 'Requerido'),
//   relationship: z.string().min(1, 'Requerido'),
//   birthDate: z.string().min(1, 'Requerido'),
//   dependent: z.string(),
// });
// type FormValues = z.infer<typeof schema>;

// interface Props {
//   data: FamilyMember[];
//   onSave: (data: FamilyMember[]) => void;
// }

// export default function FamilySection({ data, onSave }: Props) {
//   const [open, setOpen] = useState(false);
//   const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: '', relationship: '', birthDate: '', dependent: 'no' } });

//   const handleAdd = (values: FormValues) => {
//     const member: FamilyMember = { id: crypto.randomUUID(), name: values.name, relationship: values.relationship, birthDate: values.birthDate, dependent: values.dependent === 'yes' };
//     onSave([...data, member]);
//     form.reset();
//     setOpen(false);
//     toast('Familiar agregado.');
//   };

//   const handleDelete = (id: string) => {
//     onSave(data.filter((m) => m.id !== id));
//     toast('Familiar eliminado.');
//   };

//   return (
//     <>
//       <SectionCard title="Información Familiar" onAdd={() => { form.reset(); setOpen(true); }} addLabel="Agregar Familiar">
//         {data.length === 0 ? (
//           <p className="text-sm text-muted-foreground">Sin información familiar.</p>
//         ) : (
//           <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
//             {data.map((m) => (
//               <div key={m.id} className="flex items-center gap-3 p-3 rounded-lg border">
//                 <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100">
//                   <Users className="h-4 w-4 text-blue-600" />
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="font-semibold text-sm truncate">{m.name}</p>
//                   <p className="text-xs text-muted-foreground">{m.relationship}</p>
//                   <p className="text-xs text-muted-foreground mt-0.5">Nac: {m.birthDate}</p>
//                 </div>
//                 <div className="flex flex-col items-end gap-1">
//                   {m.dependent && <Badge variant="secondary" className="text-xs">Dependiente</Badge>}
//                   <Button size="icon" variant="ghost" className="text-muted-foreground hover:text-destructive h-7 w-7" onClick={() => handleDelete(m.id)}>
//                     <Trash2 className="h-3.5 w-3.5" />
//                   </Button>
//                 </div>
//               </div>
//             ))}
//           </div>
//         )}
//       </SectionCard>

//       <Dialog open={open} onOpenChange={setOpen}>
//         <DialogContent className="max-w-sm">
//           <DialogHeader><DialogTitle>Agregar Familiar</DialogTitle></DialogHeader>
//           <Form {...form}>
//             <form onSubmit={form.handleSubmit(handleAdd)} className="space-y-4">
//               <FormField control={form.control} name="name" render={({ field }) => (
//                 <FormItem><FormLabel>Nombre</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
//               )} />
//               <FormField control={form.control} name="relationship" render={({ field }) => (
//                 <FormItem><FormLabel>Parentesco</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
//               )} />
//               <FormField control={form.control} name="birthDate" render={({ field }) => (
//                 <FormItem><FormLabel>Fecha de Nacimiento</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
//               )} />
//               <FormField control={form.control} name="dependent" render={({ field }) => (
//                 <FormItem>
//                   <FormLabel>¿Dependiente económico?</FormLabel>
//                   <Select onValueChange={field.onChange} value={field.value}>
//                     <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
//                     <SelectContent>
//                       <SelectItem value="yes">Sí</SelectItem>
//                       <SelectItem value="no">No</SelectItem>
//                     </SelectContent>
//                   </Select>
//                   <FormMessage />
//                 </FormItem>
//               )} />
//               <DialogFooter>
//                 <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
//                 <Button type="submit">Guardar</Button>
//               </DialogFooter>
//             </form>
//           </Form>
//         </DialogContent>
//       </Dialog>
//     </>
//   );
// }

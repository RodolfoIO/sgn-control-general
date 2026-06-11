// import { useState } from 'react';
// import { useForm } from 'react-hook-form';
// import { z } from 'zod';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
// import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
// import { Input } from '@/components/ui/input';
// import { Button } from '@/components/ui/button';
// import { Badge } from '@/components/ui/badge';
// import { Briefcase, Trash2 } from 'lucide-react';
// import SectionCard from '../SectionCard';
// import { Textarea } from '@/components/ui/textarea';
// import { toast } from 'sonner';

// const schema = z.object({
//   company: z.string().min(1, 'Requerido'),
//   role: z.string().min(1, 'Requerido'),
//   startDate: z.string().min(1, 'Requerido'),
//   endDate: z.string().optional(),
//   description: z.string().optional(),
// });
// type FormValues = z.infer<typeof schema>;

// interface Props {
//   data: WorkHistory[];
//   onSave: (data: WorkHistory[]) => void;
// }

// export default function WorkHistorySection({ data, onSave }: Props) {
//   const [open, setOpen] = useState(false);
//   const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { company: '', role: '', startDate: '', endDate: '', description: '' } });

//   const handleAdd = (values: FormValues) => {
//     const newJob: WorkHistory = {
//       id: crypto.randomUUID(),
//       company: values.company,
//       role: values.role,
//       startDate: values.startDate,
//       endDate: values.endDate || null,
//       description: values.description ?? '',
//     };
//     onSave([newJob, ...data]);
//     form.reset();
//     setOpen(false);
//     toast('Posición agregada.' );
//   };

//   const handleDelete = (id: string) => {
//     onSave(data.filter((w) => w.id !== id));
//     toast('Posición eliminada.' );
//   };

//   return (
//     <>
//       <SectionCard title="Recorrido Laboral" onAdd={() => { form.reset(); setOpen(true); }} addLabel="Agregar Posición">
//         {data.length === 0 ? (
//           <p className="text-sm text-muted-foreground">Sin historial laboral.</p>
//         ) : (
//           <div className="flex flex-col gap-0">
//             {data.map((job, idx) => (
//               <div key={job.id} className="flex gap-4">
//                 <div className="flex flex-col items-center">
//                   <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full z-10">
//                     <Briefcase className="h-4 w-4 text-primary" />
//                   </div>
//                   {idx < data.length - 1 && <div className="w-0.5 flex-1 bg-border my-1" />}
//                 </div>
//                 <div className="flex-1 pb-4">
//                   <div className="flex items-start justify-between gap-2">
//                     <div>
//                       <p className="font-semibold text-sm">{job.role}</p>
//                       <p className="text-sm text-muted-foreground">{job.company}</p>
//                       <p className="text-xs text-muted-foreground">{job.startDate} – {job.endDate ?? 'Presente'}</p>
//                       {job.description && <p className="text-sm mt-1">{job.description}</p>}
//                     </div>
//                     <div className="flex items-center gap-2 shrink-0">
//                       <Badge variant={job.endDate ? 'outline' : 'default'} className="text-xs">{job.endDate ? 'Finalizado' : 'Actual'}</Badge>
//                       <Button size="icon" variant="ghost" className="text-muted-foreground hover:text-destructive h-7 w-7" onClick={() => handleDelete(job.id)}>
//                         <Trash2 className="h-3.5 w-3.5" />
//                       </Button>
//                     </div>
//                   </div>
//                 </div>
//               </div>
//             ))}
//           </div>
//         )}
//       </SectionCard>

//       <Dialog open={open} onOpenChange={setOpen}>
//         <DialogContent className="max-w-md">
//           <DialogHeader><DialogTitle>Agregar Posición</DialogTitle></DialogHeader>
//           <Form {...form}>
//             <form onSubmit={form.handleSubmit(handleAdd)} className="space-y-4">
//               <div className="grid grid-cols-2 gap-4">
//                 <FormField control={form.control} name="company" render={({ field }) => (
//                   <FormItem>
//                     <FormLabel>Empresa</FormLabel>
//                     <FormControl><Input {...field} /></FormControl>
//                     <FormMessage />
//                   </FormItem>
//                 )} />
//                 <FormField control={form.control} name="role" render={({ field }) => (
//                   <FormItem>
//                     <FormLabel>Puesto</FormLabel>
//                     <FormControl><Input {...field} /></FormControl>
//                     <FormMessage />
//                   </FormItem>
//                 )} />
//                 <FormField control={form.control} name="startDate" render={({ field }) => (
//                   <FormItem>
//                     <FormLabel>Fecha Inicio</FormLabel>
//                     <FormControl><Input type="date" {...field} /></FormControl>
//                     <FormMessage />
//                   </FormItem>
//                 )} />
//                 <FormField control={form.control} name="endDate" render={({ field }) => (
//                   <FormItem>
//                     <FormLabel>Fecha Fin (opcional)</FormLabel>
//                     <FormControl><Input type="date" {...field} /></FormControl>
//                     <FormMessage />
//                   </FormItem>
//                 )} />
//                 <FormField control={form.control} name="description" render={({ field }) => (
//                   <FormItem className="col-span-2">
//                     <FormLabel>Descripción</FormLabel>
//                     <FormControl><Textarea rows={3} {...field} /></FormControl>
//                     <FormMessage />
//                   </FormItem>
//                 )} />
//               </div>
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

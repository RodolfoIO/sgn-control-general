// import { useState } from 'react';
// import { useForm } from 'react-hook-form';
// import { z } from 'zod';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
// import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
// import { Input } from '@/components/ui/input';
// import { Textarea } from '@/components/ui/textarea';
// import { Button } from '@/components/ui/button';
// import { Badge } from '@/components/ui/badge';
// import { CalendarDays, Trash2 } from 'lucide-react';
// import SectionCard from '../SectionCard';
// import { toast } from 'sonner';

// const schema = z.object({
//   startDate: z.string().min(1, 'Requerido'),
//   endDate: z.string().min(1, 'Requerido'),
//   notes: z.string().optional(),
// });
// type FormValues = z.infer<typeof schema>;

// const statusVariant: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = { Approved: 'default', Pending: 'secondary', Rejected: 'destructive' };
// const statusLabel: Record<string, string> = { Approved: 'Aprobado', Pending: 'Pendiente', Rejected: 'Rechazado' };

// function daysBetween(start: string, end: string) {
//   const ms = new Date(end).getTime() - new Date(start).getTime();
//   return Math.max(1, Math.round(ms / 86400000));
// }

// interface Props {
//   data: Vacation[];
//   onSave: (data: Vacation[]) => void;
// }

// export default function VacationsSection({ data, onSave }: Props) {
//   const [open, setOpen] = useState(false);
//   const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { startDate: '', endDate: '', notes: '' } });

//   const handleAdd = (values: FormValues) => {
//     const vac: Vacation = { id: crypto.randomUUID(), startDate: values.startDate, endDate: values.endDate, days: daysBetween(values.startDate, values.endDate), status: 'Pending', notes: values.notes ?? '' };
//     onSave([...data, vac]);
//     form.reset();
//     setOpen(false);
//     toast('Solicitud de vacaciones agregada.');
//   };

//   const handleDelete = (id: string) => {
//     onSave(data.filter((v) => v.id !== id));
//     toast('Vacación eliminada.');
//   };

//   return (
//     <>
//       <SectionCard title="Vacaciones" onAdd={() => { form.reset(); setOpen(true); }} addLabel="Solicitar Vacaciones">
//         {data.length === 0 ? (
//           <p className="text-sm text-muted-foreground">Sin solicitudes de vacaciones.</p>
//         ) : (
//           <div className="flex flex-col gap-3">
//             {data.map((vac) => (
//               <div key={vac.id} className="flex items-center gap-3 p-3 rounded-lg border">
//                 <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-100">
//                   <CalendarDays className="h-4 w-4 text-green-600" />
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="font-semibold text-sm">{vac.startDate} → {vac.endDate}</p>
//                   <p className="text-xs text-muted-foreground">{vac.days} días{vac.notes ? ` · ${vac.notes}` : ''}</p>
//                 </div>
//                 <div className="flex items-center gap-2 shrink-0">
//                   <Badge variant={statusVariant[vac.status]}>{statusLabel[vac.status]}</Badge>
//                   <Button size="icon" variant="ghost" className="text-muted-foreground hover:text-destructive h-7 w-7" onClick={() => handleDelete(vac.id)}>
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
//           <DialogHeader><DialogTitle>Solicitar Vacaciones</DialogTitle></DialogHeader>
//           <Form {...form}>
//             <form onSubmit={form.handleSubmit(handleAdd)} className="space-y-4">
//               <FormField control={form.control} name="startDate" render={({ field }) => (
//                 <FormItem><FormLabel>Fecha Inicio</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
//               )} />
//               <FormField control={form.control} name="endDate" render={({ field }) => (
//                 <FormItem><FormLabel>Fecha Fin</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
//               )} />
//               <FormField control={form.control} name="notes" render={({ field }) => (
//                 <FormItem><FormLabel>Notas (opcional)</FormLabel><FormControl><Textarea rows={2} {...field} /></FormControl><FormMessage /></FormItem>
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

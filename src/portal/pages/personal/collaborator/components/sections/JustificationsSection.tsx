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
// import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
// import { Clock, XCircle, Trash2 } from 'lucide-react';
// import SectionCard from '../SectionCard';
// import { toast } from 'sonner';

// const schema = z.object({
//   date: z.string().min(1, 'Requerido'),
//   type: z.enum(['Late', 'Absent']),
//   reason: z.string().min(1, 'Requerido'),
// });
// type FormValues = z.infer<typeof schema>;

// const statusVariant: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = { Approved: 'default', Pending: 'secondary', Rejected: 'destructive' };
// const statusLabel: Record<string, string> = { Approved: 'Aprobado', Pending: 'Pendiente', Rejected: 'Rechazado' };

// interface Props {
//   data: Justification[];
//   onSave: (data: Justification[]) => void;
// }

// export default function JustificationsSection({ data, onSave }: Props) {
//   const [open, setOpen] = useState(false);
//   const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { date: '', type: 'Late', reason: '' } });

//   const handleAdd = (values: FormValues) => {
//     const item: Justification = { id: crypto.randomUUID(), date: values.date, type: values.type, reason: values.reason, status: 'Pending' };
//     onSave([...data, item]);
//     form.reset();
//     setOpen(false);
//     toast('Justificación agregada.' );
//   };

//   const handleDelete = (id: string) => {
//     onSave(data.filter((j) => j.id !== id));
//     toast('Justificación eliminada.' );
//   };

//   return (
//     <>
//       <SectionCard title="Justificaciones (Llegadas Tarde / Ausentismo)" onAdd={() => { form.reset(); setOpen(true); }} addLabel="Agregar Justificación">
//         {data.length === 0 ? (
//           <p className="text-sm text-muted-foreground">Sin justificaciones registradas.</p>
//         ) : (
//           <div className="flex flex-col gap-3">
//             {data.map((item) => (
//               <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
//                 <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${item.type === 'Late' ? 'bg-yellow-100' : 'bg-red-100'}`}>
//                   {item.type === 'Late' ? <Clock className="h-4 w-4 text-yellow-600" /> : <XCircle className="h-4 w-4 text-red-600" />}
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="font-semibold text-sm">{item.date}</p>
//                   <p className="text-xs text-muted-foreground">{item.reason}</p>
//                 </div>
//                 <div className="flex items-center gap-2 shrink-0">
//                   <Badge variant="outline" className="text-xs">{item.type === 'Late' ? 'Llegada Tarde' : 'Ausentismo'}</Badge>
//                   <Badge variant={statusVariant[item.status]}>{statusLabel[item.status]}</Badge>
//                   <Button size="icon" variant="ghost" className="text-muted-foreground hover:text-destructive h-7 w-7" onClick={() => handleDelete(item.id)}>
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
//           <DialogHeader><DialogTitle>Agregar Justificación</DialogTitle></DialogHeader>
//           <Form {...form}>
//             <form onSubmit={form.handleSubmit(handleAdd)} className="space-y-4">
//               <FormField control={form.control} name="date" render={({ field }) => (
//                 <FormItem><FormLabel>Fecha</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
//               )} />
//               <FormField control={form.control} name="type" render={({ field }) => (
//                 <FormItem>
//                   <FormLabel>Tipo</FormLabel>
//                   <Select onValueChange={field.onChange} value={field.value}>
//                     <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
//                     <SelectContent>
//                       <SelectItem value="Late">Llegada Tarde</SelectItem>
//                       <SelectItem value="Absent">Ausentismo</SelectItem>
//                     </SelectContent>
//                   </Select>
//                   <FormMessage />
//                 </FormItem>
//               )} />
//               <FormField control={form.control} name="reason" render={({ field }) => (
//                 <FormItem><FormLabel>Motivo</FormLabel><FormControl><Textarea rows={3} {...field} /></FormControl><FormMessage /></FormItem>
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

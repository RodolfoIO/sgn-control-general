// import { useState } from 'react';
// import { useForm } from 'react-hook-form';
// import { z } from 'zod';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
// import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
// import { Input } from '@/components/ui/input';
// import { Button } from '@/components/ui/button';
// import { Phone, User, Trash2 } from 'lucide-react';
// import SectionCard from '../SectionCard';
// import { toast } from 'sonner';

// const schema = z.object({
//   name: z.string().min(1, 'Requerido'),
//   relationship: z.string().min(1, 'Requerido'),
//   phone: z.string().min(1, 'Requerido'),
// });
// type FormValues = z.infer<typeof schema>;

// interface Props {
//   data: EmergencyContact[];
//   onSave: (data: EmergencyContact[]) => void;
// }

// export default function EmergencyContactsSection({ data, onSave }: Props) {
//   const [open, setOpen] = useState(false);
//   const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: '', relationship: '', phone: '' } });

//   const handleAdd = (values: FormValues) => {
//     onSave([...data, { id: crypto.randomUUID(), ...values }]);
//     form.reset();
//     setOpen(false);
//     toast('Contacto de emergencia agregado.' );
//   };

//   const handleDelete = (id: string) => {
//     onSave(data.filter((c) => c.id !== id));
//     toast('Contacto eliminado.' );
//   };

//   return (
//     <>
//       <SectionCard title="Contactos de Emergencia" onAdd={() => { form.reset(); setOpen(true); }} addLabel="Agregar Contacto">
//         {data.length === 0 ? (
//           <p className="text-sm text-muted-foreground">Sin contactos de emergencia.</p>
//         ) : (
//           <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
//             {data.map((c) => (
//               <div key={c.id} className="flex items-center gap-3 p-3 rounded-lg border">
//                 <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100">
//                   <User className="h-4 w-4 text-red-600" />
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="font-semibold text-sm truncate">{c.name}</p>
//                   <p className="text-xs text-muted-foreground">{c.relationship}</p>
//                   <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
//                     <Phone className="h-3 w-3" />{c.phone}
//                   </div>
//                 </div>
//                 <Button size="icon" variant="ghost" className="shrink-0 text-muted-foreground hover:text-destructive h-7 w-7" onClick={() => handleDelete(c.id)}>
//                   <Trash2 className="h-3.5 w-3.5" />
//                 </Button>
//               </div>
//             ))}
//           </div>
//         )}
//       </SectionCard>

//       <Dialog open={open} onOpenChange={setOpen}>
//         <DialogContent className="max-w-sm">
//           <DialogHeader><DialogTitle>Agregar Contacto de Emergencia</DialogTitle></DialogHeader>
//           <Form {...form}>
//             <form onSubmit={form.handleSubmit(handleAdd)} className="space-y-4">
//               <FormField control={form.control} name="name" render={({ field }) => (
//                 <FormItem><FormLabel>Nombre</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
//               )} />
//               <FormField control={form.control} name="relationship" render={({ field }) => (
//                 <FormItem><FormLabel>Parentesco</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
//               )} />
//               <FormField control={form.control} name="phone" render={({ field }) => (
//                 <FormItem><FormLabel>Teléfono</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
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

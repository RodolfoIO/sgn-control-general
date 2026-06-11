// import { useState } from 'react';
// import { useForm } from 'react-hook-form';
// import { z } from 'zod';
// import { zodResolver } from '@hookform/resolvers/zod';
// import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
// import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
// import { Input } from '@/components/ui/input';
// import { Button } from '@/components/ui/button';
// import { Badge } from '@/components/ui/badge';
// import { GraduationCap, Trash2 } from 'lucide-react';
// import SectionCard from '../SectionCard';
// import { toast } from 'sonner';

// const schema = z.object({
//   institution: z.string().min(1, 'Requerido'),
//   degree: z.string().min(1, 'Requerido'),
//   field: z.string().min(1, 'Requerido'),
//   startYear: z.string().min(1, 'Requerido'),
//   endYear: z.string().optional(),
// });
// type FormValues = z.infer<typeof schema>;

// interface Props {
//   data: Education[];
//   onSave: (data: Education[]) => void;
// }

// export default function EducationSection({ data, onSave }: Props) {
//   const [open, setOpen] = useState(false);
//   const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { institution: '', degree: '', field: '', startYear: String(new Date().getFullYear()), endYear: '' } });

//   const handleAdd = (values: FormValues) => {
//     const newRecord: Education = {
//       id: crypto.randomUUID(),
//       institution: values.institution,
//       degree: values.degree,
//       field: values.field,
//       startYear: parseInt(values.startYear),
//       endYear: values.endYear ? parseInt(values.endYear) : null,
//     };
//     onSave([...data, newRecord]);
//     form.reset();
//     setOpen(false);
//     toast('Estudio agregado.');
//   };

//   const handleDelete = (id: string) => {
//     onSave(data.filter((e) => e.id !== id));
//     toast('Estudio eliminado.');
//   };

//   return (
//     <>
//       <SectionCard title="Estudios" onAdd={() => { form.reset(); setOpen(true); }} addLabel="Agregar Estudio">
//         {data.length === 0 ? (
//           <p className="text-sm text-muted-foreground">Sin registros de estudios.</p>
//         ) : (
//           <div className="flex flex-col gap-3">
//             {data.map((edu) => (
//               <div key={edu.id} className="flex items-start gap-3 p-3 rounded-lg border">
//                 <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
//                   <GraduationCap className="h-4 w-4 text-primary" />
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="font-semibold text-sm">{edu.institution}</p>
//                   <p className="text-sm text-muted-foreground">{edu.degree} · {edu.field}</p>
//                   <Badge variant="outline" className="w-fit text-xs mt-1">{edu.startYear} – {edu.endYear ?? 'Presente'}</Badge>
//                 </div>
//                 <Button size="icon" variant="ghost" className="shrink-0 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(edu.id)}>
//                   <Trash2 className="h-4 w-4" />
//                 </Button>
//               </div>
//             ))}
//           </div>
//         )}
//       </SectionCard>

//       <Dialog open={open} onOpenChange={setOpen}>
//         <DialogContent className="max-w-md">
//           <DialogHeader><DialogTitle>Agregar Estudio</DialogTitle></DialogHeader>
//           <Form {...form}>
//             <form onSubmit={form.handleSubmit(handleAdd)} className="space-y-4">
//               <div className="grid grid-cols-2 gap-4">
//                 <FormField control={form.control} name="institution" render={({ field }) => (
//                   <FormItem className="col-span-2">
//                     <FormLabel>Institución</FormLabel>
//                     <FormControl><Input {...field} /></FormControl>
//                     <FormMessage />
//                   </FormItem>
//                 )} />
//                 <FormField control={form.control} name="degree" render={({ field }) => (
//                   <FormItem>
//                     <FormLabel>Grado</FormLabel>
//                     <FormControl><Input {...field} /></FormControl>
//                     <FormMessage />
//                   </FormItem>
//                 )} />
//                 <FormField control={form.control} name="field" render={({ field }) => (
//                   <FormItem>
//                     <FormLabel>Campo de Estudio</FormLabel>
//                     <FormControl><Input {...field} /></FormControl>
//                     <FormMessage />
//                   </FormItem>
//                 )} />
//                 <FormField control={form.control} name="startYear" render={({ field }) => (
//                   <FormItem>
//                     <FormLabel>Año Inicio</FormLabel>
//                     <FormControl><Input type="number" {...field} /></FormControl>
//                     <FormMessage />
//                   </FormItem>
//                 )} />
//                 <FormField control={form.control} name="endYear" render={({ field }) => (
//                   <FormItem>
//                     <FormLabel>Año Fin (opcional)</FormLabel>
//                     <FormControl><Input type="number" placeholder="Presente" {...field} /></FormControl>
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

// import { createFileRoute } from "@tanstack/react-router";
// import { useMemo, useState } from "react";
// import {
//   AlertTriangle,
//   Building2,
//   CalendarDays,
//   Camera,
//   CheckCircle2,
//   ClipboardList,
//   ClockAlert,
//   MapPin,
//   Plus,
//   Trash2,
//   UserRound,
//   X,
// } from "lucide-react";
// import { format, isAfter, isSameDay, parseISO, startOfDay } from "date-fns";
// import { es } from "date-fns/locale";

// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import { Label } from "@/components/ui/label";
// import { Textarea } from "@/components/ui/textarea";
// import { Badge } from "@/components/ui/badge";
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import {
//   Dialog,
//   DialogContent,
//   DialogDescription,
//   DialogFooter,
//   DialogHeader,
//   DialogTitle,
//   DialogTrigger,
// } from "@/components/ui/dialog";
// import {
//   Select,
//   SelectContent,
//   SelectItem,
//   SelectTrigger,
//   SelectValue,
// } from "@/components/ui/select";
// import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
// import { Calendar } from "@/components/ui/calendar";
// import { Separator } from "@/components/ui/separator";
// import { toast } from "sonner";
// import { cn } from "@/lib/utils";
// import {
//   fileToBase64,
//   newDeficiency,
//   useVisits,
//   type Deficiency,
//   type Visit,
// } from "@/lib/inspections-store";

// export const Route = createFileRoute("/")({
//   head: () => ({
//     meta: [
//       { title: "InspecSport — Verificación de Instalaciones Deportivas" },
//       {
//         name: "description",
//         content:
//           "Registra visitas de verificación física a instalaciones deportivas, controla pendientes con fecha de cumplimiento y evidencia fotográfica.",
//       },
//     ],
//   }),
//   component: Index,
// });

// const severityMeta: Record<
//   Deficiency["severity"],
//   { label: string; className: string }
// > = {
//   low: { label: "Baja", className: "bg-muted text-muted-foreground" },
//   medium: { label: "Media", className: "bg-warning/15 text-warning-foreground border border-warning/30" },
//   high: { label: "Alta", className: "bg-destructive/10 text-destructive border border-destructive/30" },
// };

// function Index() {
//   const { visits, addVisit, updateDeficiency, deleteVisit } = useVisits();
//   const [newOpen, setNewOpen] = useState(false);

//   const allDeficiencies = useMemo(
//     () =>
//       visits.flatMap((v) =>
//         v.deficiencies.map((d) => ({ visit: v, deficiency: d })),
//       ),
//     [visits],
//   );

//   const pending = allDeficiencies.filter((x) => x.deficiency.status === "pending");
//   const completed = allDeficiencies.filter((x) => x.deficiency.status === "completed");
//   const today = startOfDay(new Date());
//   const overdue = pending.filter(
//     (x) => x.deficiency.dueDate && isAfter(today, parseISO(x.deficiency.dueDate)),
//   );

//   return (
//     <div className="min-h-screen bg-background">
//       <header className="border-b bg-surface-elevated/80 backdrop-blur sticky top-0 z-30">
//         <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
//           <div className="flex items-center gap-3">
//             <div className="h-10 w-10 rounded-xl bg-primary text-primary-foreground grid place-items-center shadow-sm">
//               <ClipboardList className="h-5 w-5" />
//             </div>
//             <div>
//               <h1 className="text-lg sm:text-xl font-semibold tracking-tight">
//                 InspecSport
//               </h1>
//               <p className="text-xs text-muted-foreground">
//                 Verificación física de instalaciones deportivas
//               </p>
//             </div>
//           </div>

//           <Dialog open={newOpen} onOpenChange={setNewOpen}>
//             <DialogTrigger asChild>
//               <Button className="gap-2">
//                 <Plus className="h-4 w-4" /> Nueva visita
//               </Button>
//             </DialogTrigger>
//             <NewVisitDialog
//               onSubmit={(v) => {
//                 addVisit(v);
//                 setNewOpen(false);
//                 toast.success("Visita registrada correctamente");
//               }}
//             />
//           </Dialog>
//         </div>
//       </header>

//       <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
//         <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
//           <StatCard
//             label="Visitas registradas"
//             value={visits.length}
//             icon={<Building2 className="h-4 w-4" />}
//             tone="primary"
//           />
//           <StatCard
//             label="Pendientes"
//             value={pending.length}
//             icon={<ClockAlert className="h-4 w-4" />}
//             tone="warning"
//           />
//           <StatCard
//             label="Vencidas"
//             value={overdue.length}
//             icon={<AlertTriangle className="h-4 w-4" />}
//             tone="destructive"
//           />
//           <StatCard
//             label="Cumplidas"
//             value={completed.length}
//             icon={<CheckCircle2 className="h-4 w-4" />}
//             tone="success"
//           />
//         </section>

//         <Tabs defaultValue="pendientes" className="space-y-4">
//           <TabsList className="grid grid-cols-3 w-full sm:w-auto">
//             <TabsTrigger value="pendientes">Pendientes</TabsTrigger>
//             <TabsTrigger value="calendario">Calendario</TabsTrigger>
//             <TabsTrigger value="visitas">Visitas</TabsTrigger>
//           </TabsList>

//           <TabsContent value="pendientes" className="space-y-3">
//             <PendingList
//               items={pending}
//               onUpdate={updateDeficiency}
//             />
//           </TabsContent>

//           <TabsContent value="calendario">
//             <CalendarView visits={visits} />
//           </TabsContent>

//           <TabsContent value="visitas" className="space-y-3">
//             <VisitsList
//               visits={visits}
//               onDelete={deleteVisit}
//               onUpdate={updateDeficiency}
//             />
//           </TabsContent>
//         </Tabs>
//       </main>
//     </div>
//   );
// }

// function StatCard({
//   label,
//   value,
//   icon,
//   tone,
// }: {
//   label: string;
//   value: number;
//   icon: React.ReactNode;
//   tone: "primary" | "warning" | "destructive" | "success";
// }) {
//   const tones: Record<string, string> = {
//     primary: "bg-primary/10 text-primary",
//     warning: "bg-warning/20 text-warning-foreground",
//     destructive: "bg-destructive/10 text-destructive",
//     success: "bg-success/15 text-success",
//   };
//   return (
//     <Card className="border-border/70">
//       <CardContent className="p-4 flex items-center gap-3">
//         <div className={cn("h-9 w-9 rounded-lg grid place-items-center", tones[tone])}>
//           {icon}
//         </div>
//         <div className="min-w-0">
//           <p className="text-xs text-muted-foreground truncate">{label}</p>
//           <p className="text-2xl font-semibold tabular-nums">{value}</p>
//         </div>
//       </CardContent>
//     </Card>
//   );
// }

// function PendingList({
//   items,
//   onUpdate,
// }: {
//   items: { visit: Visit; deficiency: Deficiency }[];
//   onUpdate: (visitId: string, defId: string, patch: Partial<Deficiency>) => void;
// }) {
//   if (items.length === 0) {
//     return (
//       <EmptyState
//         icon={<CheckCircle2 className="h-6 w-6" />}
//         title="Sin pendientes"
//         description="Todas las deficiencias detectadas han sido atendidas."
//       />
//     );
//   }

//   const sorted = [...items].sort((a, b) =>
//     (a.deficiency.dueDate || "9999").localeCompare(b.deficiency.dueDate || "9999"),
//   );

//   return (
//     <div className="grid gap-3">
//       {sorted.map(({ visit, deficiency }) => (
//         <DeficiencyRow
//           key={deficiency.id}
//           visit={visit}
//           deficiency={deficiency}
//           onUpdate={onUpdate}
//         />
//       ))}
//     </div>
//   );
// }

// function DeficiencyRow({
//   visit,
//   deficiency,
//   onUpdate,
// }: {
//   visit: Visit;
//   deficiency: Deficiency;
//   onUpdate: (visitId: string, defId: string, patch: Partial<Deficiency>) => void;
// }) {
//   const [open, setOpen] = useState(false);
//   const due = deficiency.dueDate ? parseISO(deficiency.dueDate) : null;
//   const today = startOfDay(new Date());
//   const overdue =
//     deficiency.status === "pending" && due && isAfter(today, due);

//   return (
//     <Card
//       className={cn(
//         "border-border/70 transition",
//         overdue && "border-destructive/40 bg-destructive/5",
//         deficiency.status === "completed" && "bg-success/5 border-success/30",
//       )}
//     >
//       <CardContent className="p-4 flex flex-col sm:flex-row sm:items-start gap-4">
//         <div className="flex-1 min-w-0 space-y-2">
//           <div className="flex flex-wrap items-center gap-2">
//             <Badge className={severityMeta[deficiency.severity].className}>
//               {severityMeta[deficiency.severity].label}
//             </Badge>
//             {deficiency.status === "completed" ? (
//               <Badge className="bg-success/15 text-success border border-success/30">
//                 Cumplido
//               </Badge>
//             ) : overdue ? (
//               <Badge className="bg-destructive/10 text-destructive border border-destructive/30">
//                 Vencido
//               </Badge>
//             ) : (
//               <Badge variant="outline">Pendiente</Badge>
//             )}
//             {due && (
//               <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
//                 <CalendarDays className="h-3 w-3" />
//                 Vence {format(due, "d 'de' MMMM yyyy", { locale: es })}
//               </span>
//             )}
//           </div>
//           <p className="font-medium leading-snug">{deficiency.description}</p>
//           <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
//             <Building2 className="h-3 w-3" /> {visit.facilityName}
//             <span className="mx-1">·</span>
//             <UserRound className="h-3 w-3" /> {visit.inspector}
//           </p>
//         </div>

//         <div className="flex items-center gap-2 shrink-0">
//           {deficiency.evidencePhoto && (
//             <button
//               type="button"
//               onClick={() => setOpen(true)}
//               className="h-12 w-12 rounded-md overflow-hidden border border-border"
//               aria-label="Ver evidencia"
//             >
//               <img
//                 src={deficiency.evidencePhoto}
//                 alt="Evidencia"
//                 className="h-full w-full object-cover"
//               />
//             </button>
//           )}
//           <Dialog open={open} onOpenChange={setOpen}>
//             <DialogTrigger asChild>
//               <Button variant="outline" size="sm" className="gap-1">
//                 <Camera className="h-4 w-4" />
//                 {deficiency.status === "completed" ? "Detalle" : "Verificar"}
//               </Button>
//             </DialogTrigger>
//             <VerifyDialog
//               deficiency={deficiency}
//               visit={visit}
//               onSave={(patch) => {
//                 onUpdate(visit.id, deficiency.id, patch);
//                 setOpen(false);
//                 toast.success("Cumplimiento actualizado");
//               }}
//             />
//           </Dialog>
//         </div>
//       </CardContent>
//     </Card>
//   );
// }

// function VerifyDialog({
//   deficiency,
//   visit,
//   onSave,
// }: {
//   deficiency: Deficiency;
//   visit: Visit;
//   onSave: (patch: Partial<Deficiency>) => void;
// }) {
//   const [photo, setPhoto] = useState<string | undefined>(deficiency.evidencePhoto);
//   const [notes, setNotes] = useState(deficiency.notes ?? "");

//   const onFile = async (file?: File) => {
//     if (!file) return;
//     const b64 = await fileToBase64(file);
//     setPhoto(b64);
//   };

//   return (
//     <DialogContent className="max-w-lg">
//       <DialogHeader>
//         <DialogTitle>Verificación de cumplimiento</DialogTitle>
//         <DialogDescription>
//           {visit.facilityName} — {deficiency.description}
//         </DialogDescription>
//       </DialogHeader>

//       <div className="space-y-4">
//         <div className="space-y-2">
//           <Label>Evidencia fotográfica</Label>
//           {photo ? (
//             <div className="relative">
//               <img
//                 src={photo}
//                 alt="Evidencia"
//                 className="w-full max-h-72 object-cover rounded-md border"
//               />
//               <Button
//                 type="button"
//                 size="icon"
//                 variant="secondary"
//                 className="absolute top-2 right-2 h-8 w-8"
//                 onClick={() => setPhoto(undefined)}
//               >
//                 <X className="h-4 w-4" />
//               </Button>
//             </div>
//           ) : (
//             <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover:bg-muted/50 transition">
//               <Camera className="h-6 w-6 text-muted-foreground" />
//               <span className="text-sm text-muted-foreground">
//                 Toma o sube una foto
//               </span>
//               <input
//                 type="file"
//                 accept="image/*"
//                 capture="environment"
//                 className="hidden"
//                 onChange={(e) => onFile(e.target.files?.[0])}
//               />
//             </label>
//           )}
//         </div>

//         <div className="space-y-2">
//           <Label htmlFor="notes">Notas de verificación</Label>
//           <Textarea
//             id="notes"
//             value={notes}
//             onChange={(e) => setNotes(e.target.value)}
//             placeholder="Detalle de la corrección realizada…"
//             rows={3}
//           />
//         </div>
//       </div>

//       <DialogFooter className="gap-2 sm:gap-2">
//         {deficiency.status === "completed" ? (
//           <Button
//             variant="outline"
//             onClick={() =>
//               onSave({
//                 status: "pending",
//                 completedAt: undefined,
//                 notes,
//                 evidencePhoto: photo,
//               })
//             }
//           >
//             Reabrir
//           </Button>
//         ) : null}
//         <Button
//           onClick={() => {
//             if (!photo) {
//               toast.error("Adjunta una evidencia fotográfica para confirmar");
//               return;
//             }
//             onSave({
//               status: "completed",
//               completedAt: new Date().toISOString(),
//               notes,
//               evidencePhoto: photo,
//             });
//           }}
//           className="gap-2"
//         >
//           <CheckCircle2 className="h-4 w-4" />
//           Marcar como cumplido
//         </Button>
//       </DialogFooter>
//     </DialogContent>
//   );
// }

// function CalendarView({ visits }: { visits: Visit[] }) {
//   const [selected, setSelected] = useState<Date | undefined>(new Date());

//   const datesWithEvents = useMemo(() => {
//     const set = new Map<string, { visits: number; dues: number }>();
//     visits.forEach((v) => {
//       const key = v.visitDate;
//       if (key) {
//         const cur = set.get(key) ?? { visits: 0, dues: 0 };
//         cur.visits += 1;
//         set.set(key, cur);
//       }
//       v.deficiencies.forEach((d) => {
//         if (d.dueDate && d.status === "pending") {
//           const cur = set.get(d.dueDate) ?? { visits: 0, dues: 0 };
//           cur.dues += 1;
//           set.set(d.dueDate, cur);
//         }
//       });
//     });
//     return set;
//   }, [visits]);

//   const visitDays = Array.from(datesWithEvents.entries())
//     .filter(([, v]) => v.visits > 0)
//     .map(([d]) => parseISO(d));
//   const dueDays = Array.from(datesWithEvents.entries())
//     .filter(([, v]) => v.dues > 0)
//     .map(([d]) => parseISO(d));

//   const dayItems = (date?: Date) => {
//     if (!date) return { visits: [], dues: [] as { visit: Visit; deficiency: Deficiency }[] };
//     return {
//       visits: visits.filter((v) => v.visitDate && isSameDay(parseISO(v.visitDate), date)),
//       dues: visits.flatMap((v) =>
//         v.deficiencies
//           .filter(
//             (d) =>
//               d.dueDate &&
//               d.status === "pending" &&
//               isSameDay(parseISO(d.dueDate), date),
//           )
//           .map((deficiency) => ({ visit: v, deficiency })),
//       ),
//     };
//   };

//   const items = dayItems(selected);

//   return (
//     <div className="grid lg:grid-cols-[auto_1fr] gap-6">
//       <Card className="border-border/70">
//         <CardContent className="p-3 sm:p-4">
//           <Calendar
//             mode="single"
//             selected={selected}
//             onSelect={setSelected}
//             locale={es}
//             className="pointer-events-auto"
//             modifiers={{ visit: visitDays, due: dueDays }}
//             modifiersClassNames={{
//               visit:
//                 "relative after:absolute after:bottom-1 after:left-1/2 after:-translate-x-1/2 after:h-1 after:w-1 after:rounded-full after:bg-primary",
//               due: "ring-2 ring-warning/60 ring-inset rounded-md",
//             }}
//           />
//           <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
//             <span className="inline-flex items-center gap-1.5">
//               <span className="h-2 w-2 rounded-full bg-primary" /> Visita programada
//             </span>
//             <span className="inline-flex items-center gap-1.5">
//               <span className="h-2 w-2 rounded-sm ring-2 ring-warning" /> Vencimiento
//             </span>
//           </div>
//         </CardContent>
//       </Card>

//       <div className="space-y-4">
//         <div>
//           <h3 className="text-base font-semibold">
//             {selected
//               ? format(selected, "EEEE, d 'de' MMMM yyyy", { locale: es })
//               : "Selecciona un día"}
//           </h3>
//           <p className="text-sm text-muted-foreground">
//             {items.visits.length} visita(s) · {items.dues.length} vencimiento(s)
//           </p>
//         </div>

//         {items.visits.length === 0 && items.dues.length === 0 ? (
//           <EmptyState
//             icon={<CalendarDays className="h-6 w-6" />}
//             title="Sin actividades"
//             description="No hay visitas ni vencimientos programados para este día."
//           />
//         ) : (
//           <>
//             {items.visits.map((v) => (
//               <Card key={v.id} className="border-border/70">
//                 <CardContent className="p-4 space-y-1">
//                   <div className="flex items-center gap-2">
//                     <Badge className="bg-primary/10 text-primary border border-primary/20">
//                       Visita
//                     </Badge>
//                     <span className="text-sm text-muted-foreground">
//                       {v.facilityType}
//                     </span>
//                   </div>
//                   <p className="font-medium">{v.facilityName}</p>
//                   <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
//                     <MapPin className="h-3 w-3" /> {v.address}
//                   </p>
//                   <p className="text-xs text-muted-foreground">
//                     Inspector: {v.inspector} · {v.deficiencies.length} deficiencia(s)
//                   </p>
//                 </CardContent>
//               </Card>
//             ))}
//             {items.dues.map(({ visit, deficiency }) => (
//               <Card key={deficiency.id} className="border-warning/40 bg-warning/5">
//                 <CardContent className="p-4 space-y-1">
//                   <div className="flex items-center gap-2">
//                     <Badge className="bg-warning/20 text-warning-foreground border border-warning/40">
//                       Vence hoy
//                     </Badge>
//                     <Badge className={severityMeta[deficiency.severity].className}>
//                       {severityMeta[deficiency.severity].label}
//                     </Badge>
//                   </div>
//                   <p className="font-medium">{deficiency.description}</p>
//                   <p className="text-xs text-muted-foreground">
//                     {visit.facilityName} · {visit.inspector}
//                   </p>
//                 </CardContent>
//               </Card>
//             ))}
//           </>
//         )}
//       </div>
//     </div>
//   );
// }

// function VisitsList({
//   visits,
//   onDelete,
//   onUpdate,
// }: {
//   visits: Visit[];
//   onDelete: (id: string) => void;
//   onUpdate: (visitId: string, defId: string, patch: Partial<Deficiency>) => void;
// }) {
//   if (visits.length === 0) {
//     return (
//       <EmptyState
//         icon={<Building2 className="h-6 w-6" />}
//         title="Aún no hay visitas"
//         description="Registra tu primera visita para comenzar el seguimiento."
//       />
//     );
//   }
//   return (
//     <div className="grid gap-4">
//       {visits.map((v) => {
//         const pending = v.deficiencies.filter((d) => d.status === "pending").length;
//         const done = v.deficiencies.length - pending;
//         return (
//           <Card key={v.id} className="border-border/70 overflow-hidden">
//             <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
//               <div className="space-y-1">
//                 <CardTitle className="text-base flex items-center gap-2">
//                   <Building2 className="h-4 w-4 text-primary" />
//                   {v.facilityName}
//                   <span className="text-xs font-normal text-muted-foreground">
//                     · {v.facilityType}
//                   </span>
//                 </CardTitle>
//                 <p className="text-xs text-muted-foreground inline-flex flex-wrap items-center gap-x-3 gap-y-1">
//                   <span className="inline-flex items-center gap-1">
//                     <CalendarDays className="h-3 w-3" />
//                     {v.visitDate
//                       ? format(parseISO(v.visitDate), "d 'de' MMMM yyyy", { locale: es })
//                       : "Sin fecha"}
//                   </span>
//                   <span className="inline-flex items-center gap-1">
//                     <UserRound className="h-3 w-3" /> {v.inspector}
//                   </span>
//                   <span className="inline-flex items-center gap-1">
//                     <MapPin className="h-3 w-3" /> {v.address}
//                   </span>
//                 </p>
//               </div>
//               <Button
//                 variant="ghost"
//                 size="icon"
//                 onClick={() => {
//                   if (confirm("¿Eliminar esta visita y todas sus deficiencias?")) {
//                     onDelete(v.id);
//                     toast.success("Visita eliminada");
//                   }
//                 }}
//               >
//                 <Trash2 className="h-4 w-4 text-muted-foreground" />
//               </Button>
//             </CardHeader>
//             <CardContent className="space-y-3">
//               {v.generalNotes && (
//                 <p className="text-sm text-muted-foreground border-l-2 border-border pl-3">
//                   {v.generalNotes}
//                 </p>
//               )}
//               <div className="flex gap-2 text-xs">
//                 <Badge variant="outline">
//                   {v.deficiencies.length} deficiencia(s)
//                 </Badge>
//                 <Badge className="bg-warning/15 text-warning-foreground border border-warning/30">
//                   {pending} pendiente(s)
//                 </Badge>
//                 <Badge className="bg-success/15 text-success border border-success/30">
//                   {done} cumplida(s)
//                 </Badge>
//               </div>
//               <Separator />
//               <div className="space-y-2">
//                 {v.deficiencies.map((d) => (
//                   <DeficiencyRow
//                     key={d.id}
//                     visit={v}
//                     deficiency={d}
//                     onUpdate={onUpdate}
//                   />
//                 ))}
//               </div>
//             </CardContent>
//           </Card>
//         );
//       })}
//     </div>
//   );
// }

// function NewVisitDialog({
//   onSubmit,
// }: {
//   onSubmit: (visit: Omit<Visit, "id" | "createdAt">) => void;
// }) {
//   const [facilityName, setFacilityName] = useState("");
//   const [facilityType, setFacilityType] = useState("Cancha de fútbol");
//   const [address, setAddress] = useState("");
//   const [inspector, setInspector] = useState("");
//   const [visitDate, setVisitDate] = useState(format(new Date(), "yyyy-MM-dd"));
//   const [generalNotes, setGeneralNotes] = useState("");
//   const [deficiencies, setDeficiencies] = useState<Deficiency[]>([newDeficiency()]);

//   const updateDef = (id: string, patch: Partial<Deficiency>) =>
//     setDeficiencies((arr) => arr.map((d) => (d.id === id ? { ...d, ...patch } : d)));

//   const submit = () => {
//     if (!facilityName.trim() || !inspector.trim() || !visitDate) {
//       toast.error("Completa instalación, inspector y fecha de visita");
//       return;
//     }
//     const cleaned = deficiencies.filter((d) => d.description.trim());
//     onSubmit({
//       facilityName: facilityName.trim(),
//       facilityType,
//       address: address.trim(),
//       inspector: inspector.trim(),
//       visitDate,
//       generalNotes: generalNotes.trim() || undefined,
//       deficiencies: cleaned,
//     });
//   };

//   return (
//     <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
//       <DialogHeader>
//         <DialogTitle>Registrar nueva visita</DialogTitle>
//         <DialogDescription>
//           Captura los datos de la inspección y las deficiencias detectadas.
//         </DialogDescription>
//       </DialogHeader>

//       <div className="space-y-5">
//         <div className="grid sm:grid-cols-2 gap-3">
//           <div className="space-y-1.5">
//             <Label htmlFor="facility">Instalación *</Label>
//             <Input
//               id="facility"
//               placeholder="Ej. Estadio Municipal"
//               value={facilityName}
//               onChange={(e) => setFacilityName(e.target.value)}
//             />
//           </div>
//           <div className="space-y-1.5">
//             <Label>Tipo</Label>
//             <Select value={facilityType} onValueChange={setFacilityType}>
//               <SelectTrigger>
//                 <SelectValue />
//               </SelectTrigger>
//               <SelectContent>
//                 {[
//                   "Cancha de fútbol",
//                   "Cancha de básquet",
//                   "Alberca",
//                   "Gimnasio",
//                   "Pista de atletismo",
//                   "Polideportivo",
//                   "Otro",
//                 ].map((t) => (
//                   <SelectItem key={t} value={t}>
//                     {t}
//                   </SelectItem>
//                 ))}
//               </SelectContent>
//             </Select>
//           </div>
//           <div className="space-y-1.5 sm:col-span-2">
//             <Label htmlFor="address">Dirección</Label>
//             <Input
//               id="address"
//               placeholder="Calle, colonia, ciudad"
//               value={address}
//               onChange={(e) => setAddress(e.target.value)}
//             />
//           </div>
//           <div className="space-y-1.5">
//             <Label htmlFor="inspector">Inspector *</Label>
//             <Input
//               id="inspector"
//               placeholder="Nombre del verificador"
//               value={inspector}
//               onChange={(e) => setInspector(e.target.value)}
//             />
//           </div>
//           <div className="space-y-1.5">
//             <Label htmlFor="date">Fecha de visita *</Label>
//             <Input
//               id="date"
//               type="date"
//               value={visitDate}
//               onChange={(e) => setVisitDate(e.target.value)}
//             />
//           </div>
//           <div className="space-y-1.5 sm:col-span-2">
//             <Label htmlFor="notes">Observaciones generales</Label>
//             <Textarea
//               id="notes"
//               rows={2}
//               placeholder="Estado general, contexto, etc."
//               value={generalNotes}
//               onChange={(e) => setGeneralNotes(e.target.value)}
//             />
//           </div>
//         </div>

//         <Separator />

//         <div className="space-y-3">
//           <div className="flex items-center justify-between">
//             <div>
//               <h3 className="font-semibold">Deficiencias detectadas</h3>
//               <p className="text-xs text-muted-foreground">
//                 Cada acción se registra con fecha de cumplimiento.
//               </p>
//             </div>
//             <Button
//               type="button"
//               size="sm"
//               variant="outline"
//               onClick={() => setDeficiencies((a) => [...a, newDeficiency()])}
//             >
//               <Plus className="h-4 w-4 mr-1" /> Agregar
//             </Button>
//           </div>

//           {deficiencies.map((d, idx) => (
//             <Card key={d.id} className="border-dashed">
//               <CardContent className="p-3 space-y-3">
//                 <div className="flex items-center justify-between">
//                   <p className="text-xs font-medium text-muted-foreground">
//                     Deficiencia #{idx + 1}
//                   </p>
//                   {deficiencies.length > 1 && (
//                     <Button
//                       type="button"
//                       variant="ghost"
//                       size="icon"
//                       className="h-7 w-7"
//                       onClick={() =>
//                         setDeficiencies((a) => a.filter((x) => x.id !== d.id))
//                       }
//                     >
//                       <X className="h-4 w-4" />
//                     </Button>
//                   )}
//                 </div>
//                 <Textarea
//                   placeholder="Describe la acción deficiente detectada…"
//                   value={d.description}
//                   onChange={(e) => updateDef(d.id, { description: e.target.value })}
//                   rows={2}
//                 />
//                 <div className="grid sm:grid-cols-2 gap-3">
//                   <div className="space-y-1.5">
//                     <Label className="text-xs">Severidad</Label>
//                     <Select
//                       value={d.severity}
//                       onValueChange={(v) =>
//                         updateDef(d.id, { severity: v as Deficiency["severity"] })
//                       }
//                     >
//                       <SelectTrigger>
//                         <SelectValue />
//                       </SelectTrigger>
//                       <SelectContent>
//                         <SelectItem value="low">Baja</SelectItem>
//                         <SelectItem value="medium">Media</SelectItem>
//                         <SelectItem value="high">Alta</SelectItem>
//                       </SelectContent>
//                     </Select>
//                   </div>
//                   <div className="space-y-1.5">
//                     <Label className="text-xs">Fecha de cumplimiento</Label>
//                     <Input
//                       type="date"
//                       value={d.dueDate}
//                       onChange={(e) => updateDef(d.id, { dueDate: e.target.value })}
//                     />
//                   </div>
//                 </div>
//               </CardContent>
//             </Card>
//           ))}
//         </div>
//       </div>

//       <DialogFooter>
//         <Button onClick={submit} className="gap-2">
//           <ClipboardList className="h-4 w-4" /> Guardar visita
//         </Button>
//       </DialogFooter>
//     </DialogContent>
//   );
// }

// function EmptyState({
//   icon,
//   title,
//   description,
// }: {
//   icon: React.ReactNode;
//   title: string;
//   description: string;
// }) {
//   return (
//     <Card className="border-dashed">
//       <CardContent className="py-12 flex flex-col items-center text-center gap-2">
//         <div className="h-12 w-12 rounded-full bg-muted grid place-items-center text-muted-foreground">
//           {icon}
//         </div>
//         <h3 className="font-semibold">{title}</h3>
//         <p className="text-sm text-muted-foreground max-w-sm">{description}</p>
//       </CardContent>
//     </Card>
//   );
// }

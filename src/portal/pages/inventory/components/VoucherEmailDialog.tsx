import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generateInventoryVoucherPdf } from "@/features/inventory/voucherPdf";
import { sendInventoryVoucherEmail } from "@/api/inventory/inventory.api";
import type { InventoryVoucher } from "@/interfaces/inventory/inventory.interface";
import { useInventoryVoucherDetailQuery, useInventoryVoucherEmailContactsQuery, useInventoryVoucherRecipientsQuery } from "@/queries/inventory/useInventoryQuery";
import { useState } from "react";

const parseEmails = (value: string) => value.split(",").map((email) => email.trim()).filter(Boolean);

export const VoucherEmailDialog = ({ voucher, open, onOpenChange, onSent }: { voucher?: InventoryVoucher; open: boolean; onOpenChange: (open: boolean) => void; onSent: () => void }) => {
  const detailQuery = useInventoryVoucherDetailQuery(voucher?.id);
  const recipientsQuery = useInventoryVoucherRecipientsQuery(voucher?.id);
  const contactsQuery = useInventoryVoucherEmailContactsQuery();
  const [unselected, setUnselected] = useState<string[]>([]);
  const [additionalSelected, setAdditionalSelected] = useState<string[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [contactEmails, setContactEmails] = useState<string[]>([]);
  const [toManual, setToManual] = useState("");
  const [cc, setCc] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();

  const selected = (recipientsQuery.data ?? []).filter((recipient) => recipient.email && (recipient.isDestination ? !unselected.includes(recipient.email) : additionalSelected.includes(recipient.email))).map((recipient) => recipient.email!);

  const send = async () => {
    if (!voucher || !detailQuery.data) return;
    const to = [...new Set([...selected, ...contactEmails, ...parseEmails(toManual)])];
    if (!to.length) { setError("Agregue al menos un correo de destino válido."); return; }
    setSending(true); setError(undefined);
    try {
      const pdf = await generateInventoryVoucherPdf(detailQuery.data);
      await sendInventoryVoucherEmail({ voucherId: voucher.id, to, cc: parseEmails(cc), pdfBase64: pdf.base64, fileName: pdf.fileName, idempotencyKey: crypto.randomUUID() });
      onSent(); onOpenChange(false);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No fue posible enviar el vale."); }
    finally { setSending(false); }
  };

  const contactMatches = (contactsQuery.data ?? []).filter((contact) => `${contact.name} ${contact.institutionalEmail ?? ""} ${contact.personalEmail ?? ""}`.toLowerCase().includes(contactSearch.toLowerCase())).slice(0, 100);
  const toggleContactEmail = (email: string, checked: boolean) => setContactEmails((current) => checked ? [...new Set([...current, email])] : current.filter((value) => value !== email));

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-lg">
      <DialogHeader><DialogTitle>{voucher?.status === "trasladado" ? "Reenviar" : "Enviar"} {voucher?.correlation} por correo</DialogTitle><DialogDescription>{voucher?.status === "trasladado" ? "El reenvío no modificará la fecha ni los bienes trasladados." : "El traslado se registrará automáticamente solo cuando el correo sea confirmado."}</DialogDescription></DialogHeader>
      {recipientsQuery.isLoading || detailQuery.isLoading ? <p className="text-sm text-muted-foreground">Cargando vale y contactos…</p> : <div className="space-y-4">
        <div className="space-y-2"><Label>Direcciones sugeridas</Label>{recipientsQuery.data?.map((recipient) => recipient.email ? <label key={recipient.collaboratorId} className="flex cursor-pointer items-center gap-2 rounded-md border p-2 text-sm"><input type="checkbox" checked={selected.includes(recipient.email)} onChange={(event) => recipient.isDestination ? setUnselected((current) => event.target.checked ? current.filter((email) => email !== recipient.email) : [...current, recipient.email!]) : setAdditionalSelected((current) => event.target.checked ? [...current, recipient.email!] : current.filter((email) => email !== recipient.email))} /><span>{recipient.name}: {recipient.email} <span className="text-muted-foreground">({recipient.emailType})</span></span></label> : <p key={recipient.collaboratorId} className="rounded-md border border-dashed p-2 text-sm text-muted-foreground">{recipient.name} no tiene correo registrado.</p>)}</div>
        <div className="space-y-2"><Label htmlFor="contact-search">Agregar correos de colaboradores</Label><Input id="contact-search" value={contactSearch} onChange={(event) => setContactSearch(event.target.value)} placeholder="Buscar por nombre o correo" /><div className="max-h-52 space-y-2 overflow-y-auto rounded-lg border p-2">{contactsQuery.isLoading ? <p className="p-3 text-sm text-muted-foreground">Cargando colaboradores…</p> : contactMatches.length === 0 ? <p className="p-3 text-sm text-muted-foreground">No hay correos disponibles.</p> : contactMatches.map((contact) => <div key={contact.collaboratorId} className="rounded-md p-2 hover:bg-muted"><p className="text-sm font-medium">{contact.name}</p>{([['Institucional', contact.institutionalEmail], ['Personal', contact.personalEmail]] as const).map(([kind, email]) => email && <label key={email} className="mt-1 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={contactEmails.includes(email)} onChange={(event) => toggleContactEmail(email, event.target.checked)} /><span>{kind}: {email}</span></label>)}</div>)}</div>{contactEmails.length > 0 && <p className="text-xs text-muted-foreground">{contactEmails.length} correos adicionales seleccionados.</p>}</div>
        <div className="space-y-2"><Label htmlFor="manual-to">Otros destinatarios</Label><Input id="manual-to" value={toManual} onChange={(event) => setToManual(event.target.value)} placeholder="persona@ejemplo.com, otra@ejemplo.com" /></div>
        <div className="space-y-2"><Label htmlFor="email-cc">Copias (CC)</Label><Input id="email-cc" value={cc} onChange={(event) => setCc(event.target.value)} placeholder="copia@ejemplo.com" /><p className="text-xs text-muted-foreground">Siempre se copiará a jose.ruiz@cdag.com.gt.</p></div>
        {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>Cancelar</Button><Button type="button" onClick={() => void send()} disabled={sending || detailQuery.isError || recipientsQuery.isError}>{sending ? "Enviando…" : "Generar PDF y enviar"}</Button></div>
      </div>}
    </DialogContent>
  </Dialog>;
};

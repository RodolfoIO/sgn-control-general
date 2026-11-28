import { Button } from "@/components/ui/button";
import { PAGE_PERMISSIONS } from "@/constants/pagePermissions";
import { formatInventoryCurrency } from "@/features/inventory/format";
import { usesFinFor36Document } from "@/features/inventory/voucherDocument";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import { inventoryKeys, useInventoryVoucherDetailQuery } from "@/queries/inventory/useInventoryQuery";
import { useAuthStore } from "@/store/auth.store";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Printer, Send } from "lucide-react";
import { Link, useParams } from "react-router";
import { useState } from "react";
import { toast } from "sonner";
import { InventoryErrorState, InventoryLoadingState } from "../components/InventoryPageState";
import { FinFor36VoucherPrint } from "../components/FinFor36VoucherPrint";
import { VoucherEmailDialog } from "../components/VoucherEmailDialog";

const InventoryVoucherPrintPage = () => {
  const { id = "" } = useParams();
  const detailQuery = useInventoryVoucherDetailQuery(id);
  const user = useAuthStore((state) => state.user);
  const { canEdit } = useGetPermissionsByPage(PAGE_PERMISSIONS.inventoryVouchers, user);
  const queryClient = useQueryClient();
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  if (detailQuery.isLoading) return <InventoryLoadingState />;
  if (detailQuery.isError || !detailQuery.data) return <InventoryErrorState message="No fue posible cargar el vale." onRetry={() => void detailQuery.refetch()} />;
  const { voucher, assets } = detailQuery.data;
  const printDate = voucher.transferDate?.split("-").reverse().join("/") ?? new Intl.DateTimeFormat("es-GT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Guatemala" }).format(new Date());
  const usesFinFor36 = usesFinFor36Document(voucher);
  return <><style>{`@page { size: ${usesFinFor36 ? "Legal" : "Letter"} portrait; margin: 0; }
    .voucher-sheet, .voucher-sheet * { font-family: Arial, Helvetica, sans-serif !important; letter-spacing: normal !important; font-kerning: normal !important; text-rendering: geometricPrecision; }
    .voucher-sheet { font-size: 12px; line-height: 1.25; }
    .voucher-sheet table { table-layout: fixed; border-spacing: 0; }
    .voucher-sheet td, .voucher-sheet th { vertical-align: middle; }
    .voucher-header td:first-child { width: 20%; }
    .voucher-meta td { overflow: hidden; white-space: nowrap; font-size: 8px; }
    .voucher-items th:first-child, .voucher-items td:first-child { width: 44px; }
    .voucher-items th:last-child, .voucher-items td:last-child { width: 104px; }
    .voucher-items td { line-height: 1.25; }
    .voucher-sheet thead { display: table-header-group; }
    .voucher-sheet tr, .voucher-signatures { break-inside: avoid; page-break-inside: avoid; }
    @media print {
      html, body { margin: 0 !important; padding: 0 !important; }
      body * { visibility: hidden; }
      .voucher-print-area, .voucher-print-area * { visibility: visible; }
      .voucher-controls { display: none !important; }
      .voucher-sheet { position: absolute; left: 0; top: 0; box-sizing: border-box; width: 100%; max-width: none !important; margin: 0 !important; padding: 12mm !important; box-shadow: none !important; }
    }`}</style>
    <div className="voucher-controls mx-auto mb-4 flex max-w-[8.5in] justify-between gap-2"><Button asChild variant="ghost"><Link to="/home/inventario/vales"><ArrowLeft className="h-4 w-4" /> Volver</Link></Button><div className="flex gap-2">{canEdit && (voucher.status === "borrador" || voucher.status === "trasladado") && <Button type="button" variant="outline" onClick={() => setEmailDialogOpen(true)}><Send className="h-4 w-4" /> {voucher.status === "trasladado" ? "Reenviar por correo" : "Enviar por correo"}</Button>}<Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Ver/guardar PDF</Button></div></div>
    <main className={`voucher-sheet voucher-print-area mx-auto max-w-[8.5in] bg-white p-6 text-[12px] text-black shadow print:p-0 ${usesFinFor36 ? "hidden" : ""}`}>
      <table className="voucher-header w-full border-collapse"><tbody><tr><td className="border p-2 text-center"><img className="mx-auto h-10" src="/LOGO-CDAG.png" alt="CDAG" /></td><td className="border p-2 text-center font-bold">FORMULARIO<br />VALE DE ENTREGA DE BIENES O INSUMOS PARA INSTALACIONES DEPORTIVAS</td></tr></tbody></table>
      <table className="voucher-meta w-full border-collapse"><colgroup><col className="w-[29%]" /><col className="w-[16%]" /><col className="w-[13%]" /><col className="w-[26%]" /><col className="w-[16%]" /></colgroup><tbody><tr>{[["Del proceso:", "Uso de Instalaciones Deportivas de CDAG"], ["Código:", "SGN-FOR-13"], ["Versión:", "2"], ["Fecha de aprobación:", "30/10/2026"], ["Página:", "1 de 1"]].map(([label, value]) => <td key={label} className="border p-1"><strong>{label}</strong> {value}</td>)}</tr></tbody></table>
      <div className="mt-5 flex justify-between"><div><strong>LUGAR Y FECHA</strong><p>{voucher.sourceFacilityName}, {printDate}</p></div><div><strong>VALE NO.</strong><p className="font-bold">{voucher.correlation}</p></div></div>
      <div className="mt-4 border bg-[#d9e4f5] p-1 font-bold">DESCRIPCIÓN DE LA ENTREGA</div>
      <table className="voucher-items mt-2 w-full border-collapse"><thead className="print:table-header-group"><tr><th className="border p-1">No.</th><th className="border p-1 text-left">INSUMO O BIEN</th><th className="border p-1">CANTIDAD</th></tr></thead><tbody>{assets.map((asset, index) => <tr key={asset.assetId} className="break-inside-avoid"><td className="border p-1 text-center">{index + 1}</td><td className="border p-1 break-words">{asset.description}. Número de inventario: {asset.inventoryNumber || ""}. Número de serie: {asset.serialNumber || ""}. Valor: {formatInventoryCurrency(asset.value)}</td><td className="border p-1 text-center">1</td></tr>)}<tr><td colSpan={3} className="border p-1 text-center">-------- ULTIMA LÍNEA --------</td></tr></tbody></table>
      <div className="voucher-signatures mt-12 grid grid-cols-2 gap-12 text-center"><Signature label="FIRMA DE QUIEN ENTREGA" /><Signature label="FIRMA DE QUIEN RECIBE" /></div>
      <div className="mt-5 grid grid-cols-2 gap-12"><Party name={voucher.sourceResponsibleName} job={voucher.sourceJobTitle} facility={voucher.sourceFacilityName} label="UNIDAD ADMINISTRATIVA" /><Party name={voucher.destinationResponsibleName} job={voucher.destinationJobTitle} facility={voucher.destinationFacilityName} label="LUGAR E INSTALACIÓN" /></div>
      <div className="mt-6"><strong>OBSERVACIONES:</strong><p className="min-h-6 border-b">{voucher.observations ?? ""}</p></div>
    </main>
    {usesFinFor36 && <FinFor36VoucherPrint voucher={voucher} assets={assets} />}
    <VoucherEmailDialog open={emailDialogOpen} voucher={voucher} onOpenChange={setEmailDialogOpen} onSent={() => { toast.success(voucher.status === "trasladado" ? "Vale reenviado por correo" : "Vale enviado y traslado registrado"); void queryClient.invalidateQueries({ queryKey: inventoryKeys.all }); void detailQuery.refetch(); }} />
  </>;
};

const Signature = ({ label }: { label: string }) => <div className="border-t pt-1">{label}</div>;
const Party = ({ name, job, facility, label }: { name: string; job: string | null; facility: string; label: string }) => <div className="space-y-2"><p><strong>NOMBRE:</strong><br />{name}</p><p><strong>PUESTO:</strong><br />{job ?? ""}</p><p><strong>{label}:</strong><br />{facility}</p></div>;

export default InventoryVoucherPrintPage;

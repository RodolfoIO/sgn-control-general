import { Button } from "@/components/ui/button";
import { formatInventoryCurrency } from "@/features/inventory/format";
import { useInventoryVoucherDetailQuery } from "@/queries/inventory/useInventoryQuery";
import { ArrowLeft, Printer } from "lucide-react";
import { Link, useParams } from "react-router";
import { InventoryErrorState, InventoryLoadingState } from "../components/InventoryPageState";

const InventoryVoucherPrintPage = () => {
  const { id = "" } = useParams();
  const detailQuery = useInventoryVoucherDetailQuery(id);
  if (detailQuery.isLoading) return <InventoryLoadingState />;
  if (detailQuery.isError || !detailQuery.data) return <InventoryErrorState message="No fue posible cargar el vale." onRetry={() => void detailQuery.refetch()} />;
  const { voucher, assets } = detailQuery.data;
  if (!voucher.transferDate) return <div className="space-y-4"><Button asChild variant="ghost"><Link to="/home/inventario/vales"><ArrowLeft className="h-4 w-4" /> Volver a vales</Link></Button><p className="rounded-lg border p-5">El vale debe confirmarse antes de imprimirse.</p></div>;
  const printDate = voucher.transferDate.split("-").reverse().join("/");
  return <><style>{`@page { size: Letter portrait; margin: 0; }
    .voucher-sheet thead { display: table-header-group; }
    .voucher-sheet tr, .voucher-signatures { break-inside: avoid; page-break-inside: avoid; }
    @media print {
      html, body { margin: 0 !important; padding: 0 !important; }
      body * { visibility: hidden; }
      .voucher-sheet, .voucher-sheet * { visibility: visible; }
      .voucher-controls { display: none !important; }
      .voucher-sheet { position: absolute; left: 0; top: 0; box-sizing: border-box; width: 100%; max-width: none !important; margin: 0 !important; padding: 12mm !important; box-shadow: none !important; }
    }`}</style>
    <div className="voucher-controls mx-auto mb-4 flex max-w-[8.5in] justify-between"><Button asChild variant="ghost"><Link to="/home/inventario/vales"><ArrowLeft className="h-4 w-4" /> Volver</Link></Button><Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimir</Button></div>
    <main className="voucher-sheet mx-auto max-w-[8.5in] bg-white p-6 text-[12px] text-black shadow print:p-0">
      <table className="w-full border-collapse"><tbody><tr><td className="w-1/5 border p-2 text-center"><img className="mx-auto h-10" src="/LOGO-CDAG.png" alt="CDAG" /></td><td className="border p-2 text-center font-bold">FORMULARIO<br />VALE DE ENTREGA DE BIENES O INSUMOS PARA INSTALACIONES DEPORTIVAS</td></tr></tbody></table>
      <table className="w-full border-collapse text-[10px]"><tbody><tr>{[["Del proceso:", "Instalaciones Deportivas"], ["Código:", "SGN-FOR-13"], ["Versión:", "1"], ["Fecha de aprobación:", "18/07/2016"], ["Página:", "1 de 1"]].map(([label, value]) => <td key={label} className="border p-1"><strong>{label}</strong> {value}</td>)}</tr></tbody></table>
      <div className="mt-5 flex justify-between"><div><strong>LUGAR Y FECHA</strong><p>{voucher.sourceFacilityName}, {printDate}</p></div><div><strong>VALE NO.</strong><p className="font-bold">{voucher.correlation}</p></div></div>
      <div className="mt-4 border bg-[#d9e4f5] p-1 font-bold">DESCRIPCIÓN DE LA ENTREGA</div>
      <table className="mt-2 w-full border-collapse"><thead className="print:table-header-group"><tr><th className="border p-1">No.</th><th className="border p-1 text-left">INSUMO O BIEN</th><th className="border p-1">CANTIDAD</th></tr></thead><tbody>{assets.map((asset, index) => <tr key={asset.assetId} className="break-inside-avoid"><td className="border p-1 text-center">{index + 1}</td><td className="border p-1 break-words">{asset.description}. Número de inventario: {asset.inventoryNumber || ""}. Número de serie: {asset.serialNumber || ""}. Valor: {formatInventoryCurrency(asset.value)}</td><td className="border p-1 text-center">1</td></tr>)}<tr><td colSpan={3} className="border p-1 text-center">-------- ULTIMA LÍNEA --------</td></tr></tbody></table>
      <div className="voucher-signatures mt-12 grid grid-cols-2 gap-12 text-center"><Signature label="FIRMA DE QUIEN ENTREGA" /><Signature label="FIRMA DE QUIEN RECIBE" /></div>
      <div className="mt-5 grid grid-cols-2 gap-12"><Party name={voucher.sourceResponsibleName} job={voucher.sourceJobTitle} facility={voucher.sourceFacilityName} label="UNIDAD ADMINISTRATIVA" /><Party name={voucher.destinationResponsibleName} job={voucher.destinationJobTitle} facility={voucher.destinationFacilityName} label="LUGAR E INSTALACIÓN" /></div>
      <div className="mt-6"><strong>OBSERVACIONES:</strong><p className="min-h-6 border-b">{voucher.observations ?? ""}</p></div>
    </main>
  </>;
};

const Signature = ({ label }: { label: string }) => <div className="border-t pt-1">{label}</div>;
const Party = ({ name, job, facility, label }: { name: string; job: string | null; facility: string; label: string }) => <div className="space-y-2"><p><strong>NOMBRE:</strong><br />{name}</p><p><strong>PUESTO:</strong><br />{job ?? ""}</p><p><strong>{label}:</strong><br />{facility}</p></div>;

export default InventoryVoucherPrintPage;

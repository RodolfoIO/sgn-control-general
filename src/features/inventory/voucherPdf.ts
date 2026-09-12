import { formatInventoryCurrency } from "@/features/inventory/format";
import type { InventoryVoucherDetail } from "@/interfaces/inventory/inventory.interface";
import { jsPDF } from "jspdf";

const pageWidth = 216;
const margin = 12;
const contentWidth = pageWidth - margin * 2;

const getLogo = async () => {
  const response = await fetch("/LOGO-CDAG-MARGEN-CUADRADO.jpg");
  if (!response.ok) throw new Error("No fue posible cargar el logotipo institucional para el PDF.");
  const blob = await response.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No fue posible preparar el logotipo institucional."));
    reader.readAsDataURL(blob);
  });
};

const drawText = (pdf: jsPDF, value: string | string[], x: number, y: number, options: { size?: number; bold?: boolean; align?: "left" | "center" | "right" } = {}) => {
  pdf.setFont("helvetica", options.bold ? "bold" : "normal");
  pdf.setFontSize(options.size ?? 9);
  pdf.setTextColor(0, 0, 0);
  pdf.text(value, x, y, { align: options.align ?? "left" });
};

const drawFrame = (pdf: jsPDF, x: number, y: number, width: number, height: number, fill?: [number, number, number]) => {
  pdf.setDrawColor(0, 0, 0);
  pdf.setLineWidth(0.25);
  if (fill) { pdf.setFillColor(...fill); pdf.rect(x, y, width, height, "FD"); } else pdf.rect(x, y, width, height, "S");
};

const drawHeader = (pdf: jsPDF, logo: string, correlation: string, dateLine: string) => {
  drawFrame(pdf, margin, 12, 40, 24);
  drawFrame(pdf, margin + 40, 12, contentWidth - 40, 24);
  pdf.addImage(logo, "JPEG", 24, 14, 15, 19);
  drawText(pdf, "FORMULARIO", 118, 20, { size: 9, bold: true, align: "center" });
  drawText(pdf, "VALE DE ENTREGA DE BIENES O INSUMOS PARA INSTALACIONES DEPORTIVAS", 118, 26, { size: 7.5, bold: true, align: "center" });
  const meta = [["Del proceso:", "Instalaciones Deportivas"], ["Código:", "SGN-FOR-13"], ["Versión:", "1"], ["Fecha de aprobación:", "18/07/2016"], ["Página:", "1 de 1"]];
  const widths = [48, 30, 23, 48, 31];
  let x = margin;
  meta.forEach(([label, value], index) => { drawFrame(pdf, x, 36, widths[index], 9); drawText(pdf, label, x + 1.5, 40, { size: 5.5, bold: true }); drawText(pdf, value, x + 1.5, 44, { size: 5.5 }); x += widths[index]; });
  drawText(pdf, "LUGAR Y FECHA", margin, 55, { size: 7, bold: true });
  drawText(pdf, dateLine, margin, 60, { size: 7 });
  drawText(pdf, "VALE NO.", pageWidth - margin, 55, { size: 7, bold: true, align: "right" });
  drawText(pdf, correlation, pageWidth - margin, 60, { size: 8, bold: true, align: "right" });
  drawFrame(pdf, margin, 66, contentWidth, 7, [217, 228, 245]);
  drawText(pdf, "DESCRIPCIÓN DE LA ENTREGA", margin + 2, 71, { size: 7, bold: true });
};

export const generateInventoryVoucherPdf = async (detail: InventoryVoucherDetail) => {
  const { voucher, assets } = detail;
  const date = voucher.transferDate ? voucher.transferDate.split("-").reverse().join("/") : new Intl.DateTimeFormat("es-GT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Guatemala" }).format(new Date());
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter", compress: true });
  const logo = await getLogo();
  let y = 76;
  const drawPage = () => { drawHeader(pdf, logo, voucher.correlation, `${voucher.sourceFacilityName}, ${date}`); y = 76; drawFrame(pdf, margin, y, contentWidth, 7, [217, 228, 245]); pdf.line(margin + 12, y, margin + 12, y + 7); pdf.line(pageWidth - margin - 30, y, pageWidth - margin - 30, y + 7); drawText(pdf, "No.", margin + 6, y + 4.7, { size: 7, bold: true, align: "center" }); drawText(pdf, "INSUMO O BIEN", margin + 14, y + 4.7, { size: 7, bold: true }); drawText(pdf, "CANTIDAD", pageWidth - margin - 15, y + 4.7, { size: 7, bold: true, align: "center" }); y += 7; };
  drawPage();
  assets.forEach((asset, index) => {
    const lines = pdf.splitTextToSize(`${asset.description}. Número de inventario: ${asset.inventoryNumber || ""}. Número de serie: ${asset.serialNumber || ""}. Valor: ${formatInventoryCurrency(asset.value)}`, contentWidth - 46) as string[];
    const height = Math.max(12, lines.length * 4 + 5);
    if (y + height > 207) { pdf.addPage(); drawPage(); }
    drawFrame(pdf, margin, y, contentWidth, height);
    pdf.line(margin + 12, y, margin + 12, y + height); pdf.line(pageWidth - margin - 30, y, pageWidth - margin - 30, y + height);
    drawText(pdf, String(index + 1), margin + 6, y + height / 2 + 1.5, { size: 7, align: "center" });
    drawText(pdf, lines, margin + 14, y + 4, { size: 7 });
    drawText(pdf, "1", pageWidth - margin - 15, y + height / 2 + 1.5, { size: 7, align: "center" });
    y += height;
  });
  drawFrame(pdf, margin, y, contentWidth, 7); drawText(pdf, "-------- ULTIMA LÍNEA --------", pageWidth / 2, y + 4.7, { size: 7, align: "center" });
  const signatureY = Math.max(y + 30, 143);
  pdf.line(margin + 10, signatureY, 101, signatureY); pdf.line(115, signatureY, pageWidth - margin - 10, signatureY);
  drawText(pdf, "FIRMA DE QUIEN ENTREGA", 56, signatureY + 4, { size: 7, align: "center" }); drawText(pdf, "FIRMA DE QUIEN RECIBE", 160, signatureY + 4, { size: 7, align: "center" });
  const party = (x: number, values: [string, string][]) => values.forEach(([label, value], index) => { const top = signatureY + 17 + index * 13; drawText(pdf, label, x, top, { size: 7, bold: true }); drawText(pdf, pdf.splitTextToSize(value, 82) as string[], x, top + 4, { size: 7 }); });
  party(margin, [["NOMBRE:", voucher.sourceResponsibleName], ["PUESTO:", voucher.sourceJobTitle ?? ""], ["UNIDAD ADMINISTRATIVA:", voucher.sourceFacilityName]]);
  party(115, [["NOMBRE:", voucher.destinationResponsibleName], ["PUESTO:", voucher.destinationJobTitle ?? ""], ["LUGAR E INSTALACIÓN:", voucher.destinationFacilityName]]);
  drawText(pdf, "OBSERVACIONES:", margin, 247, { size: 7, bold: true }); pdf.line(margin, 254, pageWidth - margin, 254); drawText(pdf, pdf.splitTextToSize(voucher.observations ?? "", contentWidth) as string[], margin, 252, { size: 7 });
  return { base64: pdf.output("datauristring").split(",")[1], fileName: `vale-${voucher.correlation}.pdf` };
};

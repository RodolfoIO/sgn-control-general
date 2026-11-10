import { formatInventoryCurrency } from "@/features/inventory/format";
import { generateFinFor36VoucherPdf } from "@/features/inventory/finFor36VoucherPdf";
import { usesFinFor36Document } from "@/features/inventory/voucherDocument";
import type { InventoryVoucherDetail } from "@/interfaces/inventory/inventory.interface";
import { jsPDF } from "jspdf";

const pageWidth = 215.9;
const pageHeight = 279.4;
const margin = 12;
const contentWidth = pageWidth - margin * 2;
const bodyFontSize = 9;
const lineHeight = 4;
const cellPadding = 1.06;
const numberColumnWidth = 11.64;
const quantityColumnWidth = 27.52;

const getLogo = async () => {
  const response = await fetch("/LOGO-CDAG-MARGEN-CUADRADO.jpg");
  if (!response.ok)
    throw new Error(
      "No fue posible cargar el logotipo institucional para el PDF.",
    );
  const blob = await response.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () =>
      reject(new Error("No fue posible preparar el logotipo institucional."));
    reader.readAsDataURL(blob);
  });
};

const drawText = (
  pdf: jsPDF,
  value: string | string[],
  x: number,
  y: number,
  options: {
    size?: number;
    bold?: boolean;
    align?: "left" | "center" | "right";
  } = {},
) => {
  pdf.setFont("helvetica", options.bold ? "bold" : "normal");
  pdf.setFontSize(options.size ?? 9);
  pdf.setTextColor(0, 0, 0);
  pdf.text(value, x, y, { align: options.align ?? "left" });
};

const drawFrame = (
  pdf: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  fill?: [number, number, number],
) => {
  pdf.setDrawColor(0, 0, 0);
  pdf.setLineWidth(0.25);
  if (fill) {
    pdf.setFillColor(...fill);
    pdf.rect(x, y, width, height, "FD");
  } else pdf.rect(x, y, width, height, "S");
};

const drawHeader = (
  pdf: jsPDF,
  logo: string,
  correlation: string,
  dateLine: string,
) => {
  const headerHeight = 15;
  const logoColumnWidth = contentWidth * 0.2;
  const titleCenter =
    margin + logoColumnWidth + (contentWidth - logoColumnWidth) / 2;

  drawFrame(pdf, margin, margin, logoColumnWidth, headerHeight);
  drawFrame(
    pdf,
    margin + logoColumnWidth,
    margin,
    contentWidth - logoColumnWidth,
    headerHeight,
  );
  pdf.addImage(
    logo,
    "JPEG",
    margin + logoColumnWidth / 2 - 4.2,
    margin + 2.2,
    8.4,
    10.6,
  );
  drawText(pdf, "FORMULARIO", titleCenter, margin + 5.6, {
    size: bodyFontSize,
    bold: true,
    align: "center",
  });
  drawText(
    pdf,
    "VALE DE ENTREGA DE BIENES O INSUMOS PARA INSTALACIONES DEPORTIVAS",
    titleCenter,
    margin + 10.3,
    { size: bodyFontSize, bold: true, align: "center" },
  );
  const meta = [
    ["Del proceso:", "Uso de Instalaciones Deportivas de CDAG"],
    ["Código:", "SGN-FOR-13"],
    ["Versión:", "2"],
    ["Fecha de aprobación:", "30/10/2026"],
    ["Página:", "1 de 1"],
  ];
  const widths = [0.29, 0.16, 0.13, 0.26, 0.16].map(
    (ratio) => contentWidth * ratio,
  );
  const metaY = margin + headerHeight;
  const metaHeight = 5.5;
  let x = margin;
  meta.forEach(([label, value], index) => {
    drawFrame(pdf, x, metaY, widths[index], metaHeight);
    drawText(pdf, label, x + cellPadding, metaY + 3.6, { size: 6, bold: true });
    const labelWidth = pdf.getTextWidth(`${label} `);
    drawText(pdf, value, x + cellPadding + labelWidth, metaY + 3.6, {
      size: 6,
    });
    x += widths[index];
  });

  const detailsY = metaY + metaHeight + 5.3;
  drawText(pdf, "LUGAR Y FECHA", margin, detailsY + 3, {
    size: bodyFontSize,
    bold: true,
  });
  drawText(pdf, dateLine, margin, detailsY + 7, { size: bodyFontSize });
  drawText(pdf, "VALE NO.", pageWidth - margin, detailsY + 3, {
    size: bodyFontSize,
    bold: true,
    align: "right",
  });
  drawText(pdf, correlation, pageWidth - margin, detailsY + 7, {
    size: bodyFontSize,
    bold: true,
    align: "right",
  });

  const descriptionY = detailsY + 11.2;
  drawFrame(pdf, margin, descriptionY, contentWidth, 6.1, [217, 228, 245]);
  drawText(
    pdf,
    "DESCRIPCIÓN DE LA ENTREGA",
    margin + cellPadding,
    descriptionY + 4.1,
    { size: bodyFontSize, bold: true },
  );

  return descriptionY + 8.2;
};

export const generateLegacyInventoryVoucherPdf = async (
  detail: InventoryVoucherDetail,
) => {
  const { voucher, assets } = detail;
  const date = voucher.transferDate
    ? voucher.transferDate.split("-").reverse().join("/")
    : new Intl.DateTimeFormat("es-GT", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "America/Guatemala",
      }).format(new Date());
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "letter",
    compress: true,
  });
  const logo = await getLogo();
  let y = 0;
  const drawItemsHeader = () => {
    const height = 6.1;
    drawFrame(pdf, margin, y, contentWidth, height);
    pdf.line(
      margin + numberColumnWidth,
      y,
      margin + numberColumnWidth,
      y + height,
    );
    pdf.line(
      pageWidth - margin - quantityColumnWidth,
      y,
      pageWidth - margin - quantityColumnWidth,
      y + height,
    );
    drawText(pdf, "No.", margin + numberColumnWidth / 2, y + 4.1, {
      size: bodyFontSize,
      bold: true,
      align: "center",
    });
    drawText(
      pdf,
      "INSUMO O BIEN",
      margin + numberColumnWidth + cellPadding,
      y + 4.1,
      { size: bodyFontSize, bold: true },
    );
    drawText(
      pdf,
      "CANTIDAD",
      pageWidth - margin - quantityColumnWidth / 2,
      y + 4.1,
      { size: bodyFontSize, bold: true, align: "center" },
    );
    y += height;
  };
  const drawPage = () => {
    y = drawHeader(
      pdf,
      logo,
      voucher.correlation,
      `${voucher.sourceFacilityName}, ${date}`,
    );
    drawItemsHeader();
  };
  drawPage();
  assets.forEach((asset, index) => {
    const descriptionWidth =
      contentWidth - numberColumnWidth - quantityColumnWidth - cellPadding * 2;
    const lines = pdf.splitTextToSize(
      `${asset.description}. Número de inventario: ${asset.inventoryNumber || ""}. Número de serie: ${asset.serialNumber || ""}. Valor: ${formatInventoryCurrency(asset.value)}`,
      descriptionWidth,
    ) as string[];
    const height = Math.max(6.1, lines.length * lineHeight + cellPadding * 2);
    if (y + height > pageHeight - margin) {
      pdf.addPage();
      drawPage();
    }
    drawFrame(pdf, margin, y, contentWidth, height);
    pdf.line(
      margin + numberColumnWidth,
      y,
      margin + numberColumnWidth,
      y + height,
    );
    pdf.line(
      pageWidth - margin - quantityColumnWidth,
      y,
      pageWidth - margin - quantityColumnWidth,
      y + height,
    );
    drawText(
      pdf,
      String(index + 1),
      margin + numberColumnWidth / 2,
      y + height / 2 + 1.5,
      { size: bodyFontSize, align: "center" },
    );
    drawText(
      pdf,
      lines,
      margin + numberColumnWidth + cellPadding,
      y + cellPadding + 3,
      { size: bodyFontSize },
    );
    drawText(
      pdf,
      "1",
      pageWidth - margin - quantityColumnWidth / 2,
      y + height / 2 + 1.5,
      { size: bodyFontSize, align: "center" },
    );
    y += height;
  });
  const footerHeight = 75.5;
  if (y + footerHeight > pageHeight - margin) {
    pdf.addPage();
    drawPage();
  }
  drawFrame(pdf, margin, y, contentWidth, 6.1);
  drawText(pdf, "-------- ULTIMA LÍNEA --------", pageWidth / 2, y + 4.1, {
    size: bodyFontSize,
    align: "center",
  });
  const signatureY = y + 18.8;
  pdf.line(margin + 10, signatureY, 101, signatureY);
  pdf.line(115, signatureY, pageWidth - margin - 10, signatureY);
  drawText(pdf, "FIRMA DE QUIEN ENTREGA", 56, signatureY + 4, {
    size: bodyFontSize,
    align: "center",
  });
  drawText(pdf, "FIRMA DE QUIEN RECIBE", 160, signatureY + 4, {
    size: bodyFontSize,
    align: "center",
  });
  const party = (x: number, values: [string, string][]) =>
    values.forEach(([label, value], index) => {
      const top = signatureY + 9.3 + index * 12;
      drawText(pdf, label, x, top, { size: bodyFontSize, bold: true });
      drawText(pdf, pdf.splitTextToSize(value, 82) as string[], x, top + 4, {
        size: bodyFontSize,
      });
    });
  party(margin, [
    ["NOMBRE:", voucher.sourceResponsibleName],
    ["PUESTO:", voucher.sourceJobTitle ?? ""],
    ["UNIDAD ADMINISTRATIVA:", voucher.sourceFacilityName],
  ]);
  party(115, [
    ["NOMBRE:", voucher.destinationResponsibleName],
    ["PUESTO:", voucher.destinationJobTitle ?? ""],
    ["LUGAR E INSTALACIÓN:", voucher.destinationFacilityName],
  ]);
  const observationsY = signatureY + 50.6;
  drawText(pdf, "OBSERVACIONES:", margin, observationsY, {
    size: bodyFontSize,
    bold: true,
  });
  drawText(
    pdf,
    pdf.splitTextToSize(voucher.observations ?? "", contentWidth) as string[],
    margin,
    observationsY + 4,
    { size: bodyFontSize },
  );
  pdf.line(
    margin,
    observationsY + 6.4,
    pageWidth - margin,
    observationsY + 6.4,
  );
  return {
    base64: pdf.output("datauristring").split(",")[1],
    fileName: `vale-${voucher.correlation}.pdf`,
  };
};

export const generateInventoryVoucherPdf = async (
  detail: InventoryVoucherDetail,
) =>
  usesFinFor36Document(detail.voucher)
    ? generateFinFor36VoucherPdf(detail)
    : generateLegacyInventoryVoucherPdf(detail);

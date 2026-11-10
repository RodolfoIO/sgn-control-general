import {
  formatFinFor36Amount,
  formatFinFor36Organization,
  formatVoucherDocumentDate,
  getVoucherDocumentDate,
  SUBGERENCIA_GESTION_NACIONAL,
} from "@/features/inventory/voucherDocument";
import type {
  InventoryVoucherAsset,
  InventoryVoucherDetail,
  InventoryVoucher,
} from "@/interfaces/inventory/inventory.interface";
import { jsPDF } from "jspdf";

type Rgb = [number, number, number];

const pageWidth = 215.9;
const pageHeight = 355.6;
const printScale = 0.65;
const pointToMm = 25.4 / 72;
const excelUnitToMm = (7 / 96) * 25.4 * printScale;
const columnWidths = [
  15.6640625,
  26.44140625,
  27.88671875,
  27.6640625,
  20.5546875,
  14.109375,
  13,
].map((width) => width * excelUnitToMm);
const contentWidth = columnWidths.reduce((total, width) => total + width, 0);
const left = (pageWidth - contentWidth) / 2;
const top = 0.27559055118110237 * 25.4;
const bottom = 0.5118110236220472 * 25.4;
const bodyFontSize = 12 * printScale;
const headerFontSize = 14 * printScale;
const controlFontSize = 9 * printScale;
const operatorFontSize = 8.2 * printScale;
const noteFontSize = 8 * printScale;
const cellPadding = 1.1;
const lineWidth = 0.2;
const finFor36FieldFill: Rgb = [183, 222, 232];
const finFor36EntryColor: Rgb = [255, 0, 0];

const rowHeight = (points: number) => points * printScale * pointToMm;
type PageNumberCell = {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

const columnX = (index: number) =>
  left + columnWidths.slice(0, index).reduce((total, width) => total + width, 0);

const spanWidth = (start: number, end: number) =>
  columnWidths.slice(start, end + 1).reduce((total, width) => total + width, 0);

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

const drawCell = (
  pdf: jsPDF,
  {
    x,
    y,
    width,
    height,
    value = "",
    size = bodyFontSize,
    bold = false,
    align = "left",
    verticalAlign = "middle",
    fill,
    textColor,
    padding = cellPadding,
    border = true,
  }: {
    x: number;
    y: number;
    width: number;
    height: number;
    value?: string;
    size?: number;
    bold?: boolean;
    align?: "left" | "center" | "right";
    verticalAlign?: "top" | "middle" | "bottom";
    fill?: Rgb;
    textColor?: Rgb;
    padding?: number;
    border?: boolean;
  },
) => {
  pdf.setDrawColor(0, 0, 0);
  pdf.setLineWidth(lineWidth);
  if (fill) {
    pdf.setFillColor(...fill);
    pdf.rect(x, y, width, height, border ? "FD" : "F");
  } else if (border) {
    pdf.rect(x, y, width, height, "S");
  }

  if (!value) return;

  pdf.setFont("helvetica", bold ? "bold" : "normal");
  pdf.setFontSize(size);
  const resolvedTextColor: Rgb = textColor ?? [0, 0, 0];
  pdf.setTextColor(...resolvedTextColor);
  const maxWidth = Math.max(1, width - padding * 2);
  const lines = value
    .split("\n")
    .flatMap((line) => pdf.splitTextToSize(line, maxWidth) as string[]);
  const lineHeightMm = size * pointToMm * 1.16;
  const textBlockHeight = lines.length * lineHeightMm;
  const textBlockTop =
    verticalAlign === "bottom"
      ? y + height - textBlockHeight - padding
      : verticalAlign === "top"
        ? y + padding
        : y + Math.max(0, (height - textBlockHeight) / 2);
  const firstBaseline =
    textBlockTop + size * pointToMm * 0.82;
  const textX =
    align === "center"
      ? x + width / 2
      : align === "right"
        ? x + width - padding
        : x + padding;
  pdf.text(lines, textX, firstBaseline, { align });
};

const drawCenteredLines = (
  pdf: jsPDF,
  lines: string[],
  x: number,
  y: number,
  width: number,
  height: number,
  size: number,
) => {
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(size);
  pdf.setTextColor(0, 0, 0);
  const lineHeightMm = size * pointToMm * 1.25;
  const firstBaseline =
    y + height / 2 - ((lines.length - 1) * lineHeightMm) / 2 + size * pointToMm * 0.3;
  pdf.text(lines, x + width / 2, firstBaseline, { align: "center" });
};

const drawVoucherHeader = (
  pdf: jsPDF,
  logo: string,
  detail: InventoryVoucherDetail,
  pageNumberCells: PageNumberCell[],
) => {
  const { voucher } = detail;
  const documentDate = formatVoucherDocumentDate(
    getVoucherDocumentDate(voucher),
  );
  const row1 = rowHeight(60.75);
  const rows2To4 = rowHeight(30) + rowHeight(16.5) + rowHeight(18.75);
  const logoHeight = row1 + rows2To4;
  const titleColumnX = columnX(1);
  const titleColumnWidth = spanWidth(1, 6);

  drawCell(pdf, {
    x: left,
    y: top,
    width: columnWidths[0],
    height: logoHeight,
  });
  const image = pdf.getImageProperties(logo);
  const maxImageWidth = columnWidths[0] - 2.4;
  const maxImageHeight = logoHeight - 2.4;
  const ratio = Math.min(
    maxImageWidth / image.width,
    maxImageHeight / image.height,
  );
  const imageWidth = image.width * ratio;
  const imageHeight = image.height * ratio;
  pdf.addImage(
    logo,
    "JPEG",
    left + (columnWidths[0] - imageWidth) / 2,
    top + (logoHeight - imageHeight) / 2,
    imageWidth,
    imageHeight,
  );

  drawCell(pdf, {
    x: titleColumnX,
    y: top,
    width: titleColumnWidth,
    height: row1,
  });
  drawCenteredLines(
    pdf,
    ["Formulario", "Vale de traslado definitivo de bienes"],
    titleColumnX,
    top,
    titleColumnWidth,
    row1,
    headerFontSize,
  );

  const metaY = top + row1;
  drawCell(pdf, {
    x: columnX(1),
    y: metaY,
    width: spanWidth(1, 2),
    height: rows2To4,
    value:
      "Del procedimiento: Registro, carga en sistema y entrega de bienes muebles, por la Coordinación de Bienes Muebles de Activos Fijos",
    align: "center",
  });
  drawCell(pdf, {
    x: columnX(3),
    y: metaY,
    width: columnWidths[3],
    height: rows2To4,
    value: "Código: FIN-FOR-36",
    align: "center",
  });
  drawCell(pdf, {
    x: columnX(4),
    y: metaY,
    width: columnWidths[4],
    height: rows2To4,
    value: "Versión: 01",
    align: "center",
  });
  drawCell(pdf, {
    x: columnX(5),
    y: metaY,
    width: columnWidths[5],
    height: rows2To4,
    value: "Fecha de aprobación:\n30/10/2026",
    align: "center",
  });
  const pageX = columnX(6);
  const pageCell = {
    x: pageX,
    y: metaY,
    width: columnWidths[6],
    height: rows2To4,
  };
  drawCell(pdf, {
    ...pageCell,
    value: "Pagina 1",
    align: "center",
  });
  pageNumberCells.push({
    page: pdf.getNumberOfPages(),
    ...pageCell,
  });

  let y = metaY + rows2To4;
  const dateRowHeight = rowHeight(15) + rowHeight(15);
  drawCell(pdf, {
    x: columnX(0),
    y,
    width: columnWidths[0],
    height: dateRowHeight,
    value: "No. CORRELATIVO\nDE LA UNIDAD\nADMINISTRATIVA",
    size: 4.6,
    bold: false,
    fill: finFor36FieldFill,
  });
  drawCell(pdf, {
    x: columnX(1),
    y,
    width: spanWidth(1, 2),
    height: dateRowHeight,
    value: voucher.correlation,
    align: "center",
  });
  drawCell(pdf, {
    x: columnX(3),
    y,
    width: columnWidths[3],
    height: dateRowHeight,
    value: "FECHA DE SOLICITUD",
    align: "center",
    fill: finFor36FieldFill,
  });
  drawCell(pdf, {
    x: columnX(4),
    y,
    width: spanWidth(4, 6),
    height: dateRowHeight,
    value: documentDate,
    align: "center",
  });
  y += dateRowHeight;

  const detailRow = (
    height: number,
    label: string,
    value: string,
  ) => {
    drawCell(pdf, {
      x: columnX(0),
      y,
      width: spanWidth(0, 1),
      height,
      value: label,
      fill: finFor36FieldFill,
    });
    drawCell(pdf, {
      x: columnX(2),
      y,
      width: spanWidth(2, 6),
      height,
      value,
    });
    y += height;
  };

  detailRow(
    rowHeight(30.75),
    "ORGANO O UNIDAD ADMINISTRATIVA",
    SUBGERENCIA_GESTION_NACIONAL,
  );
  detailRow(
    rowHeight(36.75),
    "NOMBRE COMPLETO DE LA PERSONA QUE TRASLADA EL BIEN:",
    voucher.sourceResponsibleName,
  );
  detailRow(
    rowHeight(29.25),
    "CARGO QUE DESEMPEÑA:",
    voucher.sourceJobTitle ?? "",
  );
  detailRow(
    rowHeight(36.75),
    "DIRECCIÓN O SECCIÓN A LA QUE PERTENECE:",
    formatFinFor36Organization(
      voucher.sourceFacilityName,
      voucher.sourceRegion,
    ),
  );
  drawCell(pdf, {
    x: left,
    y,
    width: contentWidth,
    height: rowHeight(15.75),
  });
  y += rowHeight(15.75);

  detailRow(
    rowHeight(36.75),
    "NOMBRE COMPLETO DE LA PERSONA QUE RECIBE EL BIEN:",
    voucher.destinationResponsibleName,
  );
  detailRow(
    rowHeight(36.75),
    "CARGO QUE DESEMPEÑA LA PERSONA",
    voucher.destinationJobTitle ?? "",
  );
  detailRow(
    rowHeight(36.75),
    "DIRECCIÓN O SECCIÓN A LA QUE PERTENECE:",
    formatFinFor36Organization(
      voucher.destinationFacilityName,
      voucher.destinationRegion,
    ),
  );
  drawCell(pdf, {
    x: left,
    y,
    width: contentWidth,
    height: rowHeight(13.5),
  });
  y += rowHeight(13.5);

  const itemsHeaderHeight = rowHeight(51.75);
  drawCell(pdf, {
    x: columnX(0),
    y,
    width: columnWidths[0],
    height: itemsHeaderHeight,
    value: "CANTIDAD",
    align: "center",
    fill: finFor36FieldFill,
  });
  drawCell(pdf, {
    x: columnX(1),
    y,
    width: columnWidths[1],
    height: itemsHeaderHeight,
    value: "CODIGO DE INVENTARIO",
    align: "center",
    fill: finFor36FieldFill,
  });
  drawCell(pdf, {
    x: columnX(2),
    y,
    width: spanWidth(2, 4),
    height: itemsHeaderHeight,
    value: "DESCRIPCIÓN COMPLETA DEL O LOS BIENES A TRASLADAR",
    align: "center",
    fill: finFor36FieldFill,
  });
  drawCell(pdf, {
    x: columnX(5),
    y,
    width: spanWidth(5, 6),
    height: itemsHeaderHeight,
    value: "VALOR",
    align: "center",
    fill: finFor36FieldFill,
  });

  return y + itemsHeaderHeight;
};

const countLines = (pdf: jsPDF, value: string, width: number, size: number) => {
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(size);
  return value
    ? (pdf.splitTextToSize(value, Math.max(1, width - cellPadding * 2)) as string[])
        .length
    : 1;
};

const measureItemHeight = (pdf: jsPDF, asset: InventoryVoucherAsset) => {
  const descriptionLines = countLines(
    pdf,
    asset.description,
    spanWidth(2, 4),
    bodyFontSize,
  );
  const inventoryLines = countLines(
    pdf,
    asset.inventoryNumber ?? "",
    columnWidths[1],
    bodyFontSize,
  );
  return Math.max(9, Math.max(descriptionLines, inventoryLines) * 3.4 + 2.4);
};

const drawItemRow = (
  pdf: jsPDF,
  asset: InventoryVoucherAsset,
  y: number,
  height: number,
) => {
  drawCell(pdf, {
    x: columnX(0),
    y,
    width: columnWidths[0],
    height,
    value: "1",
    align: "center",
    fill: finFor36FieldFill,
  });
  drawCell(pdf, {
    x: columnX(1),
    y,
    width: columnWidths[1],
    height,
    value: asset.inventoryNumber ?? "",
    textColor: finFor36EntryColor,
  });
  drawCell(pdf, {
    x: columnX(2),
    y,
    width: spanWidth(2, 4),
    height,
    value: asset.description,
    textColor: finFor36EntryColor,
  });
  drawCell(pdf, {
    x: columnX(5),
    y,
    width: spanWidth(5, 6),
    height,
    value: formatFinFor36Amount(asset.value),
    align: "right",
    textColor: finFor36EntryColor,
  });
};

const drawLastLine = (pdf: jsPDF, y: number) => {
  const height = rowHeight(26.25);
  drawCell(pdf, {
    x: columnX(0),
    y,
    width: columnWidths[0],
    height,
    value: "------",
    align: "center",
    fill: finFor36FieldFill,
  });
  drawCell(pdf, {
    x: columnX(1),
    y,
    width: columnWidths[1],
    height,
    value: "-------",
    align: "center",
    textColor: finFor36EntryColor,
  });
  drawCell(pdf, {
    x: columnX(2),
    y,
    width: spanWidth(2, 4),
    height,
    value: "-------------Última línea-------------",
    align: "center",
    textColor: finFor36EntryColor,
  });
  drawCell(pdf, {
    x: columnX(5),
    y,
    width: spanWidth(5, 6),
    height,
    value: "---------",
    align: "center",
    textColor: finFor36EntryColor,
  });
  return height;
};

const drawFooter = (
  pdf: jsPDF,
  startY: number,
  voucher: InventoryVoucher,
) => {
  const lightBlue: Rgb = [217, 234, 247];
  const paleBlue: Rgb = [234, 242, 248];
  const darkBlue: Rgb = [31, 78, 120];
  let y = startY;

  const rows28And29 = rowHeight(6.75) + rowHeight(5.25);
  drawCell(pdf, {
    x: left,
    y,
    width: contentWidth,
    height: rows28And29,
  });
  y += rows28And29;

  const namesHeight = rowHeight(45);
  drawCell(pdf, {
    x: columnX(0),
    y,
    width: spanWidth(0, 2),
    height: namesHeight,
    value: `Nombre de la persona que traslada el bien:\n${voucher.sourceResponsibleName}`,
  });
  drawCell(pdf, {
    x: columnX(3),
    y,
    width: spanWidth(3, 6),
    height: namesHeight,
    value: "Firma de la persona que traslada el bien",
  });
  y += namesHeight;

  const receivesHeight = rowHeight(39);
  drawCell(pdf, {
    x: columnX(0),
    y,
    width: spanWidth(0, 2),
    height: receivesHeight,
    value: `Nombre de la persona que recibe el bien:\n${voucher.destinationResponsibleName}`,
  });
  drawCell(pdf, {
    x: columnX(3),
    y,
    width: spanWidth(3, 6),
    height: receivesHeight,
    value: "Firma de la persona que recibe el bien",
  });
  y += receivesHeight;

  const spacer32 = rowHeight(5.25);
  drawCell(pdf, { x: left, y, width: contentWidth, height: spacer32 });
  y += spacer32;

  const exclusiveHeight = rowHeight(24);
  drawCell(pdf, {
    x: left,
    y,
    width: contentWidth,
    height: exclusiveHeight,
    value:
      "PARA USO EXCLUSIVO DE LA COORDINACIÓN DE BIENES MUEBLES DE ACTIVOS FIJOS",
    bold: true,
    align: "center",
    fill: darkBlue,
    textColor: [255, 255, 255],
  });
  y += exclusiveHeight;

  const controlTitleHeight = rowHeight(20.1);
  drawCell(pdf, {
    x: left,
    y,
    width: contentWidth,
    height: controlTitleHeight,
    value: "CONTROL DE RECEPCIÓN Y ACTUALIZACIÓN DE TARJETA DE RESPONSABILIDAD",
    size: noteFontSize,
    bold: true,
    align: "center",
    fill: lightBlue,
    textColor: darkBlue,
  });
  y += controlTitleHeight;

  const receiptHeight = rowHeight(27.9);
  drawCell(pdf, {
    x: left,
    y,
    width: spanWidth(0, 3),
    height: receiptHeight,
    value: "Fecha de recepción del formulario:",
    size: controlFontSize,
    bold: true,
    fill: paleBlue,
  });
  drawCell(pdf, {
    x: columnX(4),
    y,
    width: spanWidth(4, 6),
    height: receiptHeight,
  });
  y += receiptHeight;

  const cardHeight = rowHeight(27.9);
  drawCell(pdf, {
    x: left,
    y,
    width: spanWidth(0, 3),
    height: cardHeight,
    value:
      "Número de tarjeta de responsabilidad de la persona que traslada:",
    size: controlFontSize,
    bold: true,
    fill: paleBlue,
  });
  drawCell(pdf, {
    x: columnX(4),
    y,
    width: spanWidth(4, 6),
    height: cardHeight,
  });
  y += cardHeight;

  y += rowHeight(9.9);
  const reviewerHeight = rowHeight(30);
  drawCell(pdf, {
    x: left,
    y,
    width: spanWidth(0, 2),
    height: reviewerHeight,
    fill: paleBlue,
  });
  drawCell(pdf, {
    x: columnX(3),
    y,
    width: spanWidth(3, 6),
    height: reviewerHeight,
    value: "Revisado por:",
    size: controlFontSize,
    bold: true,
    align: "center",
    fill: paleBlue,
  });
  y += reviewerHeight;

  const operatorHeight = rowHeight(81);
  drawCell(pdf, {
    x: left,
    y,
    width: spanWidth(0, 2),
    height: operatorHeight,
    value:
      "Operado por: Auxiliar de Bienes Muebles de Activos Fijos\nFirma y sello",
    size: operatorFontSize,
    align: "center",
    verticalAlign: "bottom",
    padding: 0.5,
  });
  drawCell(pdf, {
    x: columnX(3),
    y,
    width: spanWidth(3, 6),
    height: operatorHeight,
    value: "Firma y sello del Coordinador de Bienes Muebles de Activos Fijos",
    size: operatorFontSize,
    align: "center",
    verticalAlign: "bottom",
    padding: 0.5,
  });
};

const footerHeight = () =>
  rowHeight(6.75) +
  rowHeight(5.25) +
  rowHeight(45) +
  rowHeight(39) +
  rowHeight(5.25) +
  rowHeight(24) +
  rowHeight(20.1) +
  rowHeight(27.9) +
  rowHeight(27.9) +
  rowHeight(9.9) +
  rowHeight(30) +
  rowHeight(81);

const addPage = (
  pdf: jsPDF,
  logo: string,
  detail: InventoryVoucherDetail,
  pageNumberCells: PageNumberCell[],
) => {
  pdf.addPage("legal", "portrait");
  return drawVoucherHeader(pdf, logo, detail, pageNumberCells);
};

export const generateFinFor36VoucherPdf = async (
  detail: InventoryVoucherDetail,
) => {
  const { voucher, assets } = detail;
  const logo = await getLogo();
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "legal",
    compress: true,
  });
  const pageNumberCells: PageNumberCell[] = [];
  let y = drawVoucherHeader(pdf, logo, detail, pageNumberCells);

  assets.forEach((asset) => {
    const height = measureItemHeight(pdf, asset);
    if (y + height > pageHeight - bottom) {
      y = addPage(pdf, logo, detail, pageNumberCells);
    }
    drawItemRow(pdf, asset, y, height);
    y += height;
  });

  const lastLineHeight = rowHeight(26.25);
  if (y + lastLineHeight > pageHeight - bottom) {
    y = addPage(pdf, logo, detail, pageNumberCells);
  }
  y += drawLastLine(pdf, y);

  if (y + footerHeight() > pageHeight - bottom) {
    y = addPage(pdf, logo, detail, pageNumberCells);
  }
  drawFooter(pdf, y, voucher);

  const totalPages = pdf.getNumberOfPages();
  pageNumberCells.forEach((cell) => {
    pdf.setPage(cell.page);
    drawCell(pdf, {
      x: cell.x,
      y: cell.y,
      width: cell.width,
      height: cell.height,
      value:
        totalPages === 1 ? "Página 1" : `Página ${cell.page} de ${totalPages}`,
      align: "center",
      fill: [255, 255, 255],
    });
  });

  return {
    base64: pdf.output("datauristring").split(",")[1],
    fileName: `vale-${voucher.correlation}.pdf`,
  };
};

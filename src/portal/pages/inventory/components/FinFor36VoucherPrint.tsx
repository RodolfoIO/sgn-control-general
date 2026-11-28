import {
  formatFinFor36Amount,
  formatFinFor36Organization,
  formatVoucherDocumentDate,
  getVoucherDocumentDate,
  SUBGERENCIA_GESTION_NACIONAL,
} from "@/features/inventory/voucherDocument";
import type {
  InventoryVoucher,
  InventoryVoucherAsset,
} from "@/interfaces/inventory/inventory.interface";
import { useLayoutEffect, useRef, useState } from "react";

interface FinFor36VoucherPrintProps {
  voucher: InventoryVoucher;
  assets: InventoryVoucherAsset[];
}

interface FinFor36Page {
  assets: InventoryVoucherAsset[];
  showFooter: boolean;
  showLastLine: boolean;
}

const columnWidths = ["10.78%", "18.2%", "19.19%", "19.03%", "14.14%", "9.71%", "8.95%"];
const legalPageHeightMm = 355.6;
const pageTopPaddingMm = 7;
const pageBottomSafetyMm = 4;
const rowHeight = (points: number) => `${points * 0.65}pt`;

const FinTableColumns = () => (
  <colgroup>
    {columnWidths.map((width) => (
      <col key={width} style={{ width }} />
    ))}
  </colgroup>
);

const FinHeaderRows = ({
  page,
  totalPages,
  voucher,
}: {
  page: number;
  totalPages: number;
  voucher: InventoryVoucher;
}) => {
  const documentDate = formatVoucherDocumentDate(
    getVoucherDocumentDate(voucher),
  );

  return (
    <>
      <tr style={{ height: rowHeight(60.75) }}>
        <td className="fin-logo-cell" rowSpan={4}>
          <img src="/LOGO-CDAG-MARGEN-CUADRADO.jpg" alt="CDAG" />
        </td>
        <td className="fin-header-title" colSpan={6}>
          Formulario
          <br />
          Vale de traslado definitivo de bienes
        </td>
      </tr>
      <tr style={{ height: rowHeight(30) }}>
        <td className="fin-center" colSpan={2} rowSpan={3}>
          Del procedimiento: Registro, carga en sistema y entrega de bienes
          muebles, por la Coordinación de Bienes Muebles de Activos Fijos
        </td>
        <td className="fin-center" rowSpan={3}>
          Código: FIN-FOR-36
        </td>
        <td className="fin-center" rowSpan={3}>
          Versión: 01
        </td>
        <td className="fin-center" rowSpan={3}>
          Fecha de aprobación:
          <br />
          30/10/2026
        </td>
        <td className="fin-center" rowSpan={3}>
          {totalPages === 1 ? "Página 1" : `Página ${page} de ${totalPages}`}
        </td>
      </tr>
      <tr style={{ height: rowHeight(16.5) }} />
      <tr style={{ height: rowHeight(18.75) }} />
      <tr style={{ height: rowHeight(30) }}>
        <td className="fin-correlative-label fin-field-label">
          No. CORRELATIVO
          <br />
          DE LA UNIDAD
          <br />
          ADMINISTRATIVA
        </td>
        <td className="fin-center" colSpan={2}>
          {voucher.correlation}
        </td>
        <td className="fin-center fin-field-label">FECHA DE SOLICITUD</td>
        <td className="fin-center" colSpan={3}>
          {documentDate}
        </td>
      </tr>
      <tr style={{ height: rowHeight(30.75) }}>
        <td className="fin-field-label" colSpan={2}>ORGANO O UNIDAD ADMINISTRATIVA</td>
        <td colSpan={5}>{SUBGERENCIA_GESTION_NACIONAL}</td>
      </tr>
      <tr style={{ height: rowHeight(36.75) }}>
        <td className="fin-field-label" colSpan={2}>NOMBRE COMPLETO DE LA PERSONA QUE TRASLADA EL BIEN:</td>
        <td colSpan={5}>{voucher.sourceResponsibleName}</td>
      </tr>
      <tr style={{ height: rowHeight(29.25) }}>
        <td className="fin-field-label" colSpan={2}>CARGO QUE DESEMPEÑA:</td>
        <td colSpan={5}>{voucher.sourceJobTitle ?? ""}</td>
      </tr>
      <tr style={{ height: rowHeight(36.75) }}>
        <td className="fin-field-label" colSpan={2}>DIRECCIÓN O SECCIÓN A LA QUE PERTENECE:</td>
        <td colSpan={5}>
          {formatFinFor36Organization(
            voucher.sourceFacilityName,
            voucher.sourceRegion,
          )}
        </td>
      </tr>
      <tr style={{ height: rowHeight(15.75) }}>
        <td colSpan={7} />
      </tr>
      <tr style={{ height: rowHeight(36.75) }}>
        <td className="fin-field-label" colSpan={2}>NOMBRE COMPLETO DE LA PERSONA QUE RECIBE EL BIEN:</td>
        <td colSpan={5}>{voucher.destinationResponsibleName}</td>
      </tr>
      <tr style={{ height: rowHeight(36.75) }}>
        <td className="fin-field-label" colSpan={2}>CARGO QUE DESEMPEÑA LA PERSONA</td>
        <td colSpan={5}>{voucher.destinationJobTitle ?? ""}</td>
      </tr>
      <tr style={{ height: rowHeight(36.75) }}>
        <td className="fin-field-label" colSpan={2}>DIRECCIÓN O SECCIÓN A LA QUE PERTENECE:</td>
        <td colSpan={5}>
          {formatFinFor36Organization(
            voucher.destinationFacilityName,
            voucher.destinationRegion,
          )}
        </td>
      </tr>
      <tr style={{ height: rowHeight(13.5) }}>
        <td colSpan={7} />
      </tr>
      <tr style={{ height: rowHeight(51.75) }}>
        <td className="fin-center fin-field-label">CANTIDAD</td>
        <td className="fin-center fin-field-label">CODIGO DE INVENTARIO</td>
        <td className="fin-center fin-field-label" colSpan={3}>
          DESCRIPCIÓN COMPLETA DEL O LOS BIENES A TRASLADAR
        </td>
        <td className="fin-center fin-field-label" colSpan={2}>
          VALOR
        </td>
      </tr>
    </>
  );
};

const FinAssetRows = ({
  assets,
  measuring = false,
}: {
  assets: InventoryVoucherAsset[];
  measuring?: boolean;
}) =>
  assets.map((asset, index) => (
    <tr
      key={`${asset.assetId}-${index}`}
      data-fin-measure={measuring ? "item" : undefined}
      style={{ height: "27pt" }}
    >
      <td className="fin-center fin-quantity">1</td>
      <td className="fin-entry-value">{asset.inventoryNumber ?? ""}</td>
      <td className="fin-entry-value" colSpan={3}>{asset.description}</td>
      <td className="fin-right fin-entry-value" colSpan={2}>
        {formatFinFor36Amount(asset.value)}
      </td>
    </tr>
  ));

const FinLastLineRow = ({ measuring = false }: { measuring?: boolean }) => (
  <tr
    data-fin-measure={measuring ? "last-line" : undefined}
    style={{ height: rowHeight(26.25) }}
  >
    <td className="fin-center fin-quantity">------</td>
    <td className="fin-center fin-entry-value">-------</td>
    <td className="fin-center fin-entry-value" colSpan={3}>
      -------------Última línea-------------
    </td>
    <td className="fin-center fin-entry-value" colSpan={2}>
      ---------
    </td>
  </tr>
);

const FinFooter = ({
  measuring = false,
  voucher,
}: {
  measuring?: boolean;
  voucher: InventoryVoucher;
}) => (
  <table
    className="fin-table fin-footer-table"
    data-fin-measure={measuring ? "footer" : undefined}
  >
    <FinTableColumns />
    <tbody>
      <tr style={{ height: rowHeight(6.75) }}>
        <td colSpan={7} />
      </tr>
      <tr style={{ height: rowHeight(5.25) }}>
        <td colSpan={7} />
      </tr>
      <tr style={{ height: rowHeight(45) }}>
        <td className="fin-signature-cell" colSpan={3}>
          Nombre de la persona que traslada el bien:
          <br />
          <strong>{voucher.sourceResponsibleName}</strong>
        </td>
        <td className="fin-signature-cell" colSpan={4}>
          Firma de la persona que traslada el bien
        </td>
      </tr>
      <tr style={{ height: rowHeight(39) }}>
        <td className="fin-signature-cell" colSpan={3}>
          Nombre de la persona que recibe el bien:
          <br />
          <strong>{voucher.destinationResponsibleName}</strong>
        </td>
        <td className="fin-signature-cell" colSpan={4}>
          Firma de la persona que recibe el bien
        </td>
      </tr>
      <tr style={{ height: rowHeight(5.25) }}>
        <td colSpan={7} />
      </tr>
      <tr style={{ height: rowHeight(24) }}>
        <td className="fin-exclusive" colSpan={7}>
          PARA USO EXCLUSIVO DE LA COORDINACIÓN DE BIENES MUEBLES DE ACTIVOS FIJOS
        </td>
      </tr>
      <tr style={{ height: rowHeight(20.1) }}>
        <td className="fin-control-title" colSpan={7}>
          CONTROL DE RECEPCIÓN Y ACTUALIZACIÓN DE TARJETA DE RESPONSABILIDAD
        </td>
      </tr>
      <tr style={{ height: rowHeight(27.9) }}>
        <td className="fin-control-field" colSpan={4}>
          Fecha de recepción del formulario:
        </td>
        <td colSpan={3} />
      </tr>
      <tr style={{ height: rowHeight(27.9) }}>
        <td className="fin-control-field" colSpan={4}>
          Número de tarjeta de responsabilidad de la persona que traslada:
        </td>
        <td colSpan={3} />
      </tr>
      <tr style={{ height: rowHeight(9.9) }}>
        <td colSpan={7} />
      </tr>
      <tr style={{ height: rowHeight(30) }}>
        <td className="fin-control-field" colSpan={3} />
        <td className="fin-control-signature" colSpan={4}>
          Revisado por:
        </td>
      </tr>
      <tr className="fin-final-row" style={{ height: rowHeight(81) }}>
        <td className="fin-center" colSpan={3}>
          <span className="fin-final-copy-line">
            Operado por: Auxiliar de Bienes Muebles de Activos Fijos
          </span>
          <span className="fin-final-copy-line">Firma y sello</span>
        </td>
        <td className="fin-center" colSpan={4}>
          <span className="fin-final-copy-line">
            Firma y sello del Coordinador de Bienes Muebles de Activos Fijos
          </span>
        </td>
      </tr>
    </tbody>
  </table>
);

const FinVoucherTable = ({
  assets,
  measuring = false,
  page,
  showLastLine,
  totalPages,
  voucher,
}: {
  assets: InventoryVoucherAsset[];
  measuring?: boolean;
  page: number;
  showLastLine: boolean;
  totalPages: number;
  voucher: InventoryVoucher;
}) => (
  <table className="fin-table">
    <FinTableColumns />
    <thead data-fin-measure={measuring ? "header" : undefined}>
      <FinHeaderRows page={page} totalPages={totalPages} voucher={voucher} />
    </thead>
    <tbody>
      <FinAssetRows assets={assets} measuring={measuring} />
      {showLastLine && <FinLastLineRow measuring={measuring} />}
    </tbody>
  </table>
);

const FinVoucherPage = ({
  assetPage,
  pageNumber,
  totalPages,
  voucher,
}: {
  assetPage: FinFor36Page;
  pageNumber: number;
  totalPages: number;
  voucher: InventoryVoucher;
}) => (
  <main className="voucher-print-area fin-sheet fin-page bg-white">
    <FinVoucherTable
      assets={assetPage.assets}
      page={pageNumber}
      showLastLine={assetPage.showLastLine}
      totalPages={totalPages}
      voucher={voucher}
    />
    {assetPage.showFooter && <FinFooter voucher={voucher} />}
  </main>
);

const mmToPx = (value: number) => (value * 96) / 25.4;

const paginateVoucher = (
  measuringRoot: HTMLElement,
  assets: InventoryVoucherAsset[],
) => {
  const headerHeight = measuringRoot
    .querySelector<HTMLElement>('[data-fin-measure="header"]')
    ?.getBoundingClientRect().height;
  const footerHeight = measuringRoot
    .querySelector<HTMLElement>('[data-fin-measure="footer"]')
    ?.getBoundingClientRect().height;
  const lastLineHeight = measuringRoot
    .querySelector<HTMLElement>('[data-fin-measure="last-line"]')
    ?.getBoundingClientRect().height;
  const itemHeights = Array.from(
    measuringRoot.querySelectorAll<HTMLElement>('[data-fin-measure="item"]'),
  ).map((row) => row.getBoundingClientRect().height);

  if (!headerHeight || !footerHeight || !lastLineHeight) return null;

  const pageCapacity = mmToPx(
    legalPageHeightMm - pageTopPaddingMm - pageBottomSafetyMm,
  );
  const pages: FinFor36Page[] = [];
  let assetIndex = 0;

  while (assetIndex < assets.length) {
    const pageAssets: InventoryVoucherAsset[] = [];
    let usedHeight = headerHeight;
    while (assetIndex < assets.length) {
      const rowHeightPx = itemHeights[assetIndex] ?? 0;
      if (pageAssets.length > 0 && usedHeight + rowHeightPx > pageCapacity) break;
      pageAssets.push(assets[assetIndex]);
      usedHeight += rowHeightPx;
      assetIndex += 1;
    }
    pages.push({ assets: pageAssets, showFooter: false, showLastLine: false });
  }

  if (pages.length === 0) {
    pages.push({ assets: [], showFooter: false, showLastLine: false });
  }

  let lastPage = pages[pages.length - 1];
  const lastPageStart = assets.length - lastPage.assets.length;
  let lastPageHeight =
    headerHeight +
    lastPage.assets.reduce(
      (total, _asset, index) => total + (itemHeights[lastPageStart + index] ?? 0),
      0,
    );

  if (lastPageHeight + lastLineHeight <= pageCapacity) {
    lastPage.showLastLine = true;
    lastPageHeight += lastLineHeight;
  } else {
    pages.push({ assets: [], showFooter: false, showLastLine: true });
    lastPage = pages[pages.length - 1];
    lastPageHeight = headerHeight + lastLineHeight;
  }

  if (lastPageHeight + footerHeight <= pageCapacity) {
    lastPage.showFooter = true;
  } else {
    pages.push({ assets: [], showFooter: true, showLastLine: false });
  }

  return pages;
};

export const FinFor36VoucherPrint = ({
  voucher,
  assets,
}: FinFor36VoucherPrintProps) => {
  const measurementRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<FinFor36Page[] | null>(null);

  useLayoutEffect(() => {
    const root = measurementRef.current;
    if (!root) return;
    setPages(paginateVoucher(root, assets));
  }, [assets, voucher]);

  const renderedPages = pages ?? [
    { assets, showFooter: true, showLastLine: true },
  ];

  return (
    <>
      <style>{`
        .fin-sheet, .fin-sheet * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
        .fin-sheet { color: #000; font-size: 7.8pt; line-height: 1.2; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .fin-pages { width: 174.98mm; margin: 0 auto; }
        .fin-page { width: 174.98mm; padding-top: 7mm; }
        .fin-page + .fin-page { margin-top: 8mm; }
        .fin-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        .fin-table td { border: 0.5pt solid #000; padding: 1.1mm; overflow-wrap: anywhere; vertical-align: middle; }
        .fin-header-title { text-align: center; font-size: 9.1pt; line-height: 1.35; }
        .fin-center { text-align: center; }
        .fin-right { text-align: right; }
        .fin-logo-cell { text-align: center; }
        .fin-logo-cell img { display: block; max-width: 15mm; max-height: 27mm; margin: 0 auto; }
        .fin-signature-cell { vertical-align: bottom !important; font-size: 7.15pt; }
        .fin-correlative-label { font-size: 4.6pt; line-height: 1.2; }
        .fin-field-label { background: #b7dee8; }
        .fin-quantity { background: #b7dee8; }
        .fin-entry-value { color: #ff0000; }
        .fin-exclusive { background: #1f4e78; color: #fff; font-weight: 700; text-align: center; }
        .fin-control-title { background: #d9eaf7; color: #1f4e78; font-size: 5.2pt; font-weight: 700; text-align: center; }
        .fin-control-field { background: #eaf2f8; font-size: 5.85pt; font-weight: 700; }
        .fin-control-signature { background: #eaf2f8; font-size: 5.85pt; text-align: center; }
        .fin-final-row td { vertical-align: bottom !important; padding-bottom: 0.5mm !important; }
        .fin-final-copy-line { display: block; font-size: 5.33pt; line-height: 1.2; }
        .fin-table tr { break-inside: avoid; page-break-inside: avoid; }
        .fin-table thead { display: table-header-group; }
        .fin-footer-table { break-inside: avoid; page-break-inside: avoid; }
        .fin-measure { position: absolute; left: -10000mm; top: 0; width: 174.98mm; pointer-events: none; }
        @media print {
          .fin-pages { margin: 0 auto; }
          .fin-page { margin: 0 auto !important; break-after: page; page-break-after: always; }
          .fin-page + .fin-page { margin-top: 0; }
          .fin-page:last-child { break-after: auto; page-break-after: auto; }
          .fin-measure { display: none !important; }
        }
      `}</style>
      <div ref={measurementRef} className="fin-measure" aria-hidden="true">
        <div className="fin-sheet">
          <FinVoucherTable
            assets={assets}
            measuring
            page={1}
            showLastLine
            totalPages={1}
            voucher={voucher}
          />
          <FinFooter measuring voucher={voucher} />
        </div>
      </div>
      <div className="voucher-print-area fin-pages">
        {renderedPages.map((page, index) => (
          <FinVoucherPage
            key={index}
            assetPage={page}
            pageNumber={index + 1}
            totalPages={renderedPages.length}
            voucher={voucher}
          />
        ))}
      </div>
    </>
  );
};

import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/helpers/parseCurrency";
import { handleDate } from "@/lib/handleDate";
import type {
  BudgetActionDocument,
  BudgetActionDocumentLine,
  BudgetActionDocumentType,
  BudgetActionExpenseDetail,
  BudgetActionRequisitionDetail,
  BudgetActionTravelDetail,
  BudgetActionVoucherDetail,
} from "@/interfaces/budgetActionDocument.interface";

const TYPE_LABELS: Record<BudgetActionDocumentType, string> = {
  requisicion: "Requisición",
  vale: "Vale",
  gasto: "Gasto",
  viatico: "Viático",
};

const displayText = (value: string | null | undefined) =>
  value?.trim() || "No registrado";

const displayDate = (value: Date | null) =>
  value ? handleDate(value) : "No registrada";

const displayNumber = (value: number) =>
  value.toLocaleString("es-GT", {
    maximumFractionDigits: 4,
  });

const displayTime = (value: number) => {
  if (!Number.isFinite(value) || value <= 0) return "No registrada";

  const raw = Math.trunc(value).toString().padStart(4, "0");
  return raw.length === 4
    ? `${raw.slice(0, 2)}:${raw.slice(2)}`
    : String(value);
};

interface BudgetActionDocumentDetailDialogProps {
  document: BudgetActionDocument | null;
  generalStatusAvailable: boolean;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export const BudgetActionDocumentDetailDialog = ({
  document,
  generalStatusAvailable,
  onOpenChange,
  open,
}: BudgetActionDocumentDetailDialogProps) => {
  if (!document) return null;

  const generalStatus =
    document.generalStatus ??
    (document.type === "gasto"
      ? "No aplica"
      : generalStatusAvailable
        ? "Sin asignar"
        : "No disponible");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-none overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={document.type === "gasto" ? "default" : "secondary"}>
              {TYPE_LABELS[document.type]}
            </Badge>
            <span className="text-sm text-muted-foreground">{document.year}</span>
          </div>
          <DialogTitle className="text-xl">
            {TYPE_LABELS[document.type]} {document.documentNumber}
          </DialogTitle>
          <DialogDescription>
            Información registrada del documento y su detalle operativo.
          </DialogDescription>
        </DialogHeader>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Summary label="Estado operativo" value={document.status} />
          <Summary label="Estado general" value={generalStatus} />
          <Summary
            label="Monto estimado"
            value={formatCurrency(document.estimatedAmount)}
          />
          <Summary
            label="Monto real"
            value={
              document.realAmount === null
                ? "Sin registrar"
                : formatCurrency(document.realAmount)
            }
          />
        </section>

        <Section title="Información general">
          <dl className="grid gap-3 sm:grid-cols-2">
            <InfoItem label="Acción presupuestaria">
              {document.action}
            </InfoItem>
            <InfoItem label="Justificación">
              {document.justification || "Sin justificación"}
            </InfoItem>
          </dl>
        </Section>

        <SpecificDetail detail={document.detail} />

        <DialogFooter>
          <Button
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const SpecificDetail = ({
  detail,
}: {
  detail: BudgetActionDocument["detail"];
}) => {
  if (detail.kind === "requisicion") {
    return <RequisitionDetail detail={detail} />;
  }
  if (detail.kind === "vale") {
    return <VoucherDetail detail={detail} />;
  }
  if (detail.kind === "gasto") {
    return <ExpenseDetail detail={detail} />;
  }
  return <TravelDetail detail={detail} />;
};

const RequisitionDetail = ({
  detail,
}: {
  detail: BudgetActionRequisitionDetail;
}) => (
  <>
    <Section title="Requisición">
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <InfoItem label="Unidad">{displayText(detail.unit)}</InfoItem>
        <InfoItem label="Solicitante">{displayText(detail.applicant)}</InfoItem>
        <InfoItem label="Aprobado por">{displayText(detail.approvedBy)}</InfoItem>
        <InfoItem label="Fecha de requisición">
          {displayDate(detail.requestDate)}
        </InfoItem>
        <InfoItem label="Ingreso a compras">
          {displayDate(detail.purchaseEntryDate)}
        </InfoItem>
        <InfoItem label="Estatus de compras">
          {displayText(detail.purchaseStatus)}
        </InfoItem>
        <InfoItem label="Multianual">
          {detail.isMultiannual ? "Sí" : "No"}
        </InfoItem>
      </dl>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <InfoItem label="Observaciones">
          {detail.observations || "Sin observaciones"}
        </InfoItem>
        <InfoItem label="Historial de compras">
          {detail.purchaseHistory || "Sin historial"}
        </InfoItem>
      </div>
    </Section>

    <Section title="Bienes y servicios solicitados">
      <DocumentLinesTable
        lines={detail.lines}
        showPurchaseData
      />
    </Section>
  </>
);

const VoucherDetail = ({
  detail,
}: {
  detail: BudgetActionVoucherDetail;
}) => (
  <>
    <Section title="Vale">
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <InfoItem label="Unidad">{displayText(detail.unit)}</InfoItem>
        <InfoItem label="Solicitante">{displayText(detail.applicant)}</InfoItem>
        <InfoItem label="Subgerente">{displayText(detail.submanager)}</InfoItem>
        <InfoItem label="Fecha del vale">{displayDate(detail.date)}</InfoItem>
      </dl>
    </Section>

    <Section title="Insumos solicitados">
      <DocumentLinesTable lines={detail.lines} />
    </Section>
  </>
);

const ExpenseDetail = ({ detail }: { detail: BudgetActionExpenseDetail }) => (
  <>
    <Section title="Gasto">
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <InfoItem label="Unidad">{displayText(detail.unit)}</InfoItem>
        <InfoItem label="Solicitante">{displayText(detail.applicant)}</InfoItem>
        <InfoItem label="Fecha del gasto">{displayDate(detail.date)}</InfoItem>
        <InfoItem label="Tipo de pedido">
          {displayText(detail.requestType)}
        </InfoItem>
        <InfoItem label="Subproducto">
          {displayText(detail.subproduct)}
        </InfoItem>
        <InfoItem label="Categoría">{displayText(detail.category)}</InfoItem>
      </dl>
    </Section>

    <Section title="Detalle del gasto">
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-muted/60 text-left">
            <tr>
              <TableHeading>Descripción</TableHeading>
              <TableHeading align="right">Cantidad total</TableHeading>
              <TableHeading align="right">Cantidad pagada</TableHeading>
              <TableHeading align="right">Costo unitario</TableHeading>
              <TableHeading align="right">Monto estimado</TableHeading>
              <TableHeading align="right">Monto real</TableHeading>
            </tr>
          </thead>
          <tbody>
            {detail.rows.length === 0 ? (
              <EmptyTableRow columns={6} />
            ) : (
              detail.rows.map((row, index) => (
                <tr className="border-t align-top" key={`${row.description}-${index}`}>
                  <TableCell>{displayText(row.description)}</TableCell>
                  <TableCell align="right">
                    {displayNumber(row.totalQuantity)}
                  </TableCell>
                  <TableCell align="right">
                    {displayNumber(row.paidQuantity)}
                  </TableCell>
                  <TableCell align="right">
                    {formatCurrency(row.unitCost)}
                  </TableCell>
                  <TableCell align="right">
                    {formatCurrency(row.estimatedAmount)}
                  </TableCell>
                  <TableCell align="right">
                    {row.realAmount === null
                      ? "Sin registrar"
                      : formatCurrency(row.realAmount)}
                  </TableCell>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Section>
  </>
);

const TravelDetail = ({ detail }: { detail: BudgetActionTravelDetail }) => (
  <Section title="Viático">
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <InfoItem label="Unidad">{displayText(detail.unit)}</InfoItem>
      <InfoItem label="Solicitante">{displayText(detail.applicant)}</InfoItem>
      <InfoItem label="Coordinador">{displayText(detail.coordinator)}</InfoItem>
      <InfoItem label="Subgerente">{displayText(detail.submanager)}</InfoItem>
      <InfoItem label="Fecha de creación">
        {displayDate(detail.creationDate)}
      </InfoItem>
      <InfoItem label="Ingresado por">{displayText(detail.enteredBy)}</InfoItem>
      <InfoItem label="Fecha de inicio">{displayDate(detail.startDate)}</InfoItem>
      <InfoItem label="Fecha de fin">{displayDate(detail.endDate)}</InfoItem>
      <InfoItem label="Horario">
        {displayTime(detail.startTime)} a {displayTime(detail.endTime)}
      </InfoItem>
      <InfoItem label="Destinos">
        {detail.destinations.length > 0
          ? detail.destinations.join(", ")
          : "No registrados"}
      </InfoItem>
      <InfoItem label="Utiliza vehículo">
        {detail.usesVehicle ? "Sí" : "No"}
      </InfoItem>
      <InfoItem label="Kilometraje">
        {displayNumber(detail.mileage)} km
      </InfoItem>
      <InfoItem label="Pasajes">
        {formatCurrency(detail.passages)}
      </InfoItem>
      <InfoItem label="Cuota diaria">
        {formatCurrency(detail.dailyAllowance)}
      </InfoItem>
      <InfoItem label="Costo estimado">
        {formatCurrency(detail.estimatedCost)}
      </InfoItem>
      <InfoItem label="Costo real">{formatCurrency(detail.realCost)}</InfoItem>
    </dl>
  </Section>
);

const DocumentLinesTable = ({
  lines,
  showPurchaseData = false,
}: {
  lines: BudgetActionDocumentLine[];
  showPurchaseData?: boolean;
}) => (
  <div className="overflow-x-auto rounded-md border">
    <table
      className={`w-full text-sm ${showPurchaseData ? "min-w-[1100px]" : "min-w-[800px]"}`}
    >
      <thead className="bg-muted/60 text-left">
        <tr>
          <TableHeading>Descripción</TableHeading>
          <TableHeading>Tipo</TableHeading>
          <TableHeading align="right">Cantidad</TableHeading>
          <TableHeading>Códigos</TableHeading>
          <TableHeading align="right">Estimado</TableHeading>
          <TableHeading align="right">Real</TableHeading>
          {showPurchaseData && <TableHeading>Proveedor</TableHeading>}
          {showPurchaseData && <TableHeading>Orden de compra</TableHeading>}
        </tr>
      </thead>
      <tbody>
        {lines.length === 0 ? (
          <EmptyTableRow columns={showPurchaseData ? 8 : 6} />
        ) : (
          lines.map((line, index) => (
            <tr className="border-t align-top" key={`${line.description}-${index}`}>
              <TableCell>{displayText(line.description)}</TableCell>
              <TableCell>{displayText(line.itemType)}</TableCell>
              <TableCell align="right">
                {displayNumber(line.quantity)}
              </TableCell>
              <TableCell>
                {[line.supplyCode, line.presentationCode]
                  .filter(Boolean)
                  .join(" / ") || "Sin códigos"}
              </TableCell>
              <TableCell align="right">
                {formatCurrency(line.estimatedAmount)}
              </TableCell>
              <TableCell align="right">
                {line.realAmount === null
                  ? "Sin registrar"
                  : formatCurrency(line.realAmount)}
              </TableCell>
              {showPurchaseData && (
                <TableCell>{displayText(line.supplier)}</TableCell>
              )}
              {showPurchaseData && (
                <TableCell>{displayText(line.purchaseOrder)}</TableCell>
              )}
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
);

const Section = ({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) => (
  <section className="space-y-3">
    <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
      {title}
    </h3>
    {children}
  </section>
);

const Summary = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg border bg-muted/20 p-3">
    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {label}
    </p>
    <p className="mt-1 text-sm font-semibold">{value}</p>
  </div>
);

const InfoItem = ({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) => (
  <div className="min-w-0 rounded-md border p-3">
    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {label}
    </dt>
    <dd className="mt-1 whitespace-pre-wrap break-words text-sm">{children}</dd>
  </div>
);

const TableHeading = ({
  align = "left",
  children,
}: {
  align?: "left" | "right";
  children: ReactNode;
}) => (
  <th
    className={`px-3 py-2 font-medium ${align === "right" ? "text-right" : ""}`}
    scope="col"
  >
    {children}
  </th>
);

const TableCell = ({
  align = "left",
  children,
}: {
  align?: "left" | "right";
  children: ReactNode;
}) => (
  <td
    className={`px-3 py-3 ${align === "right" ? "text-right whitespace-nowrap tabular-nums" : ""}`}
  >
    {children}
  </td>
);

const EmptyTableRow = ({ columns }: { columns: number }) => (
  <tr>
    <td className="px-3 py-8 text-center text-muted-foreground" colSpan={columns}>
      No hay líneas registradas para este documento.
    </td>
  </tr>
);

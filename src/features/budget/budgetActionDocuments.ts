import type {
  BudgetActionDocument,
  BudgetActionDocumentType,
} from "@/interfaces/budgetActionDocument.interface";
import type { GastosResponse } from "@/interfaces/gasto.response";
import type { RequisitionResponse } from "@/interfaces/requisition.response";
import type { ValesResponse } from "@/interfaces/vale.response";
import type { ViaticosResponse } from "@/interfaces/viatico.response";
import { normalizeWhitespace } from "@/helpers/normalizeWhitespace";
import { parseCurrency } from "@/helpers/parseCurrency";

const EMPTY_ACTION_KEY = "__sin_accion_presupuestaria__";
const EMPTY_ACTION_LABEL = "Sin acción presupuestaria";
const EMPTY_STATUS_LABEL = "Sin estado";

interface BudgetActionSourceData {
  requisiciones: RequisitionResponse[];
  vales: ValesResponse[];
  gastos: GastosResponse[];
  viaticos: ViaticosResponse[];
}

interface MutableBudgetActionDocument
  extends Omit<BudgetActionDocument, "realAmount"> {
  estimatedAmount: number;
  realAmount: number;
  hasRealAmount: boolean;
  sortDate: number;
}

const text = (value: unknown) =>
  normalizeWhitespace(String(value ?? "").trim());

const normalizeActionKey = (value: unknown) => {
  const normalized = text(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");

  return normalized || EMPTY_ACTION_KEY;
};

const toAmount = (value: unknown) => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  return parseCurrency(String(value ?? ""));
};

const toRealAmount = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const amount = toAmount(value);
  return Number.isFinite(amount) ? amount : null;
};

const toSortDate = (value: unknown) => {
  if (!value) return 0;

  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
};

const documentWithYear = (value: unknown, year: number) => {
  const document = text(value);
  if (!document) return "Sin documento";

  return document.endsWith(`-${year}`) ? document : `${document}-${year}`;
};

export const normalizeBudgetActionLabel = (value: unknown) =>
  text(value) || EMPTY_ACTION_LABEL;

export const mapBudgetActionDocuments = ({
  requisiciones,
  vales,
  gastos,
  viaticos,
}: BudgetActionSourceData): BudgetActionDocument[] => {
  const grouped = new Map<string, MutableBudgetActionDocument>();

  const appendDocument = ({
    type,
    year,
    documentNumber,
    action,
    justification,
    status,
    estimatedAmount,
    realAmount,
    sortDate,
  }: {
    type: BudgetActionDocumentType;
    year: number;
    documentNumber: string;
    action: unknown;
    justification: unknown;
    status: unknown;
    estimatedAmount: unknown;
    realAmount: unknown;
    sortDate: unknown;
  }) => {
    const safeYear = Number.isFinite(year) ? year : 0;
    const safeDocument = text(documentNumber) || "Sin documento";
    const key = `${type}|${safeYear}|${safeDocument}`;
    const actionLabel = normalizeBudgetActionLabel(action);
    const actionKey = normalizeActionKey(action);
    const justificationText = text(justification);
    const statusText = text(status) || EMPTY_STATUS_LABEL;
    const current = grouped.get(key);
    const parsedRealAmount = toRealAmount(realAmount);

    if (!current) {
      grouped.set(key, {
        id: key,
        type,
        year: safeYear,
        documentNumber: safeDocument,
        action: actionLabel,
        actionKey,
        justification: justificationText,
        status: statusText,
        estimatedAmount: toAmount(estimatedAmount),
        realAmount: parsedRealAmount ?? 0,
        hasRealAmount: parsedRealAmount !== null,
        sortDate: toSortDate(sortDate),
      });
      return;
    }

    current.estimatedAmount += toAmount(estimatedAmount);
    if (parsedRealAmount !== null) {
      current.realAmount += parsedRealAmount;
      current.hasRealAmount = true;
    }
    current.sortDate = Math.max(current.sortDate, toSortDate(sortDate));

    if (current.actionKey === EMPTY_ACTION_KEY && actionKey !== EMPTY_ACTION_KEY) {
      current.action = actionLabel;
      current.actionKey = actionKey;
    }
    if (!current.justification && justificationText) {
      current.justification = justificationText;
    }
    if (current.status === EMPTY_STATUS_LABEL && statusText !== EMPTY_STATUS_LABEL) {
      current.status = statusText;
    }
  };

  requisiciones.forEach((item) => {
    const year = Number(item.Año) || 0;
    const documentNumber =
      text(item.Correlativo) || documentWithYear(item.No_Global, year);

    appendDocument({
      type: "requisicion",
      year,
      documentNumber,
      action: item.Accion,
      justification: item.Justificacion,
      status: item.Estado_Pedido,
      estimatedAmount: item.Total_Costo_Estimado,
      realAmount: item.Total_Costo_Real,
      sortDate: item.Fecha_Requisicion,
    });
  });

  vales.forEach((item) => {
    const year = Number(item.anio_solicitud) || 0;
    appendDocument({
      type: "vale",
      year,
      documentNumber: documentWithYear(item.no_solicitud, year),
      action: item.Accion,
      justification: item.justificacion,
      status: item.Estado_Vale,
      estimatedAmount: item.Costo_Estimado,
      realAmount: item.Costo_Real,
      sortDate: item.fecha_vale,
    });
  });

  gastos.forEach((item) => {
    const year = Number(item.anio_solicitud) || 0;
    appendDocument({
      type: "gasto",
      year,
      documentNumber: documentWithYear(item.No_Solicitud, year),
      action: item.accion_texto_completo,
      justification: item.descripcion,
      status: item.Estado_Pedido,
      estimatedAmount: item.Total_Costo_Estimado,
      realAmount: item.Total_Gasto,
      sortDate: item.fecha_gasto,
    });
  });

  viaticos.forEach((item) => {
    const year = Number(item.Año_Solicitud) || 0;
    appendDocument({
      type: "viatico",
      year,
      documentNumber: documentWithYear(item.no_solicitud, year),
      action: item.Accion,
      justification: item.justificacion,
      status: item.Estado,
      estimatedAmount: item.costo_estimado,
      realAmount: Number(item.costo_viatico || 0) + Number(item.Pasajes || 0),
      sortDate: item.fecha_ing || item.fecha_ini,
    });
  });

  const typeOrder: Record<BudgetActionDocumentType, number> = {
    requisicion: 0,
    vale: 1,
    gasto: 2,
    viatico: 3,
  };

  return [...grouped.values()]
    .sort(
      (left, right) =>
        right.sortDate - left.sortDate ||
        right.year - left.year ||
        left.actionKey.localeCompare(right.actionKey, "es") ||
        typeOrder[left.type] - typeOrder[right.type] ||
        left.documentNumber.localeCompare(right.documentNumber, "es", {
          numeric: true,
        }),
    )
    .map(
      (document): BudgetActionDocument => ({
        id: document.id,
        type: document.type,
        action: document.action,
        actionKey: document.actionKey,
        documentNumber: document.documentNumber,
        justification: document.justification,
        estimatedAmount: document.estimatedAmount,
        realAmount: document.hasRealAmount ? document.realAmount : null,
        status: document.status,
        year: document.year,
      }),
    );
};

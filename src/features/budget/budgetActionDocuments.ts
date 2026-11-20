import type {
  BudgetActionDocument,
  BudgetActionDocumentCatalogs,
  BudgetActionDocumentDetail,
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
const UNASSIGNED_STATUS_LABEL = "Sin asignar";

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

const textOrNull = (value: unknown) => text(value) || null;

const identifierOrNull = (value: unknown) => {
  if (value === null || value === undefined || value === "" || value === 0) {
    return null;
  }

  return text(value) || null;
};

const firstText = (current: string, incoming: string) =>
  current || incoming;

const normalizeActionKey = (value: unknown) => {
  const normalized = text(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");

  return normalized || EMPTY_ACTION_KEY;
};

const normalizeStatusKey = (value: unknown) =>
  text(value).toLocaleLowerCase("es");

const parseNumericAmount = (value: unknown): number | null => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  const amount = parseCurrency(String(value ?? ""));
  return Number.isFinite(amount) ? amount : null;
};

const toAmount = (value: unknown) => parseNumericAmount(value) ?? 0;

const toRealAmount = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  return parseNumericAmount(value);
};

const toDate = (value: unknown): Date | null => {
  if (!value) return null;

  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
};

const toSortDate = (value: unknown) => toDate(value)?.getTime() ?? 0;

const documentWithYear = (value: unknown, year: number) => {
  const document = text(value);
  if (!document) return "Sin documento";

  return document.endsWith(`-${year}`) ? document : `${document}-${year}`;
};

export const normalizeBudgetActionLabel = (value: unknown) =>
  text(value) || EMPTY_ACTION_LABEL;

const getStatusMaps = (catalogs?: BudgetActionDocumentCatalogs | null) => {
  if (!catalogs) return null;

  return {
    requisicion: new Map(
      catalogs.estadoRequisiciones.map((item) => [
        normalizeStatusKey(item.estado_pedido),
        text(item.estado_general),
      ]),
    ),
    vale: new Map(
      catalogs.estadoVales.map((item) => [
        normalizeStatusKey(item.estado_vale),
        text(item.estado_general),
      ]),
    ),
    viatico: new Map(
      catalogs.estadoViaticos.map((item) => [
        normalizeStatusKey(item.estado_viatico),
        text(item.estado_general),
      ]),
    ),
  };
};

const resolveGeneralStatus = ({
  type,
  status,
  statusMaps,
}: {
  type: BudgetActionDocumentType;
  status: string;
  statusMaps: ReturnType<typeof getStatusMaps>;
}) => {
  if (type === "gasto" || !statusMaps) return null;

  const normalizedStatus = normalizeStatusKey(status);
  const mappedStatus = statusMaps[type].get(normalizedStatus);

  return mappedStatus || UNASSIGNED_STATUS_LABEL;
};

const getExpenseCategoryMap = (
  catalogs?: BudgetActionDocumentCatalogs | null,
) =>
  new Map(
    (catalogs?.categoriaGastos ?? []).map((item) => [
      normalizeStatusKey(item.numero_gasto),
      text(item.tipo_gasto),
    ]),
  );

const mergeBudgetActionDetail = (
  current: BudgetActionDocumentDetail,
  incoming: BudgetActionDocumentDetail,
): BudgetActionDocumentDetail => {
  if (current.kind !== incoming.kind) return current;

  if (current.kind === "requisicion" && incoming.kind === "requisicion") {
    return {
      ...current,
      unit: firstText(current.unit, incoming.unit),
      applicant: firstText(current.applicant, incoming.applicant),
      approvedBy: firstText(current.approvedBy, incoming.approvedBy),
      requestDate: current.requestDate ?? incoming.requestDate,
      purchaseEntryDate:
        current.purchaseEntryDate ?? incoming.purchaseEntryDate,
      purchaseStatus: current.purchaseStatus ?? incoming.purchaseStatus,
      observations: firstText(current.observations, incoming.observations),
      purchaseHistory: firstText(
        current.purchaseHistory,
        incoming.purchaseHistory,
      ),
      isMultiannual: current.isMultiannual || incoming.isMultiannual,
      lines: [...current.lines, ...incoming.lines],
    };
  }

  if (current.kind === "vale" && incoming.kind === "vale") {
    return {
      ...current,
      unit: firstText(current.unit, incoming.unit),
      applicant: firstText(current.applicant, incoming.applicant),
      submanager: firstText(current.submanager, incoming.submanager),
      date: current.date ?? incoming.date,
      lines: [...current.lines, ...incoming.lines],
    };
  }

  if (current.kind === "gasto" && incoming.kind === "gasto") {
    return {
      ...current,
      unit: firstText(current.unit, incoming.unit),
      applicant: firstText(current.applicant, incoming.applicant),
      date: current.date ?? incoming.date,
      requestType: firstText(current.requestType, incoming.requestType),
      subproduct: firstText(current.subproduct, incoming.subproduct),
      category:
        current.category === "Sin categoría"
          ? incoming.category
          : current.category,
      rows: [...current.rows, ...incoming.rows],
    };
  }

  if (current.kind === "viatico" && incoming.kind === "viatico") {
    return {
      ...current,
      unit: firstText(current.unit, incoming.unit),
      applicant: current.applicant ?? incoming.applicant,
      coordinator: firstText(current.coordinator, incoming.coordinator),
      submanager: firstText(current.submanager, incoming.submanager),
      creationDate: current.creationDate ?? incoming.creationDate,
      startDate: current.startDate ?? incoming.startDate,
      endDate: current.endDate ?? incoming.endDate,
      destinations: [
        ...new Set([...current.destinations, ...incoming.destinations]),
      ],
      usesVehicle: current.usesVehicle || incoming.usesVehicle,
      mileage: current.mileage || incoming.mileage,
      passages: current.passages + incoming.passages,
      dailyAllowance:
        current.dailyAllowance + incoming.dailyAllowance,
      estimatedCost: current.estimatedCost || incoming.estimatedCost,
      realCost: current.realCost + incoming.realCost,
      enteredBy: firstText(current.enteredBy, incoming.enteredBy),
    };
  }

  return current;
};

export const mapBudgetActionDocuments = (
  { requisiciones, vales, gastos, viaticos }: BudgetActionSourceData,
  catalogs?: BudgetActionDocumentCatalogs | null,
): BudgetActionDocument[] => {
  const grouped = new Map<string, MutableBudgetActionDocument>();
  const expenseCategoryMap = getExpenseCategoryMap(catalogs);
  const statusMaps = getStatusMaps(catalogs);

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
    detail,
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
    detail: BudgetActionDocumentDetail;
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
    const generalStatus = resolveGeneralStatus({
      type,
      status: statusText,
      statusMaps,
    });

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
        generalStatus,
        estimatedAmount: toAmount(estimatedAmount),
        realAmount: parsedRealAmount ?? 0,
        hasRealAmount: parsedRealAmount !== null,
        sortDate: toSortDate(sortDate),
        detail,
      });
      return;
    }

    current.estimatedAmount += toAmount(estimatedAmount);
    if (parsedRealAmount !== null) {
      current.realAmount += parsedRealAmount;
      current.hasRealAmount = true;
    }
    current.sortDate = Math.max(current.sortDate, toSortDate(sortDate));
    current.detail = mergeBudgetActionDetail(current.detail, detail);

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
    if (!current.generalStatus && generalStatus) {
      current.generalStatus = generalStatus;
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
      detail: {
        kind: "requisicion",
        unit: text(item.Unidad),
        applicant: text(item.Solicitante),
        approvedBy: text(item.Subgerente),
        requestDate: toDate(item.Fecha_Requisicion),
        purchaseEntryDate: toDate(item.fecha_ingreso_compras),
        purchaseStatus: textOrNull(item.Estatus),
        observations: text(item.Observaciones),
        purchaseHistory: text(item.Historial_Compras),
        isMultiannual: item.multianual === 1,
        lines: [
          {
            description: text(item.Descripcion_Bien_Servicio),
            itemType: text(item.Tipo_Pedido),
            quantity: Number(item.cantidad) || 0,
            supplyCode: identifierOrNull(item.codigo_insumo),
            presentationCode: identifierOrNull(item.codigo_presentacion),
            estimatedAmount: toAmount(item.Total_Costo_Estimado),
            realAmount: toRealAmount(item.Total_Costo_Real),
            supplier: textOrNull(item.Proveedor),
            purchaseOrder: identifierOrNull(item.no_orden_compra),
          },
        ],
      },
    });
  });

  vales.forEach((item) => {
    const year = Number(item.anio_solicitud) || 0;
    const documentNumber = documentWithYear(item.no_solicitud, year);

    appendDocument({
      type: "vale",
      year,
      documentNumber,
      action: item.Accion,
      justification: item.justificacion,
      status: item.Estado_Vale,
      estimatedAmount: item.Costo_Estimado,
      realAmount: item.Costo_Real,
      sortDate: item.fecha_vale,
      detail: {
        kind: "vale",
        unit: text(item.Unidad),
        applicant: text(item.Solicitante),
        submanager: text(item.Subgerente),
        date: toDate(item.fecha_vale),
        lines: [
          {
            description: text(item.descripcion),
            itemType: text(item.Tipo_Pedido),
            quantity: Number(item.cantidad) || 0,
            supplyCode: identifierOrNull(item.codigo_insumo),
            presentationCode: identifierOrNull(item.codigo_presentacion),
            estimatedAmount: toAmount(item.Costo_Estimado),
            realAmount: toRealAmount(item.Costo_Real),
            supplier: null,
            purchaseOrder: null,
          },
        ],
      },
    });
  });

  gastos.forEach((item) => {
    const year = Number(item.anio_solicitud) || 0;
    const documentNumber = documentWithYear(item.No_Solicitud, year);
    const category =
      expenseCategoryMap.get(normalizeStatusKey(documentNumber)) ||
      expenseCategoryMap.get(normalizeStatusKey(item.No_Solicitud)) ||
      "Sin categoría";

    appendDocument({
      type: "gasto",
      year,
      documentNumber,
      action: item.accion_texto_completo,
      justification: item.descripcion,
      status: item.Estado_Pedido,
      estimatedAmount: item.Total_Costo_Estimado,
      realAmount: item.Total_Gasto,
      sortDate: item.fecha_gasto,
      detail: {
        kind: "gasto",
        unit: text(item.Unidad),
        applicant: text(item.Solicitante),
        date: toDate(item.fecha_gasto),
        requestType: text(item.Tipo_Pedido),
        subproduct: text(item.Subproducto),
        category,
        rows: [
          {
            description: text(item.descripcion),
            totalQuantity: Number(item.Cantidad_total) || 0,
            paidQuantity: Number(item.Cantidad_Pagada) || 0,
            unitCost: Number(item.Costo_Unitario_Gasto) || 0,
            estimatedAmount: toAmount(item.Total_Costo_Estimado),
            realAmount: toRealAmount(item.Total_Gasto),
          },
        ],
      },
    });
  });

  viaticos.forEach((item) => {
    const year = Number(item.Año_Solicitud) || 0;
    const documentNumber = documentWithYear(item.no_solicitud, year);
    const realAmount =
      Number(item.costo_viatico || 0) + Number(item.Pasajes || 0);

    appendDocument({
      type: "viatico",
      year,
      documentNumber,
      action: item.Accion,
      justification: item.justificacion,
      status: item.Estado,
      estimatedAmount: item.costo_estimado,
      realAmount,
      sortDate: item.fecha_ing || item.fecha_ini,
      detail: {
        kind: "viatico",
        unit: text(item.Unidad),
        applicant: textOrNull(item.Solicitante),
        coordinator: text(item.Jefe_Director),
        submanager: text(item.Subgerente),
        creationDate: toDate(item.fecha_ing),
        startDate: toDate(item.fecha_ini),
        endDate: toDate(item.fecha_fin),
        startTime: Number(item.hora_ini) || 0,
        endTime: Number(item.hora_fin) || 0,
        destinations: text(item.destino)
          .split("-")
          .map((destination) => destination.trim())
          .filter(Boolean),
        usesVehicle: item.utiliza_vehiculo === 1,
        mileage: Number(item.Kilometraje) || 0,
        passages: Number(item.Pasajes) || 0,
        dailyAllowance: Number(item.cuota_diaria) || 0,
        estimatedCost: Number(item.costo_estimado) || 0,
        realCost: realAmount,
        enteredBy: text(item.usuario_ing),
      },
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
        generalStatus: document.generalStatus,
        year: document.year,
        detail: document.detail,
      }),
    );
};

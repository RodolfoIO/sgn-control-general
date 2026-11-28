import type {
  CategoriaGastoResponse,
  EstadoRequisicionesResponse,
  EstadoValeResponse,
  EstadoViaticoResponse,
} from "@/interfaces/budgetInfo.response";

export type BudgetActionDocumentType =
  | "requisicion"
  | "vale"
  | "gasto"
  | "viatico";

export interface BudgetActionDocumentLine {
  description: string;
  itemType: string;
  quantity: number;
  supplyCode: string | null;
  presentationCode: string | null;
  estimatedAmount: number;
  realAmount: number | null;
  supplier: string | null;
  purchaseOrder: string | null;
}

export interface BudgetActionRequisitionDetail {
  kind: "requisicion";
  unit: string;
  applicant: string;
  approvedBy: string;
  requestDate: Date | null;
  purchaseEntryDate: Date | null;
  purchaseStatus: string | null;
  observations: string;
  purchaseHistory: string;
  isMultiannual: boolean;
  lines: BudgetActionDocumentLine[];
}

export interface BudgetActionVoucherDetail {
  kind: "vale";
  unit: string;
  applicant: string;
  submanager: string;
  date: Date | null;
  lines: BudgetActionDocumentLine[];
}

export interface BudgetActionExpenseRow {
  description: string;
  totalQuantity: number;
  paidQuantity: number;
  unitCost: number;
  estimatedAmount: number;
  realAmount: number | null;
}

export interface BudgetActionExpenseDetail {
  kind: "gasto";
  unit: string;
  applicant: string;
  date: Date | null;
  requestType: string;
  subproduct: string;
  category: string;
  rows: BudgetActionExpenseRow[];
}

export interface BudgetActionTravelDetail {
  kind: "viatico";
  unit: string;
  applicant: string | null;
  coordinator: string;
  submanager: string;
  creationDate: Date | null;
  startDate: Date | null;
  endDate: Date | null;
  startTime: number;
  endTime: number;
  destinations: string[];
  usesVehicle: boolean;
  mileage: number;
  passages: number;
  dailyAllowance: number;
  estimatedCost: number;
  realCost: number;
  enteredBy: string;
}

export type BudgetActionDocumentDetail =
  | BudgetActionRequisitionDetail
  | BudgetActionVoucherDetail
  | BudgetActionExpenseDetail
  | BudgetActionTravelDetail;

export interface BudgetActionDocument {
  id: string;
  type: BudgetActionDocumentType;
  action: string;
  actionKey: string;
  documentNumber: string;
  justification: string;
  estimatedAmount: number;
  realAmount: number | null;
  status: string;
  generalStatus: string | null;
  year: number;
  detail: BudgetActionDocumentDetail;
}

export interface BudgetActionDocumentCatalogs {
  estadoRequisiciones: EstadoRequisicionesResponse[];
  estadoVales: EstadoValeResponse[];
  estadoViaticos: EstadoViaticoResponse[];
  categoriaGastos: CategoriaGastoResponse[];
}

export interface BudgetActionSourceError {
  type: BudgetActionDocumentType;
  label: string;
  message: string;
}

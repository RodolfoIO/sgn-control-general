export type BudgetActionDocumentType =
  | "requisicion"
  | "vale"
  | "gasto"
  | "viatico";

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
  year: number;
}

export interface BudgetActionSourceError {
  type: BudgetActionDocumentType;
  label: string;
  message: string;
}

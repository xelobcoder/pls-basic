export interface PaymentItem {
  paymentMode: string;
  amount: number;
  transactionCode?: string;
}

export interface PaymentHistory {
  id: number;
  billingId: string;
  transactionType: string;
  paymentModeId: number;
  paymentModeRef: {
    id: number;
    name: string;
    description: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  };
  amount: number;
  transactionCode?: string;
  createdBy: number;
  createdAt: string;
}

export interface PaymentStatus {
  isFullyPaid: boolean;
  remainingAmount: number;
  totalPaid: number;
  totalPayable: number;
}

export interface PaymentHistoryResponse {
  paymentStatus: PaymentStatus;
  payments: PaymentHistory[];
}
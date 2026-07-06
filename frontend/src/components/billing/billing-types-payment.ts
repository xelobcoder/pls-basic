export interface Billing {
    id: number
    billingId: string
    patientId: string
    totalPaid: number
    totalPayable: number
    totalDiscount: number
    totalRefunded: number
    billingDate: string
    createdAt: string
    updatedAt: string
}

export interface PaymentMode {
    id: number
    name: string
    description: string
    isActive: boolean
    createdAt: string
    updatedAt: string
}

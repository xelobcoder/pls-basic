export interface PaymentMode {
  id: number
  name: string
}

export interface PaymentItem {
  paymentMode?: string
  amount?: number
}

export interface Service {
  id: number
  testId: string
  name: string
  price: number
  panelName: string
  refunded: boolean
  refundAmount: number
  billedBy: string
  createdAt: string
  updatedAt: string
}

export interface Client {
  id: number
  patientId: string
  firstname: string
  lastname: string
  middlename: string
  dateOfBirth: string
  age: number
  ageType: string
  gender: string
  mobile: string
  whatAppcontact: string
}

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
  client: Client
  services: Service[]
}
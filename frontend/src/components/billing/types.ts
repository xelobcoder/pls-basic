export interface Organization {
  id: number
  name: string
  code: string
  type: string
  address: string
  phone: string
  email: string
  contactPerson: string
  photo?: string
  status: string
  createdAt: string
  updatedAt: string
}

export interface TestPanel {
  primKey: number
  testId: string
  name: string
  category: number
  hasDrugs: boolean
  price: number
  corporatePrice: number
  nhisPrice: number
  phisPrice: number
  staffPrice: number
  insurancePrice: number
  partnerPrice: number
}

export type CartItem = TestPanel

export interface Practitioner {
  id: number
  organizationId: number
  code: string
  title: string
  firstName: string
  lastName: string
  occupation: string
  phone: string
  email: string
  status: string
  createdAt: string
  updatedAt: string
  organizationName: string
}

export interface Patient {
  id: number
  patientId: string
  firstname: string
  lastname: string
  photo?: string
  middlename: string
  dateOfBirth: string
  age: number
  ageType: string
  gender: string
  mobile: string
  whatAppcontact: string
  email: string
  occupation: string
  patientOrganization: string
  maritalstatus: string
  refered: string
}

export interface TransactionType {
  type: "organization" | "practitioner" | "walking"
  id?: number
}

export interface ApiResponse<T> {
  data: T[]
  meta: {
    lastPage: number
    page: number
    pageSize: number
    total: number
  }
}
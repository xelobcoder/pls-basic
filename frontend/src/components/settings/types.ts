import * as z from "zod"

export interface TestPanel {
  primKey?: number
  testId: string
  name: string
  category: number
  hasDrugs: boolean
  isService?: boolean
  price: number
  corporatePrice: number
  nhisPrice: number
  phisPrice: number
  staffPrice: number
  insurancePrice: number
  partnerPrice: number
  reportTitle: string
  method: string
  instrumentation: string
  useLiterature: boolean
  literature: string
}

export interface Category {
  id: number
  category: string
  description: string
}

export interface TestPanelRequest {
  primKey?: number
  testId: string
  name: string
  category: number
  hasDrugs: boolean
  isService?: boolean
  price: number
  corporatePrice: number
  nhisPrice: number
  phisPrice: number
  staffPrice: number
  insurancePrice: number
  partnerPrice: number
  reportTitle: string
  method: string
  instrumentation: string
  useLiterature: boolean
  literature: string
}

export const testPanelSchema = z.object({
  testId: z.string().min(0, "Test ID must be at least 2 characters").optional(),
  name: z.string().min(2, "Name must be at least 2 characters"),
  category: z.number().min(1, "Category is required"),
  hasDrugs: z.boolean(),
  isService: z.boolean().optional(),
  price: z.number().min(0, "Price must be positive"),
  corporatePrice: z.number().min(0, "Corporate price must be positive"),
  nhisPrice: z.number().min(0, "NHIS price must be positive"),
  phisPrice: z.number().min(0, "PHIS price must be positive"),
  staffPrice: z.number().min(0, "Staff price must be positive"),
  insurancePrice: z.number().min(0, "Insurance price must be positive"),
  partnerPrice: z.number().min(0, "Partner price must be positive"),
  reportTitle: z.string().max(300).optional(),
  method: z.string().max(300).optional(),
  instrumentation: z.string().max(300).optional(),
  useLiterature: z.boolean(),
  literature: z.string().optional(),
})
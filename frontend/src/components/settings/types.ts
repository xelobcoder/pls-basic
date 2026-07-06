import * as z from "zod"

export interface TestPanel {
  primKey?: number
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
  price: number
  corporatePrice: number
  nhisPrice: number
  phisPrice: number
  staffPrice: number
  insurancePrice: number
  partnerPrice: number
}

export const testPanelSchema = z.object({
  testId: z.string().min(0, "Test ID must be at least 2 characters").optional(),
  name: z.string().min(2, "Name must be at least 2 characters"),
  category: z.number().min(1, "Category is required"),
  hasDrugs: z.boolean(),
  price: z.number().min(0, "Price must be positive"),
  corporatePrice: z.number().min(0, "Corporate price must be positive"),
  nhisPrice: z.number().min(0, "NHIS price must be positive"),
  phisPrice: z.number().min(0, "PHIS price must be positive"),
  staffPrice: z.number().min(0, "Staff price must be positive"),
  insurancePrice: z.number().min(0, "Insurance price must be positive"),
  partnerPrice: z.number().min(0, "Partner price must be positive"),
})
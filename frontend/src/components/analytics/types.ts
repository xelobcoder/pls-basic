export interface DailyRevenue {
  date: string
  revenue: number
  refunds: number
  discounts: number
  transactions: number
}

export interface AnalyticsData {
  totalRevenue: number
  totalRefunds: number
  netRevenue: number
  totalDiscounts: number
  transactionCount: number
  startDate: string
  endDate: string
  dailyRevenue: DailyRevenue[]
}
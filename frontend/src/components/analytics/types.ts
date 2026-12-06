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

export interface DailyLabTrend {
  date: string
  revenue: number
  collected: number
  refunds: number
  discounts: number
  transactions: number
  testsOrdered: number
  testsValidated: number
}

export interface PaymentStatusBreakdown {
  paidCount: number
  partialCount: number
  pendingCount: number
  cancelledCount: number
  paidAmount: number
  partialAmount: number
  pendingAmount: number
}

export interface PaymentModeStat {
  modeName: string
  count: number
  amount: number
}

export interface LabOperationsSummary {
  totalTests: number
  pendingTests: number
  completedTests: number
  validatedTests: number
  refundedTests: number
  completionRate: number
  validationRate: number
  avgEntryTatHours: number
  avgValidationTatHours: number
}

export interface TopPanelStat {
  testId: string
  panelName: string
  categoryName: string
  count: number
  validatedCount: number
  refundCount: number
  totalAmount: number
}

export interface CategoryStat {
  categoryName: string
  count: number
  totalAmount: number
}

export interface ReferralSourceStat {
  source: string
  count: number
  totalAmount: number
}

export interface ReferrerLeaderStat {
  id: number
  name: string
  subtitle: string
  count: number
  totalAmount: number
}

export interface GenderStat {
  gender: string
  count: number
}

export interface LaboratoryOverviewAnalytics {
  startDate: string
  endDate: string
  totalRevenue: number
  totalCollected: number
  outstandingBalance: number
  totalRefunds: number
  totalDiscounts: number
  netRevenue: number
  transactionCount: number
  averageTicket: number
  collectionRate: number
  uniquePatients: number
  paymentStatuses: PaymentStatusBreakdown
  paymentModes: PaymentModeStat[]
  labOperations: LabOperationsSummary
  dailyTrends: DailyLabTrend[]
  topPanels: TopPanelStat[]
  categoryBreakdown: CategoryStat[]
  referralSources: ReferralSourceStat[]
  topPractitioners: ReferrerLeaderStat[]
  topOrganizations: ReferrerLeaderStat[]
  genderBreakdown: GenderStat[]
}

'use client'

import { DollarSign } from 'lucide-react'
import TestPanelBulkPricing from '@/components/settings/test-panel-bulk-pricing'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function BulkPricingSettingsPage() {
  return (
    <SettingsPageShell
      title="Bulk Pricing"
      subtitle="Update standard, corporate, NHIS, PHIS, staff, insurance, and partner pricing across all test panels."
      icon={DollarSign}
    >
      <TestPanelBulkPricing />
    </SettingsPageShell>
  )
}

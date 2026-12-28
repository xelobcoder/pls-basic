'use client'

import { Alert } from 'react-bootstrap'
import { FileCheck2 } from 'lucide-react'
import { useApp } from '@/context/AppContext'
import ReportSettingsPanel from '@/components/settings/report-settings'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function ReportSettingsPage() {
  const { user } = useApp()

  return (
    <SettingsPageShell
      title="Report Settings"
      subtitle="Customize laboratory report header layouts, table styling, abnormal flags, watermarks, and disclaimers."
      icon={FileCheck2}
    >
      {['admin', 'superadmin', 'developer'].includes(user?.role || '') ? (
        <ReportSettingsPanel />
      ) : (
        <Alert variant="warning">Administrator access is required to modify report settings.</Alert>
      )}
    </SettingsPageShell>
  )
}

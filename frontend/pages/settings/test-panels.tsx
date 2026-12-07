'use client'

import { FlaskConical } from 'lucide-react'
import TestPanelSettings from '@/components/settings/test-panel-settings'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function TestPanelsSettingsPage() {
  return (
    <div className="testPanelsPage">
      <SettingsPageShell
        title="Test Panels"
        subtitle="Create and configure laboratory test panels, parameter rules, and clinical reference ranges."
        icon={FlaskConical}
      >
        <TestPanelSettings />
      </SettingsPageShell>
    </div>
  )
}

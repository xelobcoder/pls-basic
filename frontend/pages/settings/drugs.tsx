'use client'

import { Pill } from 'lucide-react'
import DrugsSettings from '@/components/settings/drugs-settings'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function DrugsSettingsPage() {
  return (
    <SettingsPageShell
      title="Drugs & Antibiotics"
      subtitle="Manage antimicrobial agents and drug categories for microbiology sensitivity testing."
      icon={Pill}
    >
      <div className="pls-card p-4">
        <DrugsSettings />
      </div>
    </SettingsPageShell>
  )
}

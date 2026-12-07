'use client'

import { Building2 } from 'lucide-react'
import FacillityProfile from '@/components/settings/facillityprofile'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function FacilityProfileSettingsPage() {
  return (
    <SettingsPageShell
      title="Facility Profile"
      subtitle="Configure laboratory name, address, phone numbers, email, and letterhead logo."
      icon={Building2}
    >
      <div className="pls-form-surface">
        <FacillityProfile />
      </div>
    </SettingsPageShell>
  )
}

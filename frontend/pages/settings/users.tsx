'use client'

import { UserCog } from 'lucide-react'
import UserSettings from '@/components/settings/user-settings'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function UsersSettingsPage() {
  return (
    <div className="usersSettingsPage">
      <SettingsPageShell
        title="Users & Roles"
        subtitle="Create staff accounts, assign clinical and administrative roles, and manage access status."
        icon={UserCog}
      >
        <UserSettings />
      </SettingsPageShell>
    </div>
  )
}

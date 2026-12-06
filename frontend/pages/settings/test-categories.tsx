'use client'

import { Tags } from 'lucide-react'
import TestCategorySettings from '@/components/settings/test-category-settings'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function TestCategoriesSettingsPage() {
  return (
    <SettingsPageShell
      title="Test Categories"
      subtitle="Organize laboratory departments and investigation categories."
      icon={Tags}
    >
      <div className="pls-card p-4">
        <TestCategorySettings />
      </div>
    </SettingsPageShell>
  )
}

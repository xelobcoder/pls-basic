'use client'

import { Tags } from 'lucide-react'
import TestCategorySettings from '@/components/settings/test-category-settings'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function TestCategoriesSettingsPage() {
  return (
    <div className="testCategoriesPage">
      <SettingsPageShell
        title="Test Categories"
        subtitle="Organize laboratory departments and investigation categories."
        icon={Tags}
      >
        <TestCategorySettings />
      </SettingsPageShell>
    </div>
  )
}

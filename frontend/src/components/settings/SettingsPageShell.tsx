'use client'

import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Settings as SettingsIcon } from 'lucide-react'

interface SettingsPageShellProps {
  title: string
  subtitle: string
  icon?: LucideIcon
  actions?: ReactNode
  children: ReactNode
}

export function SettingsPageShell({
  title,
  subtitle,
  icon: Icon = SettingsIcon,
  actions,
  children,
}: SettingsPageShellProps) {
  return (
    <div className="pls-page-container">
      <div className="pls-page-header">
        <div className="pls-page-title-group">
          <h1 className="pls-page-title">
            <Icon className="pls-page-title-icon" size={24} />
            {title}
          </h1>
          <p className="pls-page-subtitle">{subtitle}</p>
        </div>
        {actions ? <div className="pls-page-actions">{actions}</div> : null}
      </div>
      {children}
    </div>
  )
}

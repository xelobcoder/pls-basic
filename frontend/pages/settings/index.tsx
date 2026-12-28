'use client'

import { useEffect, useState } from 'react'
import { Button, Form } from 'react-bootstrap'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { Download, Palette, Settings as SettingsIcon, ShieldCheck } from 'lucide-react'
import {
  FONT_OPTIONS,
  REPORT_FONT_OPTIONS,
  LAYOUT_OPTIONS,
  PRIMARY_COLOR_OPTIONS,
  useLayoutPreference,
  type AppearanceSettings,
  type PrimaryColorPreference,
} from '@/hooks/useLayoutPreference'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function SettingsPage() {
  const [backingUp, setBackingUp] = useState(false)
  const { user } = useApp()
  const {
    settings: appearance,
    saveAppearance,
    isSaving: savingAppearance,
    error: appearanceError,
  } = useLayoutPreference(user?.employeeid)
  const [appearanceDraft, setAppearanceDraft] = useState<AppearanceSettings>(appearance)

  useEffect(() => {
    setAppearanceDraft(appearance)
  }, [appearance])

  async function saveAppearanceSettings() {
    try {
      await saveAppearance(appearanceDraft)
      toast.success('Appearance settings saved')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save appearance settings')
    }
  }

  async function downloadBackup() {
    setBackingUp(true)
    try {
      const response = await fetch('/api/backend/maintenance/backup', { method: 'POST' })
      if (!response.ok) throw new Error('Unable to create a verified backup')
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = `primebasic-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`
      link.click()
      URL.revokeObjectURL(url)
      toast.success('Verified backup downloaded')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Backup failed')
    } finally {
      setBackingUp(false)
    }
  }

  return (
    <SettingsPageShell
      title="General & Appearance Settings"
      subtitle="Manage application layout, system typography, report font defaults, and verified SQLite database backups."
      icon={SettingsIcon}
      actions={
        ['admin', 'manager', 'superadmin', 'developer'].includes(user?.role || '') ? (
          <Button
            variant="outline-secondary"
            size="sm"
            disabled={backingUp}
            onClick={downloadBackup}
            className="d-flex align-items-center gap-2"
          >
            <Download size={16} />
            {backingUp ? 'Verifying Backup...' : 'Download Verified Backup'}
          </Button>
        ) : undefined
      }
    >
      {['admin', 'superadmin', 'developer'].includes(user?.role || '') ? (
        <div className="pls-card p-4">
          <div className="d-flex align-items-center gap-2 mb-3 pb-2 border-bottom">
            <Palette size={18} style={{ color: 'var(--pps-primary)' }} />
            <h2 className="h6 fw-bold mb-0">Appearance &amp; Typography</h2>
          </div>
          {appearanceError ? (
            <div role="alert" className="text-danger small mb-2">
              {appearanceError}
            </div>
          ) : null}
          <div className="row g-3 mb-3">
            <Form.Group controlId="application-primary-color" className="col-md-3">
              <Form.Label className="small fw-semibold">Primary Color</Form.Label>
              <Form.Select
                value={appearanceDraft.primaryColor || 'ghana-blue'}
                onChange={event =>
                  setAppearanceDraft(current => ({
                    ...current,
                    primaryColor: event.target.value as PrimaryColorPreference,
                  }))
                }
              >
                {PRIMARY_COLOR_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="application-layout" className="col-md-3">
              <Form.Label className="small fw-semibold">Application Layout</Form.Label>
              <Form.Select
                value={appearanceDraft.layout}
                onChange={event =>
                  setAppearanceDraft(current => ({
                    ...current,
                    layout: event.target.value as AppearanceSettings['layout'],
                  }))
                }
              >
                {LAYOUT_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="application-font" className="col-md-3">
              <Form.Label className="small fw-semibold">Application Font Family</Form.Label>
              <Form.Select
                value={appearanceDraft.fontFamily}
                onChange={event =>
                  setAppearanceDraft(current => ({ ...current, fontFamily: event.target.value }))
                }
              >
                {FONT_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="report-font" className="col-md-3">
              <Form.Label className="small fw-semibold">Report Font Family</Form.Label>
              <Form.Select
                value={appearanceDraft.reportFontFamily}
                onChange={event =>
                  setAppearanceDraft(current => ({
                    ...current,
                    reportFontFamily: event.target.value,
                  }))
                }
              >
                {REPORT_FONT_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          </div>
          <Button size="sm" disabled={savingAppearance} onClick={saveAppearanceSettings} className="px-3">
            {savingAppearance ? 'Saving...' : 'Save Appearance'}
          </Button>
        </div>
      ) : (
        <div className="pls-card p-4 d-flex align-items-center gap-3">
          <ShieldCheck size={22} style={{ color: 'var(--pps-primary)' }} />
          <div className="small text-muted">
            Application appearance and typography are managed by an administrator. Select any configuration section from the Settings menu in the sidebar.
          </div>
        </div>
      )}
    </SettingsPageShell>
  )
}

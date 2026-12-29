'use client'

import { useEffect, useState } from 'react'
import { Alert, Button, Form, Modal, Spinner } from 'react-bootstrap'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { customPost } from '@/lib/api'
import { AlertTriangle, Download, Palette, RotateCcw, Settings as SettingsIcon, ShieldCheck } from 'lucide-react'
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
  const [showResetModal, setShowResetModal] = useState(false)
  const [resetConfirmText, setResetConfirmText] = useState('')
  const [resetting, setResetting] = useState(false)
  const { user } = useApp()
  const isSuperAdmin = user?.role === 'superadmin'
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

  async function handleFactoryReset() {
    if (resetConfirmText.trim() !== 'RESET') {
      toast.warning('Type RESET to confirm')
      return
    }
    setResetting(true)
    try {
      const res = await customPost<{ success?: boolean; backupPath?: string; message?: string }>({
        path: '/maintenance/factory-reset',
        body: { confirmation: 'RESET' },
      })
      toast.success(res.message || 'Factory reset complete. Redirecting to setup...')
      setShowResetModal(false)
      setResetConfirmText('')
      try {
        await fetch('/api/auth/logout', { method: 'POST' })
      } catch {
        // Proceed to setup even if logout call fails after roles table is cleared.
      }
      window.location.replace('/authentication/setup')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Factory reset failed')
    } finally {
      setResetting(false)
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

      {isSuperAdmin ? (
        <div className="pls-card p-4 mt-3 border border-danger-subtle">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <div className="d-flex align-items-center gap-2 text-danger mb-1">
                <AlertTriangle size={18} />
                <h2 className="h6 fw-bold mb-0">Danger Zone — Factory Reset</h2>
              </div>
              <p className="small text-muted mb-0">
                Creates a verified backup automatically, then clears all login credentials, patients, billings, results, and sync queues. The <strong>Master Catalogue</strong> is preserved so the app returns to first-run setup.
              </p>
            </div>
            <Button
              variant="outline-danger"
              size="sm"
              className="d-flex align-items-center gap-2"
              onClick={() => {
                setResetConfirmText('')
                setShowResetModal(true)
              }}
            >
              <RotateCcw size={15} />
              Factory Reset
            </Button>
          </div>
        </div>
      ) : null}

      <Modal show={showResetModal} onHide={() => !resetting && setShowResetModal(false)} centered>
        <Modal.Header closeButton={!resetting}>
          <Modal.Title className="h6 fw-bold text-danger d-flex align-items-center gap-2 mb-0">
            <AlertTriangle size={18} />
            Confirm Factory Reset
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Alert variant="warning" className="small py-2">
            A verified backup will be saved automatically in your <code>backups</code> folder before clearing operational data.
          </Alert>
          <p className="small mb-2">
            This will delete <strong>all login accounts, patients, billings, results, ultrasound templates, and sync settings</strong>. Your <strong>Master Catalogue</strong> will remain intact.
          </p>
          <Form.Group controlId="factory-reset-confirm">
            <Form.Label className="small fw-semibold">
              Type <code>RESET</code> to confirm
            </Form.Label>
            <Form.Control
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="RESET"
              autoFocus
              disabled={resetting}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" size="sm" disabled={resetting} onClick={() => setShowResetModal(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={resetting || resetConfirmText.trim() !== 'RESET'}
            onClick={handleFactoryReset}
          >
            {resetting ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Resetting...
              </>
            ) : (
              'Reset Application'
            )}
          </Button>
        </Modal.Footer>
      </Modal>
    </SettingsPageShell>
  )
}

"use client"
import { useState, Suspense, lazy, useEffect } from "react"
import { Button, Card, Form } from "react-bootstrap"
import { toast } from "sonner"
import { getReceiptPreferences, setReceiptPreferences, type ReceiptPrintMode } from "@/lib/receipt-preferences"
import { useApp } from '@/context/AppContext'
import { Download, Settings as SettingsIcon, Palette } from 'lucide-react'
import { FONT_OPTIONS, REPORT_FONT_OPTIONS, LAYOUT_OPTIONS, useLayoutPreference, type AppearanceSettings } from '@/hooks/useLayoutPreference'


// Lazy load tab contents
const TestPanelSettings = lazy(() => import('@/components/settings/test-panel-settings'))
const TestPanelBulkPricing = lazy(() => import('@/components/settings/test-panel-bulk-pricing'))
const TestCategorySettings = lazy(() => import('@/components/settings/test-category-settings'))
const DrugsSettings = lazy(() => import('@/components/settings/drugs-settings'))
const UserSettings = lazy(() => import('@/components/settings/user-settings'))
const FacillityProfile = lazy(() => import('@/components/settings/facillityprofile'))
const ReportSettingsPanel = lazy(() => import('@/components/settings/report-settings'))


const LoadingFallback = () => (
  <div className="d-flex align-items-center justify-content-center p-4">
    <div className="spinner-border" role="status">
      <span className="visually-hidden">Loading...</span>
    </div>
  </div>
)

export default function SettingsPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState("test-panel")
  const [receiptMode, setReceiptMode] = useState<ReceiptPrintMode>('thermal')
  const [backingUp, setBackingUp] = useState(false)
  const { user } = useApp()
  const { settings: appearance, saveAppearance, isSaving: savingAppearance, error: appearanceError } = useLayoutPreference(user?.employeeid)
  const [appearanceDraft, setAppearanceDraft] = useState<AppearanceSettings>(appearance)
  useEffect(() => { setAppearanceDraft(appearance) }, [appearance])

  async function saveAppearanceSettings() {
    try { await saveAppearance(appearanceDraft); toast.success('Appearance settings saved') }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to save appearance settings') }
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
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Backup failed') }
    finally { setBackingUp(false) }
  }

  useEffect(() => {
    const preferences = getReceiptPreferences()
    setReceiptMode(preferences.mode)
  }, [])

  const handleSaveSettings = () => {
    try {
      setIsLoading(true)
      setReceiptPreferences({ mode: receiptMode })
      toast.success('Settings saved')
    } catch {
      toast.error('Failed to save settings')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancel = () => {
    const preferences = getReceiptPreferences()
    setReceiptMode(preferences.mode)
    toast.message('Settings reset')
  }

  return (
    <div className="pls-page-container">
      <div className="pls-page-header">
        <div className="pls-page-title-group">
          <h1 className="pls-page-title">
            <SettingsIcon className="pls-page-title-icon" size={24} />
            Laboratory Settings & Configuration
          </h1>
          <p className="pls-page-subtitle">
            Configure diagnostic test panels, pricing structures, user roles, facility details, and system appearance.
          </p>
        </div>
        <div className="pls-page-actions">
          {['admin', 'manager'].includes(user?.role || '') && (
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
          )}
        </div>
      </div>

      {user?.role === 'admin' && (
        <div className="pls-card p-4">
          <div className="d-flex align-items-center gap-2 mb-3 pb-2 border-bottom">
            <Palette size={18} className="text-primary" />
            <h2 className="h6 fw-bold mb-0 text-dark">Appearance & Theme Branding</h2>
          </div>
          {appearanceError && <div role="alert" className="text-danger small mb-2">{appearanceError}</div>}
          <div className="row g-3 mb-3">
            <Form.Group controlId="application-layout" className="col-md-4">
              <Form.Label className="small fw-semibold">Application Layout</Form.Label>
              <Form.Select
                value={appearanceDraft.layout}
                onChange={event => setAppearanceDraft(current => ({ ...current, layout: event.target.value as AppearanceSettings['layout'] }))}
              >
                {LAYOUT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="application-font" className="col-md-4">
              <Form.Label className="small fw-semibold">Application Font Family</Form.Label>
              <Form.Select
                value={appearanceDraft.fontFamily}
                onChange={event => setAppearanceDraft(current => ({ ...current, fontFamily: event.target.value }))}
              >
                {FONT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="report-font" className="col-md-4">
              <Form.Label className="small fw-semibold">Report Font Family</Form.Label>
              <Form.Select
                value={appearanceDraft.reportFontFamily}
                onChange={event => setAppearanceDraft(current => ({ ...current, reportFontFamily: event.target.value }))}
              >
                {REPORT_FONT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Form.Select>
            </Form.Group>
          </div>
          <Button size="sm" disabled={savingAppearance} onClick={saveAppearanceSettings} className="px-3">
            {savingAppearance ? 'Saving...' : 'Save Appearance'}
          </Button>
        </div>
      )}

      {/* Tabs navigation */}
      <div className="pls-card p-2">
        <ul className="nav nav-pills gap-1 flex-wrap" role="tablist">
          {[
            { id: 'test-panel', label: 'Test Panels', adminOnly: false },
            { id: 'test-panel-bulk-pricing', label: 'Bulk Pricing', adminOnly: false },
            { id: 'test-category', label: 'Test Categories', adminOnly: false },
            { id: 'drugs', label: 'Drugs & Antibiotics', adminOnly: false },
            { id: 'users', label: 'Users & Roles', adminOnly: false },
            { id: 'facillityprofile', label: 'Facility Profile', adminOnly: false },
            { id: 'report-settings', label: 'Report Settings', adminOnly: true },
            { id: 'printing', label: 'Printing Preferences', adminOnly: false },
          ].filter(tab => !tab.adminOnly || user?.role === 'admin').map((tab) => (
            <li key={tab.id} className="nav-item" role="presentation">
              <button
                className={`btn btn-sm ${activeTab === tab.id ? 'btn-primary text-white fw-semibold' : 'btn-light text-dark'}`}
                onClick={() => setActiveTab(tab.id)}
                type="button"
                style={{ borderRadius: '6px', padding: '6px 14px' }}
              >
                {tab.label}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="pls-card p-4">

        <div className="tab-content mt-4">
          {activeTab === 'test-panel' && (
            <div className="tab-pane active">
              <Suspense fallback={<LoadingFallback />}>
                <TestPanelSettings />
              </Suspense>
            </div>
          )}
          {activeTab === 'test-panel-bulk-pricing' && (
            <div className="tab-pane active">
              <Suspense fallback={<LoadingFallback />}>
                <TestPanelBulkPricing />
              </Suspense>
            </div>
          )}
          {activeTab === 'test-category' && (
            <div className="tab-pane active">
              <Suspense fallback={<LoadingFallback />}>
                <TestCategorySettings />
              </Suspense>
            </div>
          )}
          {activeTab === 'drugs' && (
            <div className="tab-pane active">
              <Suspense fallback={<LoadingFallback />}>
                <DrugsSettings />
              </Suspense>
            </div>
          )}
          {activeTab === 'users' && (
            <div className="tab-pane active">
              <Suspense fallback={<LoadingFallback />}>
                <UserSettings />
              </Suspense>
            </div>
          )}
          {activeTab === 'facillityprofile' && (
            <div className="tab-pane active">
              <Suspense fallback={<LoadingFallback />}>
                <FacillityProfile />
              </Suspense>
            </div>
          )}
          {activeTab === 'report-settings' && (
            <div className="tab-pane active">
              <Suspense fallback={<LoadingFallback />}>
                <ReportSettingsPanel />
              </Suspense>
            </div>
          )}
          {activeTab === 'printing' && (
            <div className="tab-pane active">
              <Card className="border-0 shadow-sm">
                <Card.Body>
                  <Card.Title className="mb-2">Receipt Printing</Card.Title>
                  <p className="text-muted small mb-3">
                    Choose the default receipt style that will be opened automatically after successful billing.
                  </p>
                  <Form>
                    <Form.Label className="fw-semibold">Default Receipt Type</Form.Label>
                    <div className="d-flex flex-column gap-2">
                      <Form.Check
                        type="radio"
                        id="receipt-thermal"
                        name="receiptType"
                        checked={receiptMode === 'thermal'}
                        onChange={() => setReceiptMode('thermal')}
                        label="Thermal 80mm"
                      />
                      <Form.Check
                        type="radio"
                        id="receipt-a4"
                        name="receiptType"
                        checked={receiptMode === 'a4'}
                        onChange={() => setReceiptMode('a4')}
                        label="Standard A4"
                      />
                    </div>
                  </Form>
                </Card.Body>
              </Card>
            </div>
          )}
        </div>

        {activeTab !== 'report-settings' && (
          <div className="d-flex justify-content-end gap-2 mt-4">
            <Button variant="outline-secondary" size="sm" onClick={handleCancel}>Cancel</Button>
            <Button variant="outline-primary" size="sm" onClick={handleSaveSettings} disabled={isLoading}>
              {isLoading ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
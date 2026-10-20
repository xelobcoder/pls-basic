"use client"
import { useState, Suspense, lazy, useEffect } from "react"
import { Button, Card, Form } from "react-bootstrap"
import { toast } from "sonner"
import { getReceiptPreferences, setReceiptPreferences, type ReceiptPrintMode } from "@/lib/receipt-preferences"
import { useApp } from '@/context/AppContext'
import { Download } from 'lucide-react'
import { FONT_OPTIONS, REPORT_FONT_OPTIONS, LAYOUT_OPTIONS, useLayoutPreference, type AppearanceSettings } from '@/hooks/useLayoutPreference'


// Lazy load tab contents
const TestPanelSettings = lazy(() => import('@/components/settings/test-panel-settings'))
const TestPanelBulkPricing = lazy(() => import('@/components/settings/test-panel-bulk-pricing'))
const TestCategorySettings = lazy(() => import('@/components/settings/test-category-settings'))
const DrugsSettings = lazy(() => import('@/components/settings/drugs-settings'))
const UserSettings = lazy(() => import('@/components/settings/user-settings'))
const FacillityProfile = lazy(() => import('@/components/settings/facillityprofile'))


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
    <div className="container">
      <div className="mb-4">
        <div className="mb-4">
          <h2 className="h3 fw-bold">Settings</h2>
          {user?.role === 'admin' && <section aria-label="Application appearance" className="border-bottom pb-3 mb-3">
            <h3 className="h6">Appearance</h3>
            {appearanceError && <div role="alert" className="text-danger">{appearanceError}</div>}
            <div className="row g-3 mb-3">
              <Form.Group controlId="application-layout" className="col-md-4"><Form.Label>Application Layout</Form.Label><Form.Select value={appearanceDraft.layout} onChange={event => setAppearanceDraft(current => ({ ...current, layout: event.target.value as AppearanceSettings['layout'] }))}>{LAYOUT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</Form.Select></Form.Group>
              <Form.Group controlId="application-font" className="col-md-4"><Form.Label>Application Font Family</Form.Label><Form.Select value={appearanceDraft.fontFamily} onChange={event => setAppearanceDraft(current => ({ ...current, fontFamily: event.target.value }))}>{FONT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</Form.Select></Form.Group>
              <Form.Group controlId="report-font" className="col-md-4"><Form.Label>Report Font Family</Form.Label><Form.Select value={appearanceDraft.reportFontFamily} onChange={event => setAppearanceDraft(current => ({ ...current, reportFontFamily: event.target.value }))}>{REPORT_FONT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</Form.Select></Form.Group>
            </div><Button size="sm" disabled={savingAppearance} onClick={saveAppearanceSettings}>{savingAppearance ? 'Saving...' : 'Save Appearance'}</Button>
          </section>}
          {['admin', 'manager'].includes(user?.role || '') && <Button variant="outline-secondary" size="sm" disabled={backingUp} onClick={downloadBackup}><Download size={16} className="me-2" />{backingUp ? 'Verifying Backup...' : 'Download Backup'}</Button>}
          <p className="text-muted">Manage laboratory settings and configurations</p>
        </div>

        <ul className="nav nav-tabs" role="tablist">
          <li className="nav-item text-sm" role="presentation" style={{ fontSize: '13px' }}>
            <button
              className={`nav-link text-sm ${activeTab === 'test-panel' ? 'active' : ''}`}
              onClick={() => setActiveTab('test-panel')}
              type="button"
            >
              Test Panels
            </button>
          </li>
          <li className="nav-item text-sm" role="presentation" style={{ fontSize: '13px' }}>
            <button
              className={`nav-link text-sm ${activeTab === 'test-panel-bulk-pricing' ? 'active' : ''}`}
              onClick={() => setActiveTab('test-panel-bulk-pricing')}
              type="button"
            >
              Bulk Pricing
            </button>
          </li>
          <li className="nav-item text-sm" role="presentation" style={{ fontSize: '13px' }}>
            <button
              className={`nav-link text-sm ${activeTab === 'test-category' ? 'active' : ''}`}
              onClick={() => setActiveTab('test-category')}
              type="button"
            >
              Test Categories
            </button>
          </li>
          <li className="nav-item text-sm" role="presentation" style={{ fontSize: '13px' }}>
            <button
              className={`nav-link text-sm ${activeTab === 'drugs' ? 'active' : ''}`}
              onClick={() => setActiveTab('drugs')}
              type="button"
            >
              Drugs
            </button>
          </li>

          <li className="nav-item text-sm" role="presentation" style={{ fontSize: '13px' }}>
            <button
              className={`nav-link text-sm ${activeTab === 'users' ? 'active' : ''}`}
              onClick={() => setActiveTab('users')}
              type="button"
            >
              Users
            </button>
          </li>
          <li className="nav-item text-sm" role="presentation" style={{ fontSize: '13px' }}>
            <button
              className={`nav-link text-sm ${activeTab === 'facillityprofile' ? 'active' : ''}`}
              onClick={() => setActiveTab('facillityprofile')}
              type="button"
            >
              Facility Profile
            </button>
          </li>
          <li className="nav-item text-sm" role="presentation" style={{ fontSize: '13px' }}>
            <button
              className={`nav-link text-sm ${activeTab === 'printing' ? 'active' : ''}`}
              onClick={() => setActiveTab('printing')}
              type="button"
            >
              Printing
            </button>
          </li>
        </ul>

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

        <div className="d-flex justify-content-end gap-2 mt-4">
          <Button variant="outline-secondary" size="sm" onClick={handleCancel}>Cancel</Button>
          <Button variant="outline-primary" size="sm" onClick={handleSaveSettings} disabled={isLoading}>
            {isLoading ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  )
}
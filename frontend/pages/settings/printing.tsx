'use client'

import { useEffect, useState } from 'react'
import { Button, Form } from 'react-bootstrap'
import { Printer } from 'lucide-react'
import { toast } from 'sonner'
import { getReceiptPreferences, setReceiptPreferences, type ReceiptPrintMode } from '@/lib/receipt-preferences'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function PrintingSettingsPage() {
  const [receiptMode, setReceiptMode] = useState<ReceiptPrintMode>('thermal')
  const [autoPrintAfterBilling, setAutoPrintAfterBilling] = useState<boolean>(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const preferences = getReceiptPreferences()
    setReceiptMode(preferences.mode)
    setAutoPrintAfterBilling(preferences.autoPrintAfterBilling)
  }, [])

  function handleSave() {
    setSaving(true)
    try {
      setReceiptPreferences({ mode: receiptMode, autoPrintAfterBilling })
      toast.success('Printing preferences saved')
    } catch {
      toast.error('Failed to save printing preferences')
    } finally {
      setSaving(false)
    }
  }

  function handleReset() {
    const preferences = getReceiptPreferences()
    setReceiptMode(preferences.mode)
    setAutoPrintAfterBilling(preferences.autoPrintAfterBilling)
    toast.message('Preferences restored')
  }

  return (
    <SettingsPageShell
      title="Printing Preferences"
      subtitle="Configure receipt printing behavior and default paper format after billing payments."
      icon={Printer}
    >
      <div className="pls-card">
        <div className="px-4 py-3 border-bottom">
          <h2 className="mb-1" style={{ fontSize: 15, fontWeight: 700 }}>Receipt Printing</h2>
          <p className="text-muted small mb-0">
            Control whether receipts open automatically after billing and select your preferred receipt layout.
          </p>
        </div>

        <div className="p-4 d-flex flex-column gap-4">
          <div>
            <Form.Label className="fw-semibold">After Billing Completion</Form.Label>
            <div className="d-flex flex-column gap-2 mt-1">
              <Form.Check
                type="radio"
                id="receipt-auto-print-on"
                name="autoPrintAfterBilling"
                checked={autoPrintAfterBilling}
                onChange={() => {
                  setAutoPrintAfterBilling(true)
                  setReceiptPreferences({ mode: receiptMode, autoPrintAfterBilling: true })
                }}
                label="Print receipt automatically after billing"
              />
              <Form.Check
                type="radio"
                id="receipt-auto-print-off"
                name="autoPrintAfterBilling"
                checked={!autoPrintAfterBilling}
                onChange={() => {
                  setAutoPrintAfterBilling(false)
                  setReceiptPreferences({ mode: receiptMode, autoPrintAfterBilling: false })
                }}
                label="Do not print receipt automatically (bill only; manual print still available)"
              />
            </div>
          </div>

          <div>
            <Form.Label className="fw-semibold">Default Receipt Format</Form.Label>
            <div className="d-flex flex-column gap-2 mt-1">
              <Form.Check
                type="radio"
                id="receipt-thermal"
                name="receiptType"
                checked={receiptMode === 'thermal'}
                onChange={() => {
                  setReceiptMode('thermal')
                  setReceiptPreferences({ mode: 'thermal', autoPrintAfterBilling })
                }}
                label="POS / Thermal 80mm"
              />
              <Form.Check
                type="radio"
                id="receipt-a4"
                name="receiptType"
                checked={receiptMode === 'a4'}
                onChange={() => {
                  setReceiptMode('a4')
                  setReceiptPreferences({ mode: 'a4', autoPrintAfterBilling })
                }}
                label="Standard A4 Invoice Receipt"
              />
            </div>
          </div>
        </div>

        <div className="d-flex justify-content-end gap-2 px-4 py-3 border-top">
          <Button variant="outline-secondary" size="sm" onClick={handleReset}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Preferences'}
          </Button>
        </div>
      </div>
    </SettingsPageShell>
  )
}

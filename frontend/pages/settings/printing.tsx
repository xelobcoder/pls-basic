'use client'

import { useEffect, useState } from 'react'
import { Button, Card, Form } from 'react-bootstrap'
import { Printer } from 'lucide-react'
import { toast } from 'sonner'
import { getReceiptPreferences, setReceiptPreferences, type ReceiptPrintMode } from '@/lib/receipt-preferences'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

export default function PrintingSettingsPage() {
  const [receiptMode, setReceiptMode] = useState<ReceiptPrintMode>('thermal')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const preferences = getReceiptPreferences()
    setReceiptMode(preferences.mode)
  }, [])

  function handleSave() {
    setSaving(true)
    try {
      setReceiptPreferences({ mode: receiptMode })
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
    toast.message('Preferences restored')
  }

  return (
    <SettingsPageShell
      title="Printing Preferences"
      subtitle="Choose the default receipt paper format opened automatically after billing payments."
      icon={Printer}
    >
      <div className="pls-card p-4">
        <Card className="border-0 shadow-none">
          <Card.Body className="p-0">
            <Card.Title className="h6 fw-bold mb-2">Receipt Printing</Card.Title>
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
        <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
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

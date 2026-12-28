'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { Button } from 'react-bootstrap'
import { ArrowLeft, FlaskConical, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { customFetch, customPut } from '@/lib/api'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'
import { TestPanelForm, type TestPanelFormValues } from '@/components/settings/test-panel-form'
import type { Category, TestPanel, TestPanelRequest } from '@/components/settings/types'

export default function EditTestPanelPage() {
  const router = useRouter()
  const testId = Array.isArray(router.query.testId) ? router.query.testId[0] : router.query.testId

  const [panel, setPanel] = useState<TestPanel | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!testId) return
    async function load() {
      try {
        setIsLoading(true)
        const [panelRes, categoriesRes] = await Promise.all([
          customFetch<TestPanel>({ path: `/panels/test/${encodeURIComponent(testId!)}` }),
          customFetch<Category[]>({ path: '/categories' }),
        ])
        setPanel(panelRes)
        setCategories(Array.isArray(categoriesRes) ? categoriesRes : [])
      } catch {
        toast.error('Failed to load test panel')
      } finally {
        setIsLoading(false)
      }
    }
    void load()
  }, [testId])

  async function handleUpdate(values: TestPanelFormValues) {
    if (!testId) return
    try {
      setIsSubmitting(true)
      const payload: TestPanelRequest = {
        testId,
        name: values.name,
        category: values.category,
        hasDrugs: values.isService ? false : values.hasDrugs,
        isService: values.isService,
        price: values.price,
        corporatePrice: values.corporatePrice,
        nhisPrice: values.nhisPrice,
        phisPrice: values.phisPrice,
        staffPrice: values.staffPrice,
        insurancePrice: values.insurancePrice,
        partnerPrice: values.partnerPrice,
        reportTitle: values.reportTitle || '',
        method: values.method || '',
        instrumentation: values.instrumentation || '',
        useLiterature: values.useLiterature ?? false,
        literature: values.literature || '',
      }
      await customPut<TestPanel>({
        path: `/panels/test/${encodeURIComponent(testId)}`,
        body: payload,
      })
      toast.success('Test panel updated successfully')
      void router.push('/settings/test-panels')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update test panel')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <SettingsPageShell
      title={panel ? `Edit: ${panel.name}` : 'Edit Test Panel'}
      subtitle="Update panel details, report metadata, and pricing tiers."
      icon={FlaskConical}
      actions={
        <div className="d-flex gap-2">
          {testId ? (
            <Button
              variant="outline-primary"
              size="sm"
              onClick={() => router.push(`/settings/testcreationrule/${encodeURIComponent(testId)}`)}
              className="d-inline-flex align-items-center gap-1"
            >
              <SlidersHorizontal size={14} /> Manage Parameters
            </Button>
          ) : null}
          <Button variant="outline-secondary" size="sm" onClick={() => router.push('/settings/test-panels')} className="d-inline-flex align-items-center gap-1">
            <ArrowLeft size={14} /> Back
          </Button>
        </div>
      }
    >
      {isLoading ? (
        <div className="pls-card p-5 text-center text-muted">
          <span className="spinner-border spinner-border-sm text-primary me-2" /> Loading test panel...
        </div>
      ) : !panel ? (
        <div className="pls-card p-5 text-center text-muted">Test panel not found.</div>
      ) : (
        <TestPanelForm
          initialPanel={panel}
          categories={categories}
          isSubmitting={isSubmitting}
          onCancel={() => router.push('/settings/test-panels')}
          onSubmit={handleUpdate}
          submitLabel="Save Changes"
        />
      )}
    </SettingsPageShell>
  )
}

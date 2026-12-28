'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { Button } from 'react-bootstrap'
import { ArrowLeft, FlaskConical } from 'lucide-react'
import { toast } from 'sonner'
import { customFetch, customPost } from '@/lib/api'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'
import { TestPanelForm, type TestPanelFormValues } from '@/components/settings/test-panel-form'
import type { Category, TestPanel, TestPanelRequest } from '@/components/settings/types'

export default function NewTestPanelPage() {
  const router = useRouter()
  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    async function loadCategories() {
      try {
        const res = await customFetch<Category[]>({ path: '/categories' })
        setCategories(Array.isArray(res) ? res : [])
      } catch {
        toast.error('Failed to load test categories')
      } finally {
        setIsLoading(false)
      }
    }
    void loadCategories()
  }, [])

  async function handleCreate(values: TestPanelFormValues) {
    try {
      setIsSubmitting(true)
      const payload: TestPanelRequest = {
        testId: '',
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
      const created = await customPost<TestPanel>({
        path: '/panels',
        body: payload,
      })
      toast.success('Test panel created. Now add its parameters.')
      if (created?.testId) {
        void router.push(`/settings/testcreationrule/${encodeURIComponent(created.testId)}`)
      } else {
        void router.push('/settings/test-panels')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create test panel')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <SettingsPageShell
      title="Create Test Panel"
      subtitle="Define a new laboratory test panel, its report presentation, and pricing tiers."
      icon={FlaskConical}
      actions={
        <Button variant="outline-secondary" size="sm" onClick={() => router.push('/settings/test-panels')} className="d-inline-flex align-items-center gap-1">
          <ArrowLeft size={14} /> Back to Test Panels
        </Button>
      }
    >
      {isLoading ? (
        <div className="pls-card p-5 text-center text-muted">
          <span className="spinner-border spinner-border-sm text-primary me-2" /> Loading categories...
        </div>
      ) : (
        <TestPanelForm
          categories={categories}
          isSubmitting={isSubmitting}
          onCancel={() => router.push('/settings/test-panels')}
          onSubmit={handleCreate}
          submitLabel="Create Panel & Add Parameters"
        />
      )}
    </SettingsPageShell>
  )
}

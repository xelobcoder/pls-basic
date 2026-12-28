'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { Button } from 'react-bootstrap'
import { ArrowLeft, Database, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { customFetch, customPost } from '@/lib/api'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'
import { TestPanelForm, type TestPanelFormValues } from '@/components/settings/test-panel-form'
import type { Category, TestPanel, TestPanelRequest } from '@/components/settings/types'

export default function NewMasterPanelPage() {
  const router = useRouter()
  const { user } = useApp()
  const isAuthorized = user?.role === 'superadmin' || user?.role === 'developer'

  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isAuthorized) {
      setIsLoading(false)
      return
    }
    async function loadCategories() {
      try {
        const res = await customFetch<{ categories: Category[] }>({ path: '/panels/master-catalogue' })
        setCategories(Array.isArray(res?.categories) ? res.categories : [])
      } catch {
        toast.error('Failed to load master categories')
      } finally {
        setIsLoading(false)
      }
    }
    void loadCategories()
  }, [isAuthorized])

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
        path: '/panels/master-catalogue/panels',
        body: payload,
      })
      toast.success('Master panel created. Now configure its parameters.')
      if (created?.testId) {
        void router.push(`/settings/master-catalogue/${encodeURIComponent(created.testId)}`)
      } else {
        void router.push('/settings/master-catalogue')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create master panel')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isAuthorized) {
    return (
      <SettingsPageShell title="Create Master Panel" subtitle="Restricted" icon={Database}>
        <div className="pls-card p-4 d-flex align-items-center gap-3">
          <ShieldAlert size={22} className="text-danger" />
          <div className="small text-muted">Only Super Admin and Developer accounts can create Master Catalogue panels.</div>
        </div>
      </SettingsPageShell>
    )
  }

  return (
    <SettingsPageShell
      title="Create Master Panel"
      subtitle="Define a new Enterprise master test panel, its report presentation, clinical notes, and pricing tiers."
      icon={Database}
      actions={
        <Button
          variant="outline-secondary"
          size="sm"
          onClick={() => router.push('/settings/master-catalogue')}
          className="d-inline-flex align-items-center gap-1"
        >
          <ArrowLeft size={14} /> Back to Master Catalogue
        </Button>
      }
    >
      {isLoading ? (
        <div className="pls-card p-5 text-center text-muted">Loading categories...</div>
      ) : (
        <TestPanelForm
          categories={categories}
          onSubmit={handleCreate}
          onCancel={() => router.push('/settings/master-catalogue')}
          isSubmitting={isSubmitting}
          submitLabel="Create Master Panel"
        />
      )}
    </SettingsPageShell>
  )
}

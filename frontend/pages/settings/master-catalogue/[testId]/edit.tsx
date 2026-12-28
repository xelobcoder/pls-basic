'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { Button } from 'react-bootstrap'
import { ArrowLeft, Database, ShieldAlert, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { customFetch, customPut } from '@/lib/api'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'
import { TestPanelForm, type TestPanelFormValues } from '@/components/settings/test-panel-form'
import type { Category, TestPanel, TestPanelRequest } from '@/components/settings/types'

export default function EditMasterPanelPage() {
  const router = useRouter()
  const testId = Array.isArray(router.query.testId) ? router.query.testId[0] : router.query.testId
  const { user } = useApp()
  const isAuthorized = user?.role === 'superadmin' || user?.role === 'developer'

  const [panel, setPanel] = useState<TestPanel | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isAuthorized || !testId) {
      setIsLoading(false)
      return
    }
    async function load() {
      try {
        setIsLoading(true)
        const [panelRes, catRes] = await Promise.all([
          customFetch<TestPanel>({ path: `/panels/master-catalogue/panels/${encodeURIComponent(testId!)}` }),
          customFetch<{ categories: Category[] }>({ path: '/panels/master-catalogue' }),
        ])
        setPanel(panelRes)
        setCategories(Array.isArray(catRes?.categories) ? catRes.categories : [])
      } catch {
        toast.error('Failed to load master panel')
      } finally {
        setIsLoading(false)
      }
    }
    void load()
  }, [isAuthorized, testId])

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
        path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}`,
        body: payload,
      })
      toast.success('Master panel updated successfully')
      void router.push('/settings/master-catalogue')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update master panel')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isAuthorized) {
    return (
      <SettingsPageShell title="Edit Master Panel" subtitle="Restricted" icon={Database}>
        <div className="pls-card p-4 d-flex align-items-center gap-3">
          <ShieldAlert size={22} className="text-danger" />
          <div className="small text-muted">Only Super Admin and Developer accounts can edit Master Catalogue panels.</div>
        </div>
      </SettingsPageShell>
    )
  }

  return (
    <SettingsPageShell
      title={panel ? `Edit Master Panel: ${panel.name}` : 'Edit Master Panel'}
      subtitle={panel ? `Master Test ID ${panel.testId} · Update presentation, clinical notes, and pricing tiers` : 'Loading master panel...'}
      icon={Database}
      actions={
        <div className="d-flex align-items-center gap-2">
          {testId ? (
            <Button
              variant="outline-primary"
              size="sm"
              onClick={() => router.push(`/settings/master-catalogue/${encodeURIComponent(testId)}`)}
              className="d-inline-flex align-items-center gap-1"
            >
              <SlidersHorizontal size={14} /> Parameters
            </Button>
          ) : null}
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() => router.push('/settings/master-catalogue')}
            className="d-inline-flex align-items-center gap-1"
          >
            <ArrowLeft size={14} /> Back to Master Catalogue
          </Button>
        </div>
      }
    >
      {isLoading ? (
        <div className="pls-card p-5 text-center text-muted">Loading master panel...</div>
      ) : !panel ? (
        <div className="pls-card p-5 text-center text-danger">Master panel not found.</div>
      ) : (
        <TestPanelForm
          initialPanel={panel}
          categories={categories}
          onSubmit={handleUpdate}
          onCancel={() => router.push('/settings/master-catalogue')}
          isSubmitting={isSubmitting}
          submitLabel="Save Master Panel"
        />
      )}
    </SettingsPageShell>
  )
}

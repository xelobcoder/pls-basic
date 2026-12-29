"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import Select from 'react-select'
import { Alert, Button, Form, Spinner } from 'react-bootstrap'
import { ArrowLeft, FileText, Printer, RefreshCw, Save, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { customFetch, customPost, customPut } from '@/lib/api'
import { RichTextEditor } from '@/components/editor/RichTextEditor'
import { useApp } from '@/context/AppContext'
import type { ServiceDetailResponse } from '@/components/results/service-result-entry-panel'

interface UltrasoundTemplate {
  id: number
  testId: string
  title: string
  content: string
}

interface TemplateOption {
  value: number
  label: string
  content: string
}

function hasTextContent(html: string): boolean {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'PT'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function UltrasoundResultPage() {
  const router = useRouter()
  const rawServiceId = Array.isArray(router.query.serviceid)
    ? router.query.serviceid[0]
    : router.query.serviceid

  const { user } = useApp()
  const employeeId = user?.employeeid
  const canValidate = ['admin', 'manager', 'scientist', 'sonographer', 'superadmin', 'developer'].includes(
    (user?.role || '').toLowerCase()
  )

  const [detail, setDetail] = useState<ServiceDetailResponse | null>(null)
  const [content, setContent] = useState('')
  const [editorKey, setEditorKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [validating, setValidating] = useState(false)
  const [loadError, setLoadError] = useState('')

  const [templates, setTemplates] = useState<UltrasoundTemplate[]>([])
  const [viewAllTemplates, setViewAllTemplates] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateOption | null>(null)
  const [loadingTemplates, setLoadingTemplates] = useState(false)

  const loadDetail = useCallback(async () => {
    if (!rawServiceId) return
    setLoading(true)
    try {
      const response = await customFetch<ServiceDetailResponse>({
        path: `/testresults/service/${rawServiceId}`,
      })
      setDetail(response)
      const rules = response.testCreationRules || []
      const existingValue = rules.find((r) => hasTextContent(r.value || ''))?.value || rules[0]?.value || ''
      setContent(existingValue)
      setEditorKey((k) => k + 1)
      setLoadError('')
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load ultrasound request'
      setLoadError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [rawServiceId])

  useEffect(() => {
    void loadDetail()
  }, [loadDetail])

  const loadTemplates = useCallback(async () => {
    const testId = detail?.testId || detail?.result?.testId || ''
    setLoadingTemplates(true)
    try {
      const response = await customFetch<{ data: UltrasoundTemplate[] }>({
        path: '/ultrasound-templates',
        params: viewAllTemplates || !testId ? { all: 'true' } : { testId },
      })
      setTemplates(response?.data || [])
    } catch {
      setTemplates([])
    } finally {
      setLoadingTemplates(false)
    }
  }, [detail?.testId, detail?.result?.testId, viewAllTemplates])

  useEffect(() => {
    if (detail) {
      void loadTemplates()
    }
  }, [detail, loadTemplates])

  const templateOptions: TemplateOption[] = useMemo(
    () => templates.map((t) => ({ value: t.id, label: t.title, content: t.content })),
    [templates]
  )

  const handleSelectTemplate = (option: TemplateOption | null) => {
    setSelectedTemplate(option)
    if (!option) return
    if (hasTextContent(content) && !window.confirm(`Replace current report content with template "${option.label}"?`)) {
      return
    }
    setContent(option.content)
    setEditorKey((k) => k + 1)
    toast.success(`Applied template: ${option.label}`)
  }

  const handleSave = async () => {
    if (!employeeId || !rawServiceId || !detail) return
    setSaving(true)
    try {
      const rules = detail.testCreationRules || []
      const primaryRule = rules[0]
      const testId = detail.testId || detail.result?.testId || primaryRule?.testId || ''
      const resultItem = primaryRule
        ? {
            ...(primaryRule.id ? { id: primaryRule.id } : {}),
            name: primaryRule.name,
            value: content,
            plan: primaryRule.plan || 'ultrasoundFields',
            hasUnits: primaryRule.hasUnits ?? false,
            units: primaryRule.units || '',
            ...(primaryRule.ordering !== undefined ? { ordering: primaryRule.ordering } : {}),
            ...(primaryRule.categoryid !== undefined ? { categoryid: primaryRule.categoryid } : {}),
          }
        : {
            name: detail.servicePanelName || 'Ultrasound Report',
            value: content,
            plan: 'ultrasoundFields',
            hasUnits: false,
            units: '',
          }

      const payload = {
        updatedAt: detail.result?.updatedAt,
        resultEntryBy: employeeId,
        testId,
        serviceid: Number(rawServiceId),
        results: [resultItem],
      }

      const apiCall = detail.isNew ? customPost : customPut
      const path = detail.isNew ? '/testresults' : `/testresults/${rawServiceId}`
      const response = await apiCall<{ success: boolean | string; message?: string }>({ path, body: payload })
      if (response?.success) {
        toast.success(response.message || (detail.isNew ? 'Ultrasound report saved' : 'Ultrasound report updated'))
        await loadDetail()
      } else {
        toast.error(response?.message || 'Could not save report')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save ultrasound report')
    } finally {
      setSaving(false)
    }
  }

  const handleValidate = async () => {
    if (!employeeId || !rawServiceId || !detail) return
    setValidating(true)
    try {
      const response = await customPut<{ status: string; message?: string }>({
        path: `/testresults/${rawServiceId}/validate`,
        body: {
          validatedBy: employeeId,
          updatedAt: detail.result?.updatedAt,
        },
      })
      if (response?.status === 'success') {
        toast.success(response.message || 'Ultrasound report validated')
        await loadDetail()
      } else {
        toast.error(response?.message || 'Validation failed')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to validate report')
    } finally {
      setValidating(false)
    }
  }

  const status = detail?.result?.status || 'pending'
  const statusBadgeClass =
    status === 'validated' ? 'bg-success' : status === 'completed' ? 'bg-success' : 'bg-warning text-dark'
  const statusLabel = status === 'validated' ? 'Validated' : status === 'completed' ? 'Saved' : 'Pending'

  const fullName = [detail?.patient?.firstname, detail?.patient?.middlename, detail?.patient?.lastname]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="container-fluid px-3 py-2">
      {loading ? (
        <div className="card p-5 text-center text-muted">
          <Spinner animation="border" size="sm" className="me-2" />
          Loading ultrasound report...
        </div>
      ) : !detail ? (
        <Alert variant="danger">
          <div className="mb-2">{loadError || 'Unable to load this ultrasound request.'}</div>
          <Link href="/imaging" className="btn btn-sm btn-outline-secondary">
            Back to Imaging Queue
          </Link>
        </Alert>
      ) : (
        <>
          {/* Patient Metadata Bar (matches Pro version) */}
          <div className="bg-body-tertiary rounded border px-3 py-2 mb-3">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div className="d-flex align-items-center gap-3">
                <div
                  className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                  style={{ width: 42, height: 42, fontSize: '0.9rem' }}
                  aria-hidden="true"
                >
                  {getInitials(fullName)}
                </div>
                <div>
                  <div className="fw-bold text-uppercase" style={{ fontSize: '0.98rem' }}>
                    {fullName || 'Unknown Patient'}
                  </div>
                  <div className="small text-muted">
                    ID: {detail.patient?.patientId || detail.service?.patientId || 'N/A'}
                    {' • '}
                    {detail.patient?.gender || 'N/A'}
                    {' • '}
                    {detail.patient?.age ?? '—'} {detail.patient?.ageType || ''}
                  </div>
                </div>
              </div>
              <div className="text-md-end small text-muted">
                <div>Billing ID: <strong className="text-body">{detail.service?.billingId || 'N/A'}</strong></div>
                <div>Requested: <strong className="text-body">{detail.service?.createdAt ? new Date(detail.service.createdAt).toLocaleDateString() : 'N/A'}</strong></div>
              </div>
            </div>
          </div>

          {/* 3-Column Card Layout matching Pro version (row g-0 inside .card) */}
          <div className="card shadow-sm overflow-hidden">
            <div className="row g-0">
              {/* Left: Sections */}
              <aside className="col-12 col-lg-3 border-end bg-body-tertiary">
                <div className="d-flex align-items-center justify-content-between px-3 py-2 border-bottom">
                  <span className="fw-semibold small">Sections</span>
                  <span className={`badge ${statusBadgeClass}`}>{statusLabel}</span>
                </div>
                <div className="list-group list-group-flush">
                  <button
                    type="button"
                    className="list-group-item list-group-item-action active d-flex align-items-center gap-2 py-2 px-3 small fw-semibold"
                    aria-current="true"
                  >
                    <FileText size={15} />
                    Result Entry
                  </button>
                  <Link
                    href="/imaging/templates"
                    className="list-group-item list-group-item-action d-flex align-items-center gap-2 py-2 px-3 small"
                  >
                    <FileText size={15} />
                    Ultrasound Templates
                  </Link>
                  <Link
                    href="/imaging"
                    className="list-group-item list-group-item-action d-flex align-items-center gap-2 py-2 px-3 small"
                  >
                    <ArrowLeft size={15} />
                    Back to Imaging Queue
                  </Link>
                </div>
              </aside>

              {/* Center: Single CKEditor 5 Report */}
              <section className="col-12 col-lg-6 border-end d-flex flex-column">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 px-3 py-2 border-bottom">
                  <h1 className="h6 fw-bold mb-0 text-uppercase">{detail.servicePanelName}</h1>
                  <span className="small text-muted">Ref: {rawServiceId}</span>
                </div>
                <div className="bg-body-tertiary border-bottom px-3 py-2 text-center fw-semibold small text-uppercase">
                  {detail.servicePanelName} Report
                </div>
                <div className="p-3 flex-grow-1">
                  <RichTextEditor
                    key={editorKey}
                    value={content}
                    onChange={setContent}
                    placeholder={`Enter findings and IMPRESSION for ${detail.servicePanelName}...`}
                    minHeight={460}
                  />
                </div>
              </section>

              {/* Right: Controls */}
              <aside className="col-12 col-lg-3 d-flex flex-column p-3 gap-3 bg-body">
                <div className="d-flex justify-content-between align-items-center border-bottom pb-2">
                  <h2 className="h6 fw-bold mb-0">Controls</h2>
                  <Button
                    variant="outline-secondary"
                    size="sm"
                    onClick={() => {
                      void loadDetail()
                      void loadTemplates()
                    }}
                  >
                    <RefreshCw size={14} className="me-1" />
                    Refresh
                  </Button>
                </div>

                <div>
                  <Form.Check
                    type="checkbox"
                    id="view-all-ultrasound-templates"
                    label="View all templates"
                    className="small mb-2"
                    checked={viewAllTemplates}
                    onChange={(e) => setViewAllTemplates(e.target.checked)}
                  />
                  <label className="small fw-semibold mb-1 d-block">Select a Template</label>
                  <Select<TemplateOption>
                    isClearable
                    isLoading={loadingTemplates}
                    options={templateOptions}
                    value={selectedTemplate}
                    onChange={handleSelectTemplate}
                    placeholder="Select a Template"
                    noOptionsMessage={() =>
                      viewAllTemplates
                        ? 'No ultrasound templates created yet'
                        : 'No templates for this scan — check "View all templates"'
                    }
                  />
                </div>

                <div className="d-grid gap-2">
                  <Button variant="primary" onClick={handleSave} disabled={saving}>
                    {saving ? (
                      <>
                        <Spinner animation="border" size="sm" className="me-2" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save size={16} className="me-1" />
                        Save Result
                      </>
                    )}
                  </Button>

                  <Button
                    variant="primary"
                    disabled={detail.isNew}
                    onClick={() => router.push(`/reports/service/${rawServiceId}`)}
                  >
                    <Printer size={16} className="me-1" />
                    Print Report
                  </Button>

                  {status === 'completed' && canValidate ? (
                    <Button variant="outline-success" onClick={handleValidate} disabled={validating}>
                      {validating ? (
                        <>
                          <Spinner animation="border" size="sm" className="me-2" />
                          Validating...
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={16} className="me-1" />
                          Validate Report
                        </>
                      )}
                    </Button>
                  ) : null}
                </div>

                <div className="mt-auto pt-3 border-top small text-muted">
                  <div>Test ID: <strong className="text-body">{detail.testId || detail.result?.testId || '—'}</strong></div>
                  <div>Billing ID: <strong className="text-body">{detail.service?.billingId || '—'}</strong></div>
                  {detail.resultEntryByUser?.name ? (
                    <div className="mt-1">Entered by: <strong className="text-body">{detail.resultEntryByUser.name}</strong></div>
                  ) : null}
                </div>
              </aside>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

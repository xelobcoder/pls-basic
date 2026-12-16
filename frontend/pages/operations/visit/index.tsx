'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/router'
import { useTheme } from 'next-themes'
import dayjs from 'dayjs'
import { Button } from 'react-bootstrap'
import {
  ArrowLeft,
  CheckCheck,
  CreditCard,
  FileText,
  Moon,
  Printer,
  RefreshCw,
  Sun,
} from 'lucide-react'
import { toast } from 'sonner'
import { customFetch, customPut } from '@/lib/api'
import { useApp } from '@/context/AppContext'
import { ServiceResultEntryPanel } from '@/components/results/service-result-entry-panel'

interface ClientInfo {
  patientId: string
  firstname: string
  lastname: string
  middlename?: string
  age?: number
  ageType?: string
  gender?: string
  mobile?: string
}

interface BillingService {
  id: number
  billingId: string
  patientId: string
  testId: string
  price: number
  refererType?: string
  panelName?: string
  categoryName?: string
  refunded: boolean
  createdAt: string
}

interface ResultStatusRow {
  serviceId: number
  status: 'pending' | 'completed' | 'validated'
}

interface BillingDetail {
  id: number
  billingId: string
  patientId: string
  totalPaid: number
  totalPayable: number
  totalDiscount: number
  totalRefunded: number
  billingDate: string
  status?: number
  client?: ClientInfo
}

interface VisitRecord {
  billing: BillingDetail
  services: BillingService[]
  statusMap: Record<number, 'pending' | 'completed' | 'validated'>
  loading: boolean
  error?: string
}

function fullName(client?: ClientInfo, fallback?: string): string {
  if (!client) return fallback || 'Patient'
  return [client.firstname, client.middlename, client.lastname].filter(Boolean).join(' ') || fallback || 'Patient'
}

function getPaymentStatus(billing: BillingDetail): 'paid' | 'partial' | 'pending' {
  const netPayable = Math.max(0, Number(billing.totalPayable) - Number(billing.totalRefunded || 0))
  const paid = Number(billing.totalPaid || 0)
  if (paid >= netPayable - 0.005) return 'paid'
  if (paid > 0.005) return 'partial'
  return 'pending'
}

export default function LaboratoryVisitPage() {
  const router = useRouter()
  const { user } = useApp()
  const { theme, resolvedTheme, setTheme } = useTheme()
  const isDarkTheme = (resolvedTheme || theme) === 'dark'
  const [visits, setVisits] = useState<VisitRecord[]>([])
  const [activeBillingId, setActiveBillingId] = useState<string>('')
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([])
  const [primaryServiceId, setPrimaryServiceId] = useState<number | null>(null)
  const [testFilter, setTestFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [validatingAll, setValidatingAll] = useState(false)

  const requestedBillingIds = useMemo(() => {
    const rawMulti = typeof router.query.billingIds === 'string' ? router.query.billingIds : ''
    const rawSingle = typeof router.query.billingId === 'string' ? router.query.billingId : ''
    const ids = (rawMulti || rawSingle)
      .split(',')
      .map(value => value.trim())
      .filter(Boolean)
    return Array.from(new Set(ids))
  }, [router.query.billingId, router.query.billingIds])

  const loadVisits = useCallback(async (silent = false) => {
    if (requestedBillingIds.length === 0) {
      setLoading(false)
      return
    }
    if (silent) setRefreshing(true)
    else setLoading(true)

    try {
      const loaded = await Promise.all(
        requestedBillingIds.map(async (bId): Promise<VisitRecord> => {
          try {
            const [billingRes, servicesRes, statusRes] = await Promise.all([
              customFetch<BillingDetail>({ path: `/billings/billing/${encodeURIComponent(bId)}?status=full` }),
              customFetch<{ data: BillingService[]; total: number }>({
                path: `/services/billing/${encodeURIComponent(bId)}`,
                params: { page: 1, limit: 200 },
              }),
              customFetch<{ data: ResultStatusRow[] }>({
                path: `/testresults/billing/${encodeURIComponent(bId)}/status`,
              }),
            ])
            const statusMap: Record<number, 'pending' | 'completed' | 'validated'> = {}
            for (const row of statusRes.data ?? []) {
              statusMap[row.serviceId] = row.status
            }
            const activeServices = (servicesRes.data ?? []).filter(s => !s.refunded)
            return {
              billing: billingRes,
              services: activeServices,
              statusMap,
              loading: false,
            }
          } catch (cause) {
            return {
              billing: {
                id: 0,
                billingId: bId,
                patientId: '',
                totalPaid: 0,
                totalPayable: 0,
                totalDiscount: 0,
                totalRefunded: 0,
                billingDate: new Date().toISOString(),
              },
              services: [],
              statusMap: {},
              loading: false,
              error: cause instanceof Error ? cause.message : 'Unable to load request',
            }
          }
        })
      )
      setVisits(loaded)

      const firstBilling = loaded[0]?.billing.billingId || ''
      setActiveBillingId(prev => (prev && loaded.some(v => v.billing.billingId === prev) ? prev : firstBilling))

      setSelectedServiceIds(prev => {
        if (prev.length > 0) return prev
        const firstService = loaded[0]?.services[0]?.id
        return firstService ? [firstService] : []
      })
      setPrimaryServiceId(prev => prev ?? loaded[0]?.services[0]?.id ?? null)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [requestedBillingIds])

  useEffect(() => {
    if (!router.isReady) return
    void loadVisits()
  }, [router.isReady, loadVisits])

  const activeVisit = visits.find(v => v.billing.billingId === activeBillingId) || visits[0] || null

  const filteredServices = useMemo(() => {
    if (!activeVisit) return []
    const q = testFilter.trim().toLowerCase()
    if (!q) return activeVisit.services
    return activeVisit.services.filter(
      svc =>
        (svc.panelName || '').toLowerCase().includes(q) ||
        svc.testId.toLowerCase().includes(q) ||
        String(svc.id).includes(q)
    )
  }, [activeVisit, testFilter])

  const selectedServices = useMemo(() => {
    if (!activeVisit) return []
    return activeVisit.services.filter(svc => selectedServiceIds.includes(svc.id))
  }, [activeVisit, selectedServiceIds])

  const primaryService = useMemo(() => {
    if (!activeVisit) return null
    return (
      activeVisit.services.find(svc => svc.id === primaryServiceId) ||
      selectedServices[0] ||
      activeVisit.services[0] ||
      null
    )
  }, [activeVisit, primaryServiceId, selectedServices])

  const validatedServices = useMemo(() => {
    if (!activeVisit) return []
    return activeVisit.services.filter(svc => activeVisit.statusMap[svc.id] === 'validated')
  }, [activeVisit])

  const completedServices = useMemo(() => {
    if (!activeVisit) return []
    return activeVisit.services.filter(svc => activeVisit.statusMap[svc.id] === 'completed')
  }, [activeVisit])

  function selectVisit(billingId: string) {
    setActiveBillingId(billingId)
    const target = visits.find(v => v.billing.billingId === billingId)
    const firstId = target?.services[0]?.id ?? null
    setSelectedServiceIds(firstId ? [firstId] : [])
    setPrimaryServiceId(firstId)
  }

  function selectSingleTest(serviceId: number) {
    setPrimaryServiceId(serviceId)
    setSelectedServiceIds([serviceId])
  }

  function toggleTestSelection(serviceId: number) {
    setSelectedServiceIds(prev => {
      if (prev.includes(serviceId)) {
        const next = prev.filter(id => id !== serviceId)
        if (primaryServiceId === serviceId) setPrimaryServiceId(next[0] ?? null)
        return next
      }
      setPrimaryServiceId(serviceId)
      return [...prev, serviceId]
    })
  }

  function toggleSelectAllTests() {
    if (!activeVisit) return
    if (selectedServiceIds.length === activeVisit.services.length) {
      setSelectedServiceIds([])
      setPrimaryServiceId(null)
    } else {
      setSelectedServiceIds(activeVisit.services.map(s => s.id))
      setPrimaryServiceId(activeVisit.services[0]?.id ?? null)
    }
  }

  async function validateAllCompleted() {
    if (!user?.employeeid || completedServices.length === 0) return
    setValidatingAll(true)
    try {
      for (const svc of completedServices) {
        const detail = await customFetch<{ result?: { updatedAt?: string } }>({
          path: `/testresults/service/${svc.id}`,
        })
        await customPut({
          path: `/testresults/${svc.id}/validate`,
          body: {
            validatedBy: user.employeeid,
            updatedAt: detail.result?.updatedAt,
          },
        })
      }
      toast.success(`Validated ${completedServices.length} completed result(s)`)
      await loadVisits(true)
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to validate all completed results')
    } finally {
      setValidatingAll(false)
    }
  }

  function printValidatedReports() {
    if (validatedServices.length === 0) return
    if (validatedServices.length === 1) {
      router.push(`/reports/service/${validatedServices[0].id}`)
      return
    }
    router.push(`/reports/service/multi?services=${validatedServices.map(s => s.id).join(',')}`)
  }

  if (loading) {
    return (
      <div className="pls-page-container visitWorkspacePage">
        <div className="pls-card p-5 text-center text-muted">
          <span className="spinner-border spinner-border-sm me-2" />
          Loading laboratory visit workspace...
        </div>
      </div>
    )
  }

  if (!activeVisit) {
    return (
      <div className="pls-page-container visitWorkspacePage">
        <div className="alert alert-warning d-flex justify-content-between align-items-center">
          <span>No visit selected. Open a request from Daily Requests.</span>
          <Button size="sm" variant="outline-primary" onClick={() => router.push('/operations')}>
            Back to Daily Requests
          </Button>
        </div>
      </div>
    )
  }

  const client = activeVisit.billing.client
  const payStatus = getPaymentStatus(activeVisit.billing)
  const primaryStatus = primaryService ? activeVisit.statusMap[primaryService.id] || 'pending' : 'pending'

  return (
    <div className="pls-page-container visitWorkspacePage">
      <div className="visitWorkspaceShell">
        <div className="visitPatientHeader">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-2 mb-2 border-bottom visitPatientDetailsRow">
          <div className="d-flex flex-wrap align-items-center gap-3">
            <Button variant="outline-secondary" size="sm" onClick={() => router.push('/operations')}>
              <ArrowLeft size={14} className="me-1" />
              Daily Requests
            </Button>
            <div>
              <div className="d-flex align-items-center gap-2">
                <h1 className="h5 fw-bold mb-0 visitPatientName">{fullName(client, activeVisit.billing.patientId)}</h1>
                <span
                  className={`badge text-capitalize ${
                    payStatus === 'paid'
                      ? 'bg-success'
                      : payStatus === 'partial'
                        ? 'bg-warning text-dark'
                        : 'bg-danger'
                  }`}
                >
                  {payStatus}
                </span>
              </div>
              <div className="small text-muted visitPatientMeta">
                Patient ID: <code>{activeVisit.billing.patientId || '—'}</code>
                {client?.age !== undefined ? ` · ${client.age} ${client.ageType || 'Yrs'}` : ''}
                {client?.gender ? ` (${client.gender})` : ''}
                {client?.mobile ? ` · ${client.mobile}` : ''}
              </div>
            </div>
          </div>

          <div className="d-flex align-items-center gap-3">
            <div className="text-end small">
              <div>
                Billing: <strong>{activeVisit.billing.billingId}</strong>
              </div>
              <div className="text-muted">
                Paid: <strong>GHS {Number(activeVisit.billing.totalPaid).toFixed(2)}</strong> / GHS{' '}
                {Number(activeVisit.billing.totalPayable).toFixed(2)}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center justify-content-center"
              onClick={() => setTheme(isDarkTheme ? 'light' : 'dark')}
              title={`Switch to ${isDarkTheme ? 'light' : 'dark'} theme`}
              aria-label="Toggle theme"
            >
              {isDarkTheme ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 visitActionBar">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <Button
              variant="outline-primary"
              size="sm"
              disabled={validatedServices.length === 0}
              onClick={printValidatedReports}
            >
              <Printer size={15} className="me-1" />
              Print Validated ({validatedServices.length})
            </Button>

            {completedServices.length > 0 ? (
              <Button
                variant="success"
                size="sm"
                disabled={validatingAll}
                onClick={validateAllCompleted}
              >
                <CheckCheck size={15} className="me-1" />
                {validatingAll
                  ? 'Validating...'
                  : `Validate Completed (${completedServices.length})`}
              </Button>
            ) : null}

            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => router.push(`/reports/billing/${encodeURIComponent(activeVisit.billing.billingId)}`)}
            >
              <FileText size={15} className="me-1" />
              Billing &amp; Results
            </Button>

            {payStatus !== 'paid' ? (
              <Button
                variant="outline-warning"
                size="sm"
                onClick={() => router.push(`/patients/payment/${encodeURIComponent(activeVisit.billing.billingId)}`)}
              >
                <CreditCard size={15} className="me-1" />
                Record Payment
              </Button>
            ) : null}
          </div>

          <Button
            variant="outline-secondary"
            size="sm"
            disabled={refreshing}
            onClick={() => void loadVisits(true)}
          >
            <RefreshCw size={14} className="me-1" />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
        </div>
      </div>

      {/* Multi-patient switcher strip when opened with multiple selected requests */}
      {visits.length > 1 ? (
        <div className="visitPatientSwitcher">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className="small fw-bold text-uppercase text-muted px-2">
              Selected Visits ({visits.length}):
            </span>
            {visits.map(v => {
              const isCurrent = v.billing.billingId === activeVisit.billing.billingId
              return (
                <button
                  key={v.billing.billingId}
                  type="button"
                  onClick={() => selectVisit(v.billing.billingId)}
                  className={`btn btn-sm ${isCurrent ? 'pls-btn-primary' : 'btn-outline-secondary'}`}
                >
                  {fullName(v.billing.client, v.billing.patientId)} ({v.billing.billingId}) · {v.services.length}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {/* Lobnos 3-column Visit Split View */}
        <div className="row g-0">
          {/* Left: Tests List */}
          <div className="col-12 col-lg-3 border-end visitPaneColumn">
            <div className="px-3 py-2 border-bottom d-flex align-items-center justify-content-between bg-body-tertiary visitPaneHeader">
              <div>
                <div className="fw-semibold">Tests</div>
                <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                  {selectedServiceIds.length} of {activeVisit.services.length} selected
                </div>
              </div>
              <Button size="sm" variant="outline-primary" onClick={toggleSelectAllTests}>
                {selectedServiceIds.length === activeVisit.services.length && activeVisit.services.length > 0
                  ? 'Clear'
                  : 'Select all'}
              </Button>
            </div>
            <div className="p-3 visitPaneBody">
              <input
                type="text"
                className="form-control form-control-sm mb-2"
                placeholder="Search test / service id"
                value={testFilter}
                onChange={event => setTestFilter(event.target.value)}
              />
              <div className="list-group visitTestList">
                {filteredServices.length === 0 ? (
                  <div className="text-muted small py-3 text-center">No tests match your filter.</div>
                ) : (
                  filteredServices.map(svc => {
                    const status = activeVisit.statusMap[svc.id] || 'pending'
                    const isPrimary = primaryService?.id === svc.id
                    const isChecked = selectedServiceIds.includes(svc.id)
                    const badgeClass =
                      status === 'validated'
                        ? 'bg-success'
                        : status === 'completed'
                          ? 'bg-primary'
                          : 'bg-warning text-dark'

                    return (
                      <button
                        key={svc.id}
                        type="button"
                        className={`list-group-item list-group-item-action d-flex align-items-start justify-content-between gap-2 ${
                          isPrimary ? 'active' : ''
                        }`}
                        onClick={() => selectSingleTest(svc.id)}
                      >
                        <input
                          type="checkbox"
                          className="form-check-input flex-shrink-0 mt-1"
                          checked={isChecked}
                          aria-label={`Select ${svc.panelName || svc.testId}`}
                          onClick={event => event.stopPropagation()}
                          onChange={() => toggleTestSelection(svc.id)}
                        />
                        <div className="text-start flex-grow-1" style={{ minWidth: 0 }}>
                          <div className="fw-semibold text-truncate">{svc.panelName || svc.testId}</div>
                          <div
                            style={{ fontSize: '0.85rem' }}
                            className={isPrimary ? 'text-white-50' : 'text-muted'}
                          >
                            Svc: {svc.id} • Test: {svc.testId}
                          </div>
                          {svc.categoryName ? (
                            <div
                              style={{ fontSize: '0.8rem' }}
                              className={isPrimary ? 'text-white-50' : 'text-muted'}
                            >
                              {svc.categoryName}
                            </div>
                          ) : null}
                        </div>
                        <span className={`badge ${badgeClass} text-capitalize`}>
                          {status}
                        </span>
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          {/* Center: Result Entry */}
          <div className="col-12 col-lg-6 border-end visitPaneColumn">
            <div className="px-3 py-2 border-bottom d-flex align-items-center justify-content-between bg-body-tertiary visitPaneHeader">
              <div className="fw-semibold">Result Entry</div>
              <div className="text-muted small">
                {selectedServices.length} test{selectedServices.length === 1 ? '' : 's'} loaded
              </div>
            </div>
            <div className="p-3 visitPaneBody">
              {selectedServices.length === 0 ? (
                <div className="alert alert-secondary mb-0">
                  Click a test on the left to load its result form, or check multiple tests to enter results together.
                </div>
              ) : (
                selectedServices.map(svc => (
                  <ServiceResultEntryPanel
                    key={svc.id}
                    serviceId={svc.id}
                    compact
                    onChanged={() => void loadVisits(true)}
                  />
                ))
              )}
            </div>
          </div>

          {/* Right: Workflow & Timeline */}
          <div className="col-12 col-lg-3 visitPaneColumn">
            <div className="px-3 py-2 border-bottom d-flex align-items-center justify-content-between bg-body-tertiary visitPaneHeader">
              <div className="fw-semibold">Timeline</div>
              {primaryService ? (
                <span
                  className={`badge text-capitalize ${
                    primaryStatus === 'validated'
                      ? 'bg-success'
                      : primaryStatus === 'completed'
                        ? 'bg-primary'
                        : 'bg-warning text-dark'
                  }`}
                >
                  {primaryStatus}
                </span>
              ) : null}
            </div>
            <div className="p-3 visitPaneBody">
              {!primaryService ? (
                <div className="text-muted small">Select a test to view its workflow timeline.</div>
              ) : (
                <>
                  <div className="fw-semibold mb-1">{primaryService.panelName || primaryService.testId}</div>
                  <div className="small text-muted mb-3">
                    Service #{primaryService.id} · {primaryService.refererType || 'self'}
                  </div>

                  <div className="visitTimeline mb-3">
                    <div className="visitTimelineItem">
                      <div className="visitTimelineDot visitTimelineDotDone" />
                      <div className="visitTimelineContent">
                        <div className="fw-semibold">Request Billed</div>
                        <div className="text-muted small">
                          {dayjs(primaryService.createdAt).format('DD MMM YYYY · hh:mm A')}
                        </div>
                      </div>
                    </div>

                    <div className="visitTimelineItem">
                      <div
                        className={`visitTimelineDot ${
                          primaryStatus === 'completed' || primaryStatus === 'validated'
                            ? 'visitTimelineDotDone'
                            : 'visitTimelineDotCurrent'
                        }`}
                      />
                      <div className="visitTimelineContent">
                        <div className="fw-semibold">Result Entry</div>
                        <div className="text-muted small">
                          {primaryStatus === 'pending' ? 'Awaiting laboratory result entry' : 'Results entered'}
                        </div>
                      </div>
                    </div>

                    <div className="visitTimelineItem">
                      <div
                        className={`visitTimelineDot ${
                          primaryStatus === 'validated'
                            ? 'visitTimelineDotDone'
                            : primaryStatus === 'completed'
                              ? 'visitTimelineDotCurrent'
                              : 'visitTimelineDotPending'
                        }`}
                      />
                      <div className="visitTimelineContent">
                        <div className="fw-semibold">Result Validation</div>
                        <div className="text-muted small">
                          {primaryStatus === 'validated'
                            ? 'Validated and ready to print'
                            : primaryStatus === 'completed'
                              ? 'Ready for validation'
                              : 'Pending entry'}
                        </div>
                      </div>
                    </div>

                    <div className="visitTimelineItem">
                      <div
                        className={`visitTimelineDot ${
                          primaryStatus === 'validated' ? 'visitTimelineDotDone' : 'visitTimelineDotPending'
                        }`}
                      />
                      <div className="visitTimelineContent">
                        <div className="fw-semibold">Laboratory Report</div>
                        <div className="text-muted small">
                          {primaryStatus === 'validated' ? 'Available for PDF / Print' : 'Locked until validated'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="d-grid gap-2">
                    <Button
                      size="sm"
                      variant={primaryStatus === 'validated' ? 'success' : 'outline-secondary'}
                      disabled={primaryStatus !== 'validated'}
                      onClick={() => router.push(`/reports/service/${primaryService.id}`)}
                    >
                      <Printer size={14} className="me-1" />
                      View / Print Result
                    </Button>
                    <Button
                      size="sm"
                      variant="outline-primary"
                      onClick={() =>
                        router.push({
                          pathname: `/operations/result/${primaryService.id}`,
                          query: { returnTo: router.asPath },
                        })
                      }
                    >
                      Open Single-Test View
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        .visitTestList {
          max-height: 70vh;
          overflow-y: auto;
        }
        .visitTimeline {
          position: relative;
          padding-left: 18px;
        }
        .visitTimeline::before {
          content: '';
          position: absolute;
          left: 7px;
          top: 4px;
          bottom: 4px;
          width: 2px;
          background: var(--bs-border-color, #e5e7eb);
        }
        .visitTimelineItem {
          position: relative;
          padding-left: 12px;
          margin-bottom: 14px;
        }
        .visitTimelineDot {
          position: absolute;
          left: -18px;
          top: 4px;
          width: 10px;
          height: 10px;
          border-radius: 999px;
          border: 2px solid #ffffff;
          background: #9ca3af;
        }
        .visitTimelineDotDone {
          background: #15803d;
        }
        .visitTimelineDotCurrent {
          background: #004f71;
        }
        .visitTimelineDotPending {
          background: #9ca3af;
        }
        .visitTimelineContent {
          min-width: 0;
        }
      `}</style>
    </div>
  )
}

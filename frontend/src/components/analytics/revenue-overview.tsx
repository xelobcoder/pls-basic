'use client'

import { useEffect, useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { Button } from 'react-bootstrap'
import {
  Activity,
  Clock,
  CreditCard,
  FlaskConical,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import { customFetch } from '@/lib/api'
import DateFilterReusable from '../DateFilterReusable'
import {
  CHART_PALETTE,
  CleanBarChart,
  CleanDonutChart,
  CleanLineChart,
  SmoothAreaTrendChart,
  formatGhs,
} from './EnterpriseCharts'
import type { LaboratoryOverviewAnalytics } from './types'

type AnalyticsTab = 'all' | 'financials' | 'operations' | 'referrals'

function formatTat(hours: number): string {
  if (!hours || hours <= 0) return '—'
  if (hours < 1) return `${Math.round(hours * 60)}m`
  return `${hours.toFixed(1)}h`
}

export function RevenueOverview() {
  const [data, setData] = useState<LaboratoryOverviewAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('all')
  const [trendMode, setTrendMode] = useState<'area' | 'bar' | 'line'>('area')
  const [dateFilter, setDateFilter] = useState<string>('last 30 Days')
  const [startDate, setStartDate] = useState<string>(() => dayjs().subtract(30, 'days').format('YYYY-MM-DD'))
  const [endDate, setEndDate] = useState<string>(() => dayjs().format('YYYY-MM-DD'))

  const fetchAnalytics = async (start: string, end: string) => {
    setLoading(true)
    setError('')
    try {
      const response = await customFetch<LaboratoryOverviewAnalytics>({
        path: '/analytics/overview',
        params: { startDate: start, endDate: end },
      })
      setData(response)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load analytics')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchAnalytics(startDate, endDate)
  }, [])

  const trendRows = useMemo(
    () =>
      (data?.dailyTrends ?? []).map(row => ({
        ...row,
        label: dayjs(row.date).isValid() ? dayjs(row.date).format('DD MMM') : row.date,
      })),
    [data]
  )

  const categoryDonut = useMemo(
    () =>
      (data?.categoryBreakdown ?? []).slice(0, 6).map((item, idx) => ({
        name: item.categoryName,
        value: item.totalAmount,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      })),
    [data]
  )

  const stageDonut = useMemo(() => {
    if (!data) return []
    const ops = data.labOperations
    return [
      { name: 'Validated', value: ops.validatedTests, color: '#15803d' },
      { name: 'Completed (Unvalidated)', value: ops.completedTests, color: '#0369a1' },
      { name: 'Pending', value: ops.pendingTests, color: '#eab308' },
    ].filter(item => item.value > 0)
  }, [data])

  const paymentModeDonut = useMemo(
    () =>
      (data?.paymentModes ?? []).map((mode, idx) => ({
        name: mode.modeName,
        value: mode.amount,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      })),
    [data]
  )

  const referralDonut = useMemo(
    () =>
      (data?.referralSources ?? []).map((source, idx) => ({
        name: source.source,
        value: source.count,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      })),
    [data]
  )

  const topPanelBarRows = useMemo(
    () =>
      (data?.topPanels ?? []).slice(0, 8).map(item => ({
        label: item.panelName.length > 16 ? `${item.panelName.slice(0, 15)}…` : item.panelName,
        count: item.count,
        validated: item.validatedCount,
      })),
    [data]
  )

  return (
    <div className="pls-page-container">
      {/* Header */}
      <div className="pls-page-header">
        <div className="pls-page-title-group">
          <h1 className="pls-page-title">
            <TrendingUp className="pls-page-title-icon" size={24} />
            Laboratory &amp; Financial Analytics
          </h1>
          <p className="pls-page-subtitle">
            Real-time revenue collections, laboratory throughput, turnaround time (TAT), test volume, and referral intelligence.
          </p>
        </div>

        <div className="pls-page-actions">
          <DateFilterReusable
            label="Select period"
            value={dateFilter}
            onChange={setDateFilter}
            onDateRangeChange={(start, end) => {
              setStartDate(start)
              setEndDate(end)
              void fetchAnalytics(start, end)
            }}
            className="w-auto"
            disabled={loading}
          />
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() => void fetchAnalytics(startDate, endDate)}
            disabled={loading}
            title="Refresh analytics"
          >
            <RefreshCw size={15} className={loading ? 'me-1' : ''} />
            {loading ? 'Loading...' : 'Refresh'}
          </Button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="pls-card p-2">
        <div className="d-flex flex-wrap gap-1 align-items-center justify-content-between">
          <div className="d-flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: 'All Insights' },
                { id: 'financials', label: 'Financials & Collections' },
                { id: 'operations', label: 'Lab Operations & TAT' },
                { id: 'referrals', label: 'Tests & Referrals' },
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`btn btn-sm ${activeTab === tab.id ? 'pls-btn-primary' : 'btn-light text-dark'}`}
                style={{ borderRadius: 6, padding: '6px 14px' }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="pps-gold-pill">
            {dayjs(startDate).format('DD MMM YYYY')} – {dayjs(endDate).format('DD MMM YYYY')}
          </span>
        </div>
      </div>

      {error ? (
        <div className="alert alert-danger d-flex justify-content-between align-items-center mb-0">
          <span>{error}</span>
          <Button size="sm" variant="outline-danger" onClick={() => void fetchAnalytics(startDate, endDate)}>
            Retry
          </Button>
        </div>
      ) : null}

      {loading && !data ? (
        <div className="pls-card p-5 text-center text-muted">
          <span className="spinner-border spinner-border-sm me-2" />
          Loading laboratory and financial analytics...
        </div>
      ) : null}

      {data ? (
        <>
          {/* KPI Strip */}
          <div className="row g-3">
            <div className="col-6 col-md-4 col-xl-2">
              <div className="pps-stat-card">
                <div className="pps-stat-label">Total Billed</div>
                <div className="pps-stat-value" style={{ fontSize: '1.25rem', color: 'var(--pps-primary)' }}>
                  {formatGhs(data.totalRevenue)}
                </div>
                <div className="pps-stat-sub">
                  {data.transactionCount} bills · Avg {formatGhs(data.averageTicket)}
                </div>
              </div>
            </div>

            <div className="col-6 col-md-4 col-xl-2">
              <div className="pps-stat-card">
                <div className="pps-stat-label">Collected</div>
                <div className="pps-stat-value" style={{ fontSize: '1.25rem', color: 'var(--pps-success)' }}>
                  {formatGhs(data.totalCollected)}
                </div>
                <div className="pps-stat-sub">{data.collectionRate.toFixed(1)}% collection rate</div>
              </div>
            </div>

            <div className="col-6 col-md-4 col-xl-2">
              <div className="pps-stat-card">
                <div className="pps-stat-label">Outstanding</div>
                <div
                  className="pps-stat-value"
                  style={{
                    fontSize: '1.25rem',
                    color: data.outstandingBalance > 0 ? 'var(--pps-warning)' : 'var(--pps-success)',
                  }}
                >
                  {formatGhs(data.outstandingBalance)}
                </div>
                <div className="pps-stat-sub">
                  {data.paymentStatuses.pendingCount} unpaid · {data.paymentStatuses.partialCount} partial
                </div>
              </div>
            </div>

            <div className="col-6 col-md-4 col-xl-2">
              <div className="pps-stat-card">
                <div className="pps-stat-label">Refunds &amp; Discounts</div>
                <div className="pps-stat-value" style={{ fontSize: '1.25rem', color: 'var(--pps-danger)' }}>
                  {formatGhs(data.totalRefunds)}
                </div>
                <div className="pps-stat-sub">Discounts: {formatGhs(data.totalDiscounts)}</div>
              </div>
            </div>

            <div className="col-6 col-md-4 col-xl-2">
              <div className="pps-stat-card">
                <div className="pps-stat-label">Tests Ordered</div>
                <div className="pps-stat-value" style={{ fontSize: '1.25rem', color: 'var(--pps-ink)' }}>
                  {data.labOperations.totalTests.toLocaleString()}
                </div>
                <div className="pps-stat-sub">
                  {data.labOperations.validatedTests} validated · {data.labOperations.pendingTests} pending
                </div>
              </div>
            </div>

            <div className="col-6 col-md-4 col-xl-2">
              <div className="pps-stat-card">
                <div className="pps-stat-label">Validation &amp; TAT</div>
                <div className="pps-stat-value" style={{ fontSize: '1.25rem', color: 'var(--pps-info)' }}>
                  {data.labOperations.validationRate.toFixed(1)}%
                </div>
                <div className="pps-stat-sub">
                  Avg TAT: {formatTat(data.labOperations.avgValidationTatHours || data.labOperations.avgEntryTatHours)}
                </div>
              </div>
            </div>
          </div>

          {/* Revenue & Throughput Charts */}
          {(activeTab === 'all' || activeTab === 'financials') && (
            <div className="row g-3">
              <div className="col-12 col-lg-8">
                <div className="pls-card h-100">
                  <div className="pls-toolbar">
                    <div className="d-flex align-items-center gap-2">
                      <Wallet size={18} style={{ color: 'var(--pps-primary)' }} />
                      <div>
                        <h2 className="h6 fw-bold mb-0">Daily Revenue &amp; Collections Trend</h2>
                        <div className="text-muted small">Billed revenue vs cash collected &amp; refunds</div>
                      </div>
                    </div>
                    <div className="btn-group btn-group-sm" role="group" aria-label="Trend chart type">
                      {(['area', 'bar', 'line'] as const).map(mode => (
                        <button
                          key={mode}
                          type="button"
                          className={`btn ${trendMode === mode ? 'btn-primary' : 'btn-outline-primary'} text-capitalize`}
                          onClick={() => setTrendMode(mode)}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-3">
                    {trendRows.length === 0 ? (
                      <div className="text-center text-muted py-5">No billing trend data for the selected period.</div>
                    ) : trendMode === 'bar' ? (
                      <CleanBarChart
                        data={trendRows}
                        xKey="label"
                        series={[
                          { key: 'revenue', name: 'Billed', color: '#004f71' },
                          { key: 'collected', name: 'Collected', color: '#eab308' },
                          { key: 'refunds', name: 'Refunds', color: '#dc2626' },
                        ]}
                        height={270}
                        valueFormatter={v => formatGhs(v)}
                      />
                    ) : trendMode === 'line' ? (
                      <CleanLineChart
                        data={trendRows}
                        xKey="label"
                        series={[
                          { key: 'revenue', name: 'Billed', color: '#004f71' },
                          { key: 'collected', name: 'Collected', color: '#15803d' },
                          { key: 'refunds', name: 'Refunds', color: '#dc2626' },
                        ]}
                        height={270}
                        valueFormatter={v => formatGhs(v)}
                      />
                    ) : (
                      <SmoothAreaTrendChart
                        data={trendRows}
                        xKey="label"
                        series={[
                          { key: 'revenue', name: 'Billed', color: '#004f71' },
                          { key: 'collected', name: 'Collected', color: '#eab308' },
                        ]}
                        height={270}
                        valueFormatter={v => formatGhs(v)}
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-4">
                <div className="pls-card h-100">
                  <div className="pls-toolbar">
                    <div className="d-flex align-items-center gap-2">
                      <CreditCard size={18} style={{ color: 'var(--pps-primary)' }} />
                      <div>
                        <h2 className="h6 fw-bold mb-0">Collections by Payment Mode</h2>
                        <div className="text-muted small">Breakdown of received payments</div>
                      </div>
                    </div>
                  </div>
                  <div className="p-3">
                    {paymentModeDonut.length === 0 ? (
                      <div className="text-center text-muted py-5">No payment receipts recorded in this period.</div>
                    ) : (
                      <CleanDonutChart data={paymentModeDonut} height={270} valueFormatter={v => formatGhs(v)} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Lab Operations & TAT */}
          {(activeTab === 'all' || activeTab === 'operations') && (
            <div className="row g-3">
              <div className="col-12 col-lg-7">
                <div className="pls-card h-100">
                  <div className="pls-toolbar">
                    <div className="d-flex align-items-center gap-2">
                      <FlaskConical size={18} style={{ color: 'var(--pps-primary)' }} />
                      <div>
                        <h2 className="h6 fw-bold mb-0">Daily Laboratory Volume</h2>
                        <div className="text-muted small">Tests ordered vs validated per day</div>
                      </div>
                    </div>
                  </div>
                  <div className="p-3">
                    {trendRows.length === 0 ? (
                      <div className="text-center text-muted py-5">No test activity recorded in this period.</div>
                    ) : (
                      <CleanBarChart
                        data={trendRows}
                        xKey="label"
                        series={[
                          { key: 'testsOrdered', name: 'Ordered', color: '#004f71' },
                          { key: 'testsValidated', name: 'Validated', color: '#15803d' },
                        ]}
                        height={255}
                        valueFormatter={v => `${v} tests`}
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-5">
                <div className="pls-card h-100">
                  <div className="pls-toolbar">
                    <div className="d-flex align-items-center gap-2">
                      <Activity size={18} style={{ color: 'var(--pps-primary)' }} />
                      <div>
                        <h2 className="h6 fw-bold mb-0">Result Stages &amp; Turnaround Time</h2>
                        <div className="text-muted small">
                          Entry TAT: {formatTat(data.labOperations.avgEntryTatHours)} · Validation TAT:{' '}
                          {formatTat(data.labOperations.avgValidationTatHours)}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="p-3">
                    {stageDonut.length === 0 ? (
                      <div className="text-center text-muted py-5">No active tests in this period.</div>
                    ) : (
                      <CleanDonutChart data={stageDonut} height={210} valueFormatter={v => `${v} tests`} />
                    )}
                    <div className="row g-2 pt-2 border-top mt-1 text-center">
                      <div className="col-4">
                        <div className="small text-muted">Completion</div>
                        <div className="fw-bold">{data.labOperations.completionRate.toFixed(1)}%</div>
                      </div>
                      <div className="col-4">
                        <div className="small text-muted">Validation</div>
                        <div className="fw-bold text-success">{data.labOperations.validationRate.toFixed(1)}%</div>
                      </div>
                      <div className="col-4">
                        <div className="small text-muted">Avg Valid. TAT</div>
                        <div className="fw-bold" style={{ color: 'var(--pps-primary)' }}>
                          <Clock size={13} className="me-1" />
                          {formatTat(data.labOperations.avgValidationTatHours)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Category Revenue & Top Panels */}
          {(activeTab === 'all' || activeTab === 'referrals' || activeTab === 'operations') && (
            <div className="row g-3">
              <div className="col-12 col-lg-7">
                <div className="pls-card h-100">
                  <div className="pls-toolbar">
                    <div>
                      <h2 className="h6 fw-bold mb-0">Top Requested Test Panels</h2>
                      <div className="text-muted small">Most frequently ordered investigations</div>
                    </div>
                  </div>
                  <div className="p-3">
                    {topPanelBarRows.length === 0 ? (
                      <div className="text-center text-muted py-5">No test panel orders in this period.</div>
                    ) : (
                      <CleanBarChart
                        data={topPanelBarRows}
                        xKey="label"
                        series={[
                          { key: 'count', name: 'Ordered', color: '#004f71' },
                          { key: 'validated', name: 'Validated', color: '#eab308' },
                        ]}
                        height={255}
                        valueFormatter={v => `${v} tests`}
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-5">
                <div className="pls-card h-100">
                  <div className="pls-toolbar">
                    <div>
                      <h2 className="h6 fw-bold mb-0">Revenue by Test Category</h2>
                      <div className="text-muted small">Share across laboratory departments</div>
                    </div>
                  </div>
                  <div className="p-3">
                    {categoryDonut.length === 0 ? (
                      <div className="text-center text-muted py-5">No category revenue in this period.</div>
                    ) : (
                      <CleanDonutChart data={categoryDonut} height={255} valueFormatter={v => formatGhs(v)} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Top Panels Table & Referral Breakdown */}
          {(activeTab === 'all' || activeTab === 'referrals') && (
            <div className="row g-3">
              <div className="col-12 col-lg-7">
                <div className="pls-card h-100">
                  <div className="pls-toolbar">
                    <div>
                      <h2 className="h6 fw-bold mb-0">Top Performing Test Panels</h2>
                      <div className="text-muted small">Volume, validation progress, and billed revenue</div>
                    </div>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Test Panel</th>
                          <th>Category</th>
                          <th className="text-center">Ordered</th>
                          <th className="text-center">Validated</th>
                          <th className="text-end">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.topPanels.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center text-muted py-4">
                              No test panel data for this period.
                            </td>
                          </tr>
                        ) : (
                          data.topPanels.map((panel, index) => (
                            <tr key={panel.testId}>
                              <td className="text-muted">{index + 1}</td>
                              <td className="fw-semibold">{panel.panelName}</td>
                              <td className="text-muted small">{panel.categoryName}</td>
                              <td className="text-center">{panel.count}</td>
                              <td className="text-center text-success fw-semibold">{panel.validatedCount}</td>
                              <td className="text-end fw-bold" style={{ color: 'var(--pps-primary)' }}>
                                {formatGhs(panel.totalAmount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-5">
                <div className="pls-card h-100">
                  <div className="pls-toolbar">
                    <div className="d-flex align-items-center gap-2">
                      <Users size={18} style={{ color: 'var(--pps-primary)' }} />
                      <div>
                        <h2 className="h6 fw-bold mb-0">Patient &amp; Referral Mix</h2>
                        <div className="text-muted small">
                          {data.uniquePatients} unique patients served
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="p-3">
                    {referralDonut.length === 0 ? (
                      <div className="text-center text-muted py-4">No referral data for this period.</div>
                    ) : (
                      <CleanDonutChart data={referralDonut} height={215} valueFormatter={v => `${v} tests`} />
                    )}
                    {data.genderBreakdown.length > 0 ? (
                      <div className="d-flex flex-wrap gap-2 justify-content-center pt-2 border-top mt-2">
                        {data.genderBreakdown.map(g => (
                          <span key={g.gender} className="pps-gold-pill">
                            {g.gender}: {g.count}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Referring Practitioners & Partner Organizations */}
          {(activeTab === 'all' || activeTab === 'referrals') && (
            <div className="row g-3">
              <div className="col-12 col-lg-6">
                <div className="pls-card h-100">
                  <div className="pls-toolbar">
                    <h2 className="h6 fw-bold mb-0">Top Referring Practitioners</h2>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Practitioner</th>
                          <th>Facility</th>
                          <th className="text-center">Tests</th>
                          <th className="text-end">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.topPractitioners.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="text-center text-muted py-4">
                              No practitioner referrals recorded in this period.
                            </td>
                          </tr>
                        ) : (
                          data.topPractitioners.map(item => (
                            <tr key={item.id}>
                              <td className="fw-semibold">{item.name}</td>
                              <td className="text-muted small">{item.subtitle || '—'}</td>
                              <td className="text-center">{item.count}</td>
                              <td className="text-end fw-bold" style={{ color: 'var(--pps-primary)' }}>
                                {formatGhs(item.totalAmount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-6">
                <div className="pls-card h-100">
                  <div className="pls-toolbar">
                    <h2 className="h6 fw-bold mb-0">Top Partner Organizations</h2>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Organization</th>
                          <th>Type</th>
                          <th className="text-center">Tests</th>
                          <th className="text-end">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.topOrganizations.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="text-center text-muted py-4">
                              No organization referrals recorded in this period.
                            </td>
                          </tr>
                        ) : (
                          data.topOrganizations.map(item => (
                            <tr key={item.id}>
                              <td className="fw-semibold">{item.name}</td>
                              <td className="text-muted small text-capitalize">{item.subtitle || '—'}</td>
                              <td className="text-center">{item.count}</td>
                              <td className="text-end fw-bold" style={{ color: 'var(--pps-primary)' }}>
                                {formatGhs(item.totalAmount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}

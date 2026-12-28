'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { customFetch } from '@/lib/api'
import { toast } from 'sonner'
import { Button } from 'react-bootstrap'
import {
    ArrowLeft,
    Calendar,
    CheckCircle2,
    Clock,
    Eye,
    FileText,
    FlaskConical,
    Phone,
    Printer,
    User,
    Wallet,
} from 'lucide-react'
import { format } from 'date-fns'

interface Client {
    patientId: string
    firstname: string
    lastname: string
    middlename?: string
    dateOfBirth?: string
    age?: number
    ageType?: string
    gender?: string
    mobile?: string
    email?: string
}

interface Service {
    id: number
    billingId: string
    patientId: string
    testId: string
    price: number
    panelName?: string
    categoryName?: string
    refunded: boolean
    createdAt: string
}

interface ResultStatus {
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
    client?: Client
}

function getStatusMeta(status: string | undefined, refunded: boolean) {
    if (refunded) return { label: 'Refunded', className: 'badge-inactive' }
    if (status === 'validated') return { label: 'Validated', className: 'badge-active' }
    if (status === 'completed') return { label: 'Completed', className: 'badge-partial' }
    if (status === 'pending') return { label: 'Pending', className: 'badge-muted' }
    return { label: 'No Result', className: 'badge-muted' }
}

export default function BillingReportPage() {
    const router = useRouter()
    const billingId = Array.isArray(router.query.billingId)
        ? router.query.billingId[0]
        : router.query.billingId

    const [billing, setBilling] = useState<BillingDetail | null>(null)
    const [services, setServices] = useState<Service[]>([])
    const [statusMap, setStatusMap] = useState<Record<number, string>>({})
    const [loading, setLoading] = useState(true)
    const [selectedIds, setSelectedIds] = useState<number[]>([])

    useEffect(() => {
        if (!billingId) return

        async function load() {
            setLoading(true)
            try {
                const [billingRes, servicesRes, statusRes] = await Promise.all([
                    customFetch<BillingDetail>({ path: `/billings/billing/${billingId}?status=full` }),
                    customFetch<{ data: Service[]; total: number }>({
                        path: `/services/billing/${billingId}`,
                        params: { page: 1, limit: 200 },
                    }),
                    customFetch<{ data: ResultStatus[] }>({
                        path: `/testresults/billing/${billingId}/status`,
                    }),
                ])

                setBilling(billingRes)
                setServices(servicesRes.data ?? [])

                const map: Record<number, string> = {}
                for (const row of statusRes.data ?? []) {
                    map[row.serviceId] = row.status
                }
                setStatusMap(map)
                const autoSelected = (servicesRes.data ?? [])
                    .filter(s => !s.refunded && map[s.id] === 'validated')
                    .map(s => s.id)
                setSelectedIds(autoSelected)
            } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Failed to load billing details')
            } finally {
                setLoading(false)
            }
        }

        void load()
    }, [billingId])

    const validatedServices = services.filter(
        (s) => !s.refunded && statusMap[s.id] === 'validated'
    )

    function toggleSelect(id: number) {
        setSelectedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
    }

    function toggleAll() {
        if (selectedIds.length === validatedServices.length && validatedServices.length > 0) {
            setSelectedIds([])
        } else {
            setSelectedIds(validatedServices.map((s) => s.id))
        }
    }

    function patientName(c?: Client) {
        if (!c) return billing?.patientId ?? ''
        return [c.firstname, c.middlename, c.lastname].filter(Boolean).join(' ')
    }

    const allSelected = validatedServices.length > 0 && selectedIds.length === validatedServices.length

    if (loading) {
        return (
            <div className="pls-page-container">
                <div className="pls-card p-5 text-center text-muted d-flex align-items-center justify-content-center gap-2">
                    <span className="spinner-border spinner-border-sm text-primary" role="status" />
                    <span>Loading billing report details...</span>
                </div>
            </div>
        )
    }

    if (!billing) {
        return (
            <div className="pls-page-container">
                <div className="pls-card p-5 text-center">
                    <FileText size={36} className="text-muted mb-2 opacity-50" />
                    <h2 className="h6 fw-bold mb-1">Billing Record Not Found</h2>
                    <p className="small text-muted mb-3">
                        We could not find a billing record for ID <code>{billingId}</code>.
                    </p>
                    <Button variant="outline-secondary" size="sm" onClick={() => router.back()}>
                        <ArrowLeft size={14} className="me-1" /> Go Back
                    </Button>
                </div>
            </div>
        )
    }

    const client = billing.client
    const balance = Math.max(0, Number(billing.totalPayable || 0) - Number(billing.totalPaid || 0))
    const formattedDate = billing.billingDate ? format(new Date(billing.billingDate), 'dd MMM yyyy') : '—'

    return (
        <div className="pls-page-container">
            {/* Page Header */}
            <div className="pls-page-header">
                <div className="pls-page-title-group">
                    <div className="d-flex align-items-center gap-2 mb-1">
                        <span
                            className="text-uppercase fw-semibold"
                            style={{ fontSize: 11, letterSpacing: '0.08em', color: 'var(--muted-foreground)' }}
                        >
                            Reports / Billing
                        </span>
                        <span className="pls-badge badge-muted">{billing.billingId}</span>
                    </div>
                    <h1 className="pls-page-title">
                        <FileText className="pls-page-title-icon" size={24} />
                        {patientName(client) || 'Billing Report'}
                    </h1>
                    <p className="pls-page-subtitle">
                        Review ordered tests, verify validation status, and print combined laboratory reports.
                    </p>
                </div>
                <div className="pls-page-actions">
                    <Button variant="outline-secondary" size="sm" onClick={() => router.back()} className="d-flex align-items-center gap-1">
                        <ArrowLeft size={15} /> Back
                    </Button>
                    <Button
                        variant="primary"
                        size="sm"
                        disabled={selectedIds.length === 0}
                        onClick={() => router.push(`/reports/service/multi?services=${selectedIds.join(',')}`)}
                        className="d-flex align-items-center gap-2 px-3"
                    >
                        <Printer size={15} />
                        Print Selected ({selectedIds.length})
                    </Button>
                </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="row g-3">
                <div className="col-6 col-lg-3">
                    <div className="pps-stat-card">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                            <span className="pps-stat-label mb-0">Total Payable</span>
                            <Wallet size={16} className="text-muted" />
                        </div>
                        <div className="pps-stat-value" style={{ fontSize: 24 }}>
                            GHS {Number(billing.totalPayable || 0).toFixed(2)}
                        </div>
                        <div className="pps-stat-sub">
                            {Number(billing.totalDiscount || 0) > 0
                                ? `Discount: GHS ${Number(billing.totalDiscount).toFixed(2)}`
                                : 'Standard invoice total'}
                        </div>
                    </div>
                </div>
                <div className="col-6 col-lg-3">
                    <div className="pps-stat-card">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                            <span className="pps-stat-label mb-0">Amount Paid</span>
                            <CheckCircle2 size={16} style={{ color: '#15803d' }} />
                        </div>
                        <div className="pps-stat-value" style={{ fontSize: 24, color: '#15803d' }}>
                            GHS {Number(billing.totalPaid || 0).toFixed(2)}
                        </div>
                        <div className="pps-stat-sub">
                            {balance > 0 ? `Balance due: GHS ${balance.toFixed(2)}` : 'Paid in full'}
                        </div>
                    </div>
                </div>
                <div className="col-6 col-lg-3">
                    <div className="pps-stat-card">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                            <span className="pps-stat-label mb-0">Ordered Tests</span>
                            <FlaskConical size={16} style={{ color: 'var(--theme-accent)' }} />
                        </div>
                        <div className="pps-stat-value" style={{ fontSize: 24 }}>
                            {services.length}
                        </div>
                        <div className="pps-stat-sub">
                            {validatedServices.length} validated ready
                        </div>
                    </div>
                </div>
                <div className="col-6 col-lg-3">
                    <div className="pps-stat-card">
                        <div className="d-flex align-items-center justify-content-between mb-1">
                            <span className="pps-stat-label mb-0">Selected to Print</span>
                            <Clock size={16} className="text-muted" />
                        </div>
                        <div className="pps-stat-value" style={{ fontSize: 24, color: 'var(--theme-accent)' }}>
                            {selectedIds.length}
                        </div>
                        <div className="pps-stat-sub">
                            Combined report queue
                        </div>
                    </div>
                </div>
            </div>

            {/* Patient Information Card */}
            <div className="pls-card">
                <div className="px-4 py-3 border-bottom d-flex align-items-center gap-2">
                    <User size={16} style={{ color: 'var(--theme-accent)' }} />
                    <h2 className="mb-0" style={{ fontSize: 15, fontWeight: 700 }}>
                        Patient Information
                    </h2>
                </div>
                <div className="p-4">
                    <div className="row g-3">
                        <div className="col-6 col-md-4 col-lg-3">
                            <div className="text-uppercase fw-bold" style={{ fontSize: 11, letterSpacing: '0.05em', color: 'var(--muted-foreground)' }}>
                                Full Name
                            </div>
                            <div className="fw-semibold mt-1" style={{ fontSize: 14 }}>
                                {patientName(client) || '—'}
                            </div>
                        </div>
                        <div className="col-6 col-md-4 col-lg-2">
                            <div className="text-uppercase fw-bold" style={{ fontSize: 11, letterSpacing: '0.05em', color: 'var(--muted-foreground)' }}>
                                Patient ID
                            </div>
                            <div className="fw-semibold mt-1" style={{ fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
                                {billing.patientId || '—'}
                            </div>
                        </div>
                        <div className="col-6 col-md-4 col-lg-2">
                            <div className="text-uppercase fw-bold" style={{ fontSize: 11, letterSpacing: '0.05em', color: 'var(--muted-foreground)' }}>
                                Age / Gender
                            </div>
                            <div className="fw-semibold mt-1 text-capitalize" style={{ fontSize: 13 }}>
                                {client?.age !== undefined ? `${client.age} ${client.ageType || 'Yrs'}` : '—'}
                                {client?.gender ? ` · ${client.gender}` : ''}
                            </div>
                        </div>
                        <div className="col-6 col-md-6 col-lg-3">
                            <div className="text-uppercase fw-bold d-flex align-items-center gap-1" style={{ fontSize: 11, letterSpacing: '0.05em', color: 'var(--muted-foreground)' }}>
                                <Phone size={11} /> Contact
                            </div>
                            <div className="fw-semibold mt-1" style={{ fontSize: 13 }}>
                                {client?.mobile || '—'}
                            </div>
                        </div>
                        <div className="col-6 col-md-6 col-lg-2">
                            <div className="text-uppercase fw-bold d-flex align-items-center gap-1" style={{ fontSize: 11, letterSpacing: '0.05em', color: 'var(--muted-foreground)' }}>
                                <Calendar size={11} /> Billing Date
                            </div>
                            <div className="fw-semibold mt-1" style={{ fontSize: 13 }}>
                                {formattedDate}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Ordered Tests Table */}
            <div className="pls-card">
                <div className="px-4 py-3 border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div className="d-flex align-items-center gap-2">
                        <FlaskConical size={16} style={{ color: 'var(--theme-accent)' }} />
                        <h2 className="mb-0" style={{ fontSize: 15, fontWeight: 700 }}>
                            Tests &amp; Report Status
                        </h2>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                        {validatedServices.length > 0 ? (
                            <>
                                <span className="small text-muted">
                                    {selectedIds.length} of {validatedServices.length} validated selected
                                </span>
                                <Button variant="outline-secondary" size="sm" onClick={toggleAll}>
                                    {allSelected ? 'Clear All' : 'Select All Validated'}
                                </Button>
                            </>
                        ) : (
                            <span className="small text-muted">No validated tests available to print yet</span>
                        )}
                    </div>
                </div>

                <div className="table-responsive">
                    <table className="table align-middle mb-0">
                        <thead>
                            <tr>
                                <th style={{ width: 44, paddingLeft: 18 }}>
                                    <input
                                        type="checkbox"
                                        className="form-check-input mt-0"
                                        checked={allSelected}
                                        disabled={validatedServices.length === 0}
                                        onChange={toggleAll}
                                        aria-label="Select all validated tests"
                                    />
                                </th>
                                <th>Test Panel</th>
                                <th>Category</th>
                                <th>Test ID</th>
                                <th className="text-end">Price (GHS)</th>
                                <th>Status</th>
                                <th className="text-end" style={{ paddingRight: 18 }}>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {services.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="text-center text-muted py-5">
                                        No tests found for this billing record.
                                    </td>
                                </tr>
                            ) : (
                                services.map((svc) => {
                                    const status = statusMap[svc.id]
                                    const isValidated = status === 'validated'
                                    const isSelected = selectedIds.includes(svc.id)
                                    const isRefunded = svc.refunded
                                    const canSelect = isValidated && !isRefunded
                                    const badge = getStatusMeta(status, isRefunded)

                                    return (
                                        <tr
                                            key={svc.id}
                                            style={{
                                                background: isSelected ? 'rgba(15, 82, 214, 0.04)' : undefined,
                                                opacity: isRefunded ? 0.65 : 1,
                                            }}
                                        >
                                            <td style={{ paddingLeft: 18 }}>
                                                <input
                                                    type="checkbox"
                                                    className="form-check-input mt-0"
                                                    checked={isSelected}
                                                    disabled={!canSelect}
                                                    style={!canSelect ? { cursor: 'not-allowed' } : { cursor: 'pointer' }}
                                                    title={!canSelect ? (isRefunded ? 'Refunded' : 'Not yet validated') : 'Select to print'}
                                                    onChange={() => canSelect && toggleSelect(svc.id)}
                                                    aria-label={`Select ${svc.panelName || svc.testId}`}
                                                />
                                            </td>
                                            <td className="fw-semibold">{svc.panelName || '—'}</td>
                                            <td className="text-muted">{svc.categoryName || '—'}</td>
                                            <td className="text-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                                {svc.testId}
                                            </td>
                                            <td className="text-end fw-medium" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                                {Number(svc.price || 0).toFixed(2)}
                                            </td>
                                            <td>
                                                <span className={`pls-badge ${badge.className}`}>{badge.label}</span>
                                            </td>
                                            <td className="text-end" style={{ paddingRight: 18 }}>
                                                {canSelect ? (
                                                    <Button
                                                        variant="outline-primary"
                                                        size="sm"
                                                        onClick={() => router.push(`/reports/service/${svc.id}`)}
                                                        className="d-inline-flex align-items-center gap-1"
                                                    >
                                                        <Eye size={14} /> View
                                                    </Button>
                                                ) : (
                                                    <span className="small text-muted">—</span>
                                                )}
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { customFetch } from '@/lib/api'
import { toast } from 'sonner'
import { Button, Badge } from 'react-bootstrap'
import { ArrowLeft, Printer } from 'lucide-react'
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
            } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Failed to load billing details')
            } finally {
                setLoading(false)
            }
        }

        load()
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
            <div className="container-fluid p-4 d-flex align-items-center gap-2 text-muted">
                <span className="spinner-border spinner-border-sm" /> Loading...
            </div>
        )
    }

    if (!billing) {
        return <div className="container-fluid p-4 text-muted">Billing not found.</div>
    }

    const client = billing.client

    return (
        <div className="container-fluid p-4" style={{ maxWidth: 1000 }}>
            {/* Toolbar */}
            <div className="d-flex justify-content-between align-items-center mb-3">
                <Button variant="outline-secondary" size="sm" onClick={() => router.back()}>
                    <ArrowLeft size={14} className="me-1" /> Back
                </Button>
                {selectedIds.length > 0 && (
                    <Button
                        variant="dark"
                        size="sm"
                        onClick={() => router.push(`/reports/service/multi?services=${selectedIds.join(',')}`)}
                    >
                        <Printer size={14} className="me-1" />
                        Print Selected ({selectedIds.length})
                    </Button>
                )}
            </div>

            {/* Patient info card */}
            <div className="card mb-3">
                <div className="card-body p-3">
                    <h6 className="card-title mb-2 fw-bold text-uppercase" style={{ fontSize: '0.8rem', letterSpacing: 1 }}>
                        Patient Information
                    </h6>
                    <div className="row g-2" style={{ fontSize: '0.9rem' }}>
                        <div className="col-md-4">
                            <span className="text-muted">Full Name: </span>
                            <strong>{patientName(client)}</strong>
                        </div>
                        <div className="col-md-3">
                            <span className="text-muted">Patient ID: </span>
                            <code>{billing.patientId}</code>
                        </div>
                        <div className="col-md-3">
                            <span className="text-muted">Billing ID: </span>
                            <code>{billing.billingId}</code>
                        </div>
                        <div className="col-md-2">
                            <span className="text-muted">Date: </span>
                            {format(new Date(billing.billingDate), 'dd MMM yyyy')}
                        </div>
                        {client?.gender && (
                            <div className="col-md-2">
                                <span className="text-muted">Gender: </span>{client.gender}
                            </div>
                        )}
                        {client?.age !== undefined && (
                            <div className="col-md-2">
                                <span className="text-muted">Age: </span>{client.age} {client.ageType || 'Yrs'}
                            </div>
                        )}
                        {client?.mobile && (
                            <div className="col-md-3">
                                <span className="text-muted">Phone: </span>{client.mobile}
                            </div>
                        )}
                        <div className="col-md-2">
                            <span className="text-muted">Total: </span>
                            <strong>GHS {Number(billing.totalPayable).toFixed(2)}</strong>
                        </div>
                        <div className="col-md-2">
                            <span className="text-muted">Paid: </span>
                            <strong>GHS {Number(billing.totalPaid).toFixed(2)}</strong>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tests table */}
            <div className="card">
                <div className="card-body p-3">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                        <h6 className="mb-0 fw-bold text-uppercase" style={{ fontSize: '0.8rem', letterSpacing: 1 }}>
                            Tests
                        </h6>
                        {validatedServices.length > 0 && (
                            <span className="text-muted small">
                                {validatedServices.length} validated — check to select for print
                            </span>
                        )}
                    </div>
                    <table className="table table-hover align-middle mb-0" style={{ fontSize: '0.9rem' }}>
                        <thead className="table-light">
                            <tr>
                                <th style={{ width: 36 }}>
                                    <input
                                        type="checkbox"
                                        checked={allSelected}
                                        disabled={validatedServices.length === 0}
                                        onChange={toggleAll}
                                        title="Select all validated"
                                    />
                                </th>
                                <th>Panel</th>
                                <th>Category</th>
                                <th>Test ID</th>
                                <th>Price (GHS)</th>
                                <th>Status</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {services.length === 0 && (
                                <tr><td colSpan={7} className="text-center text-muted py-3">No tests found.</td></tr>
                            )}
                            {services.map((svc) => {
                                const status = statusMap[svc.id]
                                const isValidated = status === 'validated'
                                const isSelected = selectedIds.includes(svc.id)
                                const isRefunded = svc.refunded
                                const canSelect = isValidated && !isRefunded

                                return (
                                    <tr key={svc.id} className={isRefunded ? 'text-muted' : ''}>
                                        <td>
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                disabled={!canSelect}
                                                style={!canSelect ? { opacity: 0.3, cursor: 'not-allowed' } : undefined}
                                                title={!canSelect ? (isRefunded ? 'Refunded' : 'Not yet validated') : 'Select to print'}
                                                onChange={() => canSelect && toggleSelect(svc.id)}
                                            />
                                        </td>
                                        <td>{svc.panelName || '—'}</td>
                                        <td className="text-muted small">{svc.categoryName || '—'}</td>
                                        <td><code className="small">{svc.testId}</code></td>
                                        <td>{Number(svc.price).toFixed(2)}</td>
                                        <td>
                                            {isRefunded ? (
                                                <Badge bg="secondary">Refunded</Badge>
                                            ) : status === 'validated' ? (
                                                <Badge bg="success">Validated</Badge>
                                            ) : status === 'completed' ? (
                                                <Badge bg="info">Completed</Badge>
                                            ) : status === 'pending' ? (
                                                <Badge bg="warning" text="dark">Pending</Badge>
                                            ) : (
                                                <Badge bg="light" text="dark">No Result</Badge>
                                            )}
                                        </td>
                                        <td>
                                            {isValidated && !isRefunded && (
                                                <Button
                                                    variant="outline-secondary"
                                                    size="sm"
                                                    onClick={() => router.push(`/reports/service/${svc.id}`)}
                                                >
                                                    View
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

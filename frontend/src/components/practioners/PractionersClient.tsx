"use client"

import { useState, useEffect, useMemo, Suspense } from "react"
import { customFetch, customDelete } from "@/lib/api"
import { Button } from "react-bootstrap"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { CheckCircle2, Mail, Pencil, Percent, Phone, Plus, Search, Stethoscope, Trash2 } from "lucide-react"

interface Practitioner {
    id: number
    organizationId: number
    code: string
    title: string | null
    firstName: string
    lastName: string
    occupation: string
    phone: string | null
    email: string | null
    status: string
    commission_rate: number | null
    createdAt: string
    updatedAt: string
    organizationName: string
}

interface PractitionersResponse {
    data: Practitioner[]
    meta: {
        lastPage: number
        page: number
        pageSize: number
        total: number
    }
}

export default function PractitionersClient() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [loading, setLoading] = useState(false)
    const [practitioners, setPractitioners] = useState<Practitioner[]>([])
    const [searchInput, setSearchInput] = useState("")
    const [debouncedQuery, setDebouncedQuery] = useState("")
    const [meta, setMeta] = useState({
        lastPage: 1,
        page: 1,
        pageSize: 10,
        total: 0
    })

    const page = Number(searchParams.get("page")) || 1
    const pageSize = Number(searchParams.get("pageSize")) || 10
    const q = searchParams.get("q")?.trim() || ""

    useEffect(() => {
        setSearchInput(q)
        setDebouncedQuery(q)
    }, [q])

    useEffect(() => {
        const timeout = setTimeout(() => {
            setDebouncedQuery(searchInput.trim())
        }, 350)

        return () => clearTimeout(timeout)
    }, [searchInput])

    useEffect(() => {
        if (debouncedQuery === q) return

        const params = new URLSearchParams(searchParams.toString())
        params.set("page", "1")
        params.set("pageSize", String(pageSize))

        if (debouncedQuery) {
            params.set("q", debouncedQuery)
        } else {
            params.delete("q")
        }

        router.push(`/practitioners?${params.toString()}`)
    }, [debouncedQuery, q, pageSize, router, searchParams])

    useEffect(() => {
        void fetchPractitioners()
    }, [page, pageSize, q])

    async function fetchPractitioners() {
        try {
            setLoading(true)
            const response = await customFetch<PractitionersResponse>({
                path: "/practitioners",
                params: { page, pageSize, q }
            })
            if (response && Array.isArray(response.data)) {
                setPractitioners(response.data)
            } else {
                setPractitioners([])
            }
            if (response?.meta) setMeta(response.meta)
        } catch {
            toast.error("Failed to load practitioners")
        } finally {
            setLoading(false)
        }
    }

    function handlePageChange(newPage: number) {
        const params = new URLSearchParams(searchParams.toString())
        params.set("page", String(newPage))
        params.set("pageSize", String(pageSize))
        if (q) {
            params.set("q", q)
        } else {
            params.delete("q")
        }
        router.push(`/practitioners?${params.toString()}`)
    }

    async function handleDelete(id: number) {
        if (!confirm("Are you sure you want to delete this practitioner?")) return

        try {
            setLoading(true)
            await customDelete({
                path: `/practitioners/${id}`,
            })
            toast.success("Practitioner deleted successfully")
            void fetchPractitioners()
        } catch {
            toast.error("Failed to delete practitioner")
        } finally {
            setLoading(false)
        }
    }

    const stats = useMemo(() => {
        const activeCount = practitioners.filter(p => p.status?.toLowerCase() === 'active').length
        const withCommission = practitioners.filter(p => Boolean(p.commission_rate && p.commission_rate > 0)).length
        return { activeCount, withCommission }
    }, [practitioners])

    return (
        <Suspense fallback={<div className="p-4 text-center text-muted">Loading practitioners...</div>}>
            <div className="pls-page-container">
                <div className="pls-page-header">
                    <div className="pls-page-title-group">
                        <span
                            className="text-uppercase fw-semibold"
                            style={{ fontSize: 11, letterSpacing: '0.08em', color: 'var(--muted-foreground)' }}
                        >
                            Directory
                        </span>
                        <h1 className="pls-page-title">
                            <Stethoscope className="pls-page-title-icon" size={24} />
                            Healthcare Practitioners
                        </h1>
                        <p className="pls-page-subtitle">
                            Manage medical doctors, referring clinicians, and clinical consultation contacts.
                        </p>
                    </div>
                    <div className="pls-page-actions">
                        <Link href="/practitioners/new" className="text-decoration-none">
                            <Button variant="primary" size="sm" className="d-flex align-items-center gap-2 px-3">
                                <Plus size={16} />
                                Add Practitioner
                            </Button>
                        </Link>
                    </div>
                </div>

                {/* KPI Row */}
                <div className="row g-3">
                    <div className="col-6 col-md-4">
                        <div className="pps-stat-card">
                            <div className="d-flex align-items-center justify-content-between mb-1">
                                <span className="pps-stat-label mb-0">Total Practitioners</span>
                                <Stethoscope size={16} style={{ color: 'var(--theme-accent)' }} />
                            </div>
                            <div className="pps-stat-value" style={{ fontSize: 26 }}>{meta.total}</div>
                            <div className="pps-stat-sub">Registered clinicians</div>
                        </div>
                    </div>
                    <div className="col-6 col-md-4">
                        <div className="pps-stat-card">
                            <div className="d-flex align-items-center justify-content-between mb-1">
                                <span className="pps-stat-label mb-0">Active on Page</span>
                                <CheckCircle2 size={16} style={{ color: '#15803d' }} />
                            </div>
                            <div className="pps-stat-value" style={{ fontSize: 26, color: '#15803d' }}>{stats.activeCount}</div>
                            <div className="pps-stat-sub">Active referring doctors</div>
                        </div>
                    </div>
                    <div className="col-12 col-md-4">
                        <div className="pps-stat-card">
                            <div className="d-flex align-items-center justify-content-between mb-1">
                                <span className="pps-stat-label mb-0">Commission Enabled</span>
                                <Percent size={16} className="text-muted" />
                            </div>
                            <div className="pps-stat-value" style={{ fontSize: 26 }}>{stats.withCommission}</div>
                            <div className="pps-stat-sub">On current page view</div>
                        </div>
                    </div>
                </div>

                <div className="pls-card">
                    <div className="pls-toolbar">
                        <div className="pls-search-box" style={{ maxWidth: 380 }}>
                            <Search size={16} className="text-muted flex-shrink-0" />
                            <input
                                type="search"
                                placeholder="Search by code, name, phone, or email..."
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                            />
                        </div>
                        <span className="small text-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            Showing {practitioners.length} of {meta.total} practitioners
                        </span>
                    </div>

                    <div className="table-responsive">
                        <table className="table align-middle mb-0">
                            <thead>
                                <tr>
                                    <th style={{ paddingLeft: 18 }}>Practitioner</th>
                                    <th>Occupation</th>
                                    <th>Organization</th>
                                    <th>Phone / Email</th>
                                    <th className="text-end">Commission</th>
                                    <th>Status</th>
                                    <th>Created</th>
                                    <th className="text-end" style={{ paddingRight: 18 }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan={8} className="text-center text-muted py-5">
                                            <span className="spinner-border spinner-border-sm text-primary me-2" role="status" />
                                            Loading practitioners...
                                        </td>
                                    </tr>
                                ) : practitioners.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="text-center text-muted py-5">
                                            <Stethoscope size={32} className="opacity-50 mb-2 d-block mx-auto" />
                                            <div className="fw-semibold mb-1">No practitioners found</div>
                                            <div className="small">
                                                {q ? 'Try adjusting your search query.' : 'Add a healthcare practitioner to get started.'}
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    practitioners.map((practitioner) => {
                                        const displayName = [
                                            practitioner.title,
                                            practitioner.firstName,
                                            practitioner.lastName,
                                        ].filter(Boolean).join(' ')
                                        return (
                                            <tr key={practitioner.id}>
                                                <td style={{ paddingLeft: 18 }}>
                                                    <div className="fw-semibold">{displayName}</div>
                                                    <div className="small text-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                                        {practitioner.code}
                                                    </div>
                                                </td>
                                                <td>
                                                    <span className="pls-badge badge-muted text-capitalize">
                                                        {practitioner.occupation.split("_").join(" ")}
                                                    </span>
                                                </td>
                                                <td>{practitioner.organizationName || '—'}</td>
                                                <td>
                                                    <div className="d-flex flex-column gap-1" style={{ fontSize: 12.5 }}>
                                                        {practitioner.phone ? (
                                                            <span className="d-inline-flex align-items-center gap-1">
                                                                <Phone size={12} className="text-muted" /> {practitioner.phone}
                                                            </span>
                                                        ) : null}
                                                        {practitioner.email ? (
                                                            <span className="d-inline-flex align-items-center gap-1 text-muted">
                                                                <Mail size={12} /> {practitioner.email}
                                                            </span>
                                                        ) : null}
                                                        {!practitioner.phone && !practitioner.email ? (
                                                            <span className="text-muted">—</span>
                                                        ) : null}
                                                    </div>
                                                </td>
                                                <td className="text-end fw-medium" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                                    {practitioner.commission_rate
                                                        ? `${practitioner.commission_rate}%`
                                                        : <span className="text-muted">—</span>}
                                                </td>
                                                <td>
                                                    <span className={`pls-badge ${practitioner.status.toLowerCase() === 'active' ? 'badge-active' : 'badge-inactive'}`}>
                                                        {practitioner.status}
                                                    </span>
                                                </td>
                                                <td className="text-muted" style={{ fontSize: 12.5 }}>
                                                    {new Date(practitioner.createdAt).toLocaleDateString()}
                                                </td>
                                                <td className="text-end" style={{ paddingRight: 18 }}>
                                                    <div className="d-inline-flex gap-2">
                                                        <Link href={`/practitioners/${practitioner.id}`} className="text-decoration-none">
                                                            <Button variant="outline-primary" size="sm" className="d-inline-flex align-items-center gap-1">
                                                                <Pencil size={13} /> Edit
                                                            </Button>
                                                        </Link>
                                                        <Button
                                                            variant="outline-danger"
                                                            size="sm"
                                                            onClick={() => handleDelete(practitioner.id)}
                                                            disabled={loading}
                                                            aria-label={`Delete ${displayName}`}
                                                            title="Delete practitioner"
                                                            className="d-inline-flex align-items-center"
                                                        >
                                                            <Trash2 size={13} />
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        )
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="pls-pagination-bar">
                        <span className="small text-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            Page <strong>{meta.page}</strong> of <strong>{meta.lastPage}</strong> ({meta.total} records)
                        </span>
                        <div className="d-flex gap-2">
                            <Button
                                onClick={() => handlePageChange(page - 1)}
                                disabled={page <= 1 || loading}
                                variant="outline-secondary"
                                size="sm"
                            >
                                Previous
                            </Button>
                            <Button
                                onClick={() => handlePageChange(page + 1)}
                                disabled={page >= meta.lastPage || loading}
                                variant="outline-secondary"
                                size="sm"
                            >
                                Next
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </Suspense>
    )
}

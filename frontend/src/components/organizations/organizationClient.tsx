"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { customFetch } from "@/lib/api"
import { Button } from "react-bootstrap"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { Building2, CheckCircle2, Mail, Percent, Pencil, Phone, Plus, Search } from "lucide-react"

interface Organization {
  id: number
  name: string
  code: string
  type: string
  address: string
  phone: string
  email: string | null
  contactPerson: string
  status: 'active' | 'inactive'
  commission_rate: number | null
  createdAt: string
  updatedAt: string
}

interface OrganizationsResponse {
  data: Organization[]
  meta: {
    lastPage: number
    page: number
    pageSize: number
    total: number
  }
}

export default function OrganizationsClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [organizations, setOrganizations] = useState<Organization[]>([])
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

    router.push(`/organizations?${params.toString()}`)
  }, [debouncedQuery, q, pageSize, router, searchParams])

  const fetchOrganizations = useCallback(async () => {
    try {
      setLoading(true)
      const response = await customFetch<OrganizationsResponse>({
        path: "/organizations",
        params: { page, pageSize, q }
      })
      setOrganizations(response.data ?? [])
      if (response.meta) setMeta(response.meta)
    } catch {
      toast.error("Failed to load organizations")
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, q])

  useEffect(() => {
    void fetchOrganizations()
  }, [fetchOrganizations])

  function handlePageChange(newPage: number) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("page", String(newPage))
    params.set("pageSize", String(pageSize))
    if (q) {
      params.set("q", q)
    } else {
      params.delete("q")
    }
    router.push(`/organizations?${params.toString()}`)
  }

  const stats = useMemo(() => {
    const activeCount = organizations.filter(org => org.status?.toLowerCase() === 'active').length
    const withCommission = organizations.filter(org => Boolean(org.commission_rate && org.commission_rate > 0)).length
    return { activeCount, withCommission }
  }, [organizations])

  return (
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
            <Building2 className="pls-page-title-icon" size={24} />
            Partner Organizations
          </h1>
          <p className="pls-page-subtitle">
            Manage partner hospitals, medical centers, HMOs, and institutional corporate accounts.
          </p>
        </div>
        <div className="pls-page-actions">
          <Link href="/organizations/new" className="text-decoration-none">
            <Button variant="primary" size="sm" className="d-flex align-items-center gap-2 px-3">
              <Plus size={16} />
              Add Organization
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="row g-3">
        <div className="col-6 col-md-4">
          <div className="pps-stat-card">
            <div className="d-flex align-items-center justify-content-between mb-1">
              <span className="pps-stat-label mb-0">Total Organizations</span>
              <Building2 size={16} style={{ color: 'var(--theme-accent)' }} />
            </div>
            <div className="pps-stat-value" style={{ fontSize: 26 }}>{meta.total}</div>
            <div className="pps-stat-sub">Registered partner accounts</div>
          </div>
        </div>
        <div className="col-6 col-md-4">
          <div className="pps-stat-card">
            <div className="d-flex align-items-center justify-content-between mb-1">
              <span className="pps-stat-label mb-0">Active on Page</span>
              <CheckCircle2 size={16} style={{ color: '#15803d' }} />
            </div>
            <div className="pps-stat-value" style={{ fontSize: 26, color: '#15803d' }}>{stats.activeCount}</div>
            <div className="pps-stat-sub">Operational referring entities</div>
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
              placeholder="Search by name, code, phone, or email..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <span className="small text-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
            Showing {organizations.length} of {meta.total} organizations
          </span>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ paddingLeft: 18 }}>Organization</th>
                <th>Type</th>
                <th>Contact Person</th>
                <th>Phone / Email</th>
                <th className="text-end">Commission</th>
                <th>Status</th>
                <th>Created</th>
                <th className="text-end" style={{ paddingRight: 18 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center text-muted py-5">
                    <span className="spinner-border spinner-border-sm text-primary me-2" role="status" />
                    Loading organizations...
                  </td>
                </tr>
              ) : organizations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-muted py-5">
                    <Building2 size={32} className="opacity-50 mb-2 d-block mx-auto" />
                    <div className="fw-semibold mb-1">No organizations found</div>
                    <div className="small">
                      {q ? 'Try adjusting your search query.' : 'Add a partner organization to get started.'}
                    </div>
                  </td>
                </tr>
              ) : (
                organizations.map((org) => (
                  <tr key={org.id}>
                    <td style={{ paddingLeft: 18 }}>
                      <div className="fw-semibold">{org.name}</div>
                      <div className="small text-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {org.code}
                      </div>
                    </td>
                    <td>
                      <span className="pls-badge badge-muted text-capitalize">{org.type}</span>
                    </td>
                    <td>{org.contactPerson || '—'}</td>
                    <td>
                      <div className="d-flex flex-column gap-1" style={{ fontSize: 12.5 }}>
                        {org.phone ? (
                          <span className="d-inline-flex align-items-center gap-1">
                            <Phone size={12} className="text-muted" /> {org.phone}
                          </span>
                        ) : null}
                        {org.email ? (
                          <span className="d-inline-flex align-items-center gap-1 text-muted">
                            <Mail size={12} /> {org.email}
                          </span>
                        ) : null}
                        {!org.phone && !org.email ? <span className="text-muted">—</span> : null}
                      </div>
                    </td>
                    <td className="text-end fw-medium" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {org.commission_rate ? `${org.commission_rate}%` : <span className="text-muted">—</span>}
                    </td>
                    <td>
                      <span className={`pls-badge ${org.status.toLowerCase() === 'active' ? 'badge-active' : 'badge-inactive'}`}>
                        {org.status}
                      </span>
                    </td>
                    <td className="text-muted" style={{ fontSize: 12.5 }}>
                      {new Date(org.createdAt).toLocaleDateString()}
                    </td>
                    <td className="text-end" style={{ paddingRight: 18 }}>
                      <Link href={`/organizations/${org.id}`} className="text-decoration-none">
                        <Button variant="outline-primary" size="sm" className="d-inline-flex align-items-center gap-1">
                          <Pencil size={13} /> Edit
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))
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
  )
}

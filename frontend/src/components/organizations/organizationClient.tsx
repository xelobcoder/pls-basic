"use client"

import { useState, useEffect, useCallback } from "react"
import { customFetch } from "@/lib/api"
import { Button, Form } from "react-bootstrap"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { Building2, Search, Plus } from "lucide-react"
import styles from '../../../styles/SmsTemplateList.module.css'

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
      setOrganizations(response.data)
      setMeta(response.meta)
    } catch {
      toast.error("Failed to load organizations")
    } finally {
      setLoading(false)
    }
  }, [page, pageSize, q])

  useEffect(() => {
    fetchOrganizations()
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

  return (
    <div className="pls-page-container">
      <div className="pls-page-header">
        <div className="pls-page-title-group">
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
            <Button variant="outline-primary" size="sm" className="d-flex align-items-center gap-2">
              <Plus size={16} />
              Add Organization
            </Button>
          </Link>
        </div>
      </div>

      <div className="pls-card">
        <div className="pls-toolbar">
          <div className="pls-search-box">
            <Search size={16} className="text-muted" />
            <input
              type="search"
              placeholder="Filter by name, code, phone, email..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
        </div>

        <div className="table-responsive p-3">
          <table className={styles.table}>
            <thead className="table-light">
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Type</th>
                <th>Status</th>
                <th>Contact Person</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Commission (%)</th>
                <th>Created At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {organizations.map((org) => (
                <tr key={org.id}>
                  <td className="fw-medium">{org.code}</td>
                  <td className="fw-semibold">{org.name}</td>
                  <td className="text-capitalize">{org.type}</td>
                  <td>
                    <span className={`pls-badge ${org.status.toLowerCase() === 'active' ? 'badge-active' : 'badge-inactive'}`}>
                      {org.status}
                    </span>
                  </td>
                  <td>{org.contactPerson || '—'}</td>
                  <td>{org.phone || '—'}</td>
                  <td>{org.email || '—'}</td>
                  <td>{org.commission_rate ? `${org.commission_rate}%` : 'N/A'}</td>
                  <td>{new Date(org.createdAt).toLocaleDateString()}</td>
                  <td>
                    <Link href={`/organizations/${org.id}`} className="text-decoration-none">
                      <Button variant="outline-primary" size="sm">
                        Edit
                      </Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="d-flex justify-content-between align-items-center px-3 py-2 border-top bg-light">
          <Button
            onClick={() => handlePageChange(page - 1)}
            disabled={page <= 1 || loading}
            variant="outline-secondary"
            size="sm"
          >
            Previous
          </Button>
          <span className="small text-muted">
            Page {meta.page} of {meta.lastPage} ({meta.total} records)
          </span>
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
  )
}
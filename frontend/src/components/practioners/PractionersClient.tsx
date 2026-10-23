"use client"


import { useState, useEffect, Suspense } from "react"
import { customFetch, customDelete } from "@/lib/api"
import { Button, Form } from "react-bootstrap"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { Stethoscope, Search, Plus } from "lucide-react"
import styles from '../../../styles/SmsTemplateList.module.css'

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
        fetchPractitioners()
    }, [page, pageSize, q])

    async function fetchPractitioners() {
        try {
            setLoading(true)
            const response = await customFetch<PractitionersResponse>({
                path: "/practitioners",
                params: { page, pageSize, q }
            })
            if (response && response.data && Array.isArray(
                response.data
            )) {
                setPractitioners(response.data)
            } else {
                setPractitioners([])
            }
            setMeta(response.meta)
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
        if (!confirm("Are you sure you want to delete this practitioner?")) return;

        try {
            setLoading(true)
            await customDelete({
                path: `/practitioners/${id}`,
            })
            toast.success("Practitioner deleted successfully")
            fetchPractitioners()
        } catch {
            toast.error("Failed to delete practitioner")
        } finally {
            setLoading(false)
        }
    }

    return (
        <Suspense fallback={<div className="p-4 text-center">Loading practitioners...</div>}>
            <div className="pls-page-container">
                <div className="pls-page-header">
                    <div className="pls-page-title-group">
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
                            <Button variant="outline-primary" size="sm" className="d-flex align-items-center gap-2">
                                <Plus size={16} />
                                Add Practitioner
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
                                placeholder="Filter by code, name, phone, email..."
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="table-responsive p-3">
                        <table className={`${styles.table}`}>
                            <thead className="table-light">
                                <tr>
                                    <th>Code</th>
                                    <th>Name</th>
                                    <th>Title</th>
                                    <th>Occupation</th>
                                    <th>Organization</th>
                                    <th>Phone</th>
                                    <th>Email</th>
                                    <th>Commission (%)</th>
                                    <th>Status</th>
                                    <th>Created At</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {Array.isArray(practitioners) && practitioners.length > 0 && practitioners.map((practitioner) => (
                                    <tr key={practitioner.id}>
                                        <td className="fw-medium">{practitioner.code}</td>
                                        <td className="fw-semibold">
                                            {practitioner.firstName} {practitioner.lastName}
                                        </td>
                                        <td>{practitioner.title || '—'}</td>
                                        <td className="text-capitalize">
                                            {practitioner.occupation.split("_").join(" ")}
                                        </td>
                                        <td>{practitioner.organizationName || '—'}</td>
                                        <td>{practitioner.phone || '—'}</td>
                                        <td>{practitioner.email || '—'}</td>
                                        <td>{practitioner.commission_rate ? `${practitioner.commission_rate}%` : 'N/A'}</td>
                                        <td>
                                            <span className={`pls-badge ${practitioner.status.toLowerCase() === 'active' ? 'badge-active' : 'badge-inactive'}`}>
                                                {practitioner.status}
                                            </span>
                                        </td>
                                        <td>
                                            {new Date(practitioner.createdAt).toLocaleDateString()}
                                        </td>
                                        <td>
                                            <div className="d-flex gap-2">
                                                <Link href={`/practitioners/${practitioner.id}`} className="text-decoration-none">
                                                    <Button variant="outline-primary" size="sm">
                                                        Edit
                                                    </Button>
                                                </Link>
                                                <Button
                                                    variant="outline-danger"
                                                    size="sm"
                                                    onClick={() => handleDelete(practitioner.id)}
                                                    disabled={loading}
                                                >
                                                    Delete
                                                </Button>
                                            </div>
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
        </Suspense>
    )
}
"use client"
import { useState, useEffect, useCallback } from "react"
import debounce from "lodash/debounce"
import { customDelete, customFetch } from "@/lib/api"
import { MoreVertical, Calendar, CreditCard, History, FileText, Edit, Search, Trash2, Users, UserPlus } from 'lucide-react'
import { Button, Form, Dropdown, Modal, Card } from 'react-bootstrap'
import { useRouter } from "next/router"
import { ColumnDef, PaginationState } from "@tanstack/react-table"
import { toast } from "sonner"
import { DataTable } from "@/components/appointments/data-table"


interface Patient {
  id: number
  patientId: string
  firstname: string
  lastname: string
  middlename: string
  dateOfBirth: string
  age: number
  ageType: string
  gender: string
  mobile: string
  whatAppcontact: string
  email: string
  occupation: string
  patientOrganization: string
  maritalstatus: string
  refered: string
}


export default function PatientsPage() {
  const router = useRouter()
  const [{ pageIndex, pageSize }, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [data, setData] = useState<Patient[]>([])
  const [totalPatients, setTotalPatients] = useState(0)
  const [registeredToday, setRegisteredToday] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")

  const debouncedFetch = useCallback(
    debounce((query: string) => {
      if (query === "" || query.length >= 3) {
        fetchPatients()
      }
    }, 500),
    [pageIndex, pageSize]
  )

  useEffect(() => {
    debouncedFetch(searchQuery)
    return () => {
      debouncedFetch.cancel()
    }
  }, [searchQuery, debouncedFetch])

  async function fetchPatients() {
    try {
      setIsLoading(true)
      const response = await customFetch<{
        data: Patient[]
        total: number
        registeredToday?: number
        page: number
        limit: number
      }>({
        path: '/clients',
        params: {
          page: pageIndex + 1,
          size: pageSize,
          filter: searchQuery
        }
      })

      setData(response.data ?? [])
      setTotalPatients(response.total ?? 0)
      setRegisteredToday(response.registeredToday ?? 0)
      setTotalPages(Math.ceil((response.total ?? 0) / pageSize))
    } catch {
      setData([])
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async (patient: Patient) => {
    try {
      const response = await customDelete({
        path: `/clients/${patient.id}`,
      });

      if (response) {
        toast.success('Patient deleted successfully');
        fetchPatients();
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.description ||
        error.response?.data?.error ||
        'Failed to delete patient';
      toast.error(errorMessage);
      console.error('Delete error:', {
        code: error.response?.data?.code,
        error: error.response?.data?.error,
        description: error.response?.data?.description
      });
    }
  };

  // Update the columns definition to use the component's handleDelete
  const columns: ColumnDef<Patient>[] = [
    {
      accessorKey: "patientId",
      header: "Patient ID",
    },
    {
      accessorKey: "firstname",
      header: "First Name",
    },
    {
      accessorKey: "lastname",
      header: "Last Name",
    },
    {
      accessorKey: "gender",
      header: "Gender",
      cell: ({ row }) => {
        const val = String(row.getValue("gender") || '').toLowerCase()
        return (
          <span className={`pls-badge ${val === 'male' ? 'badge-muted' : val === 'female' ? 'badge-partial' : 'badge-muted'}`}>
            {val || '—'}
          </span>
        )
      },
    },
    {
      accessorKey: "mobile",
      header: "Contact",
    },
    {
      accessorKey: "email",
      header: "Email",
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const patient = row.original
        const [showDeleteModal, setShowDeleteModal] = useState(false)

        return (
          <>
            <Dropdown>
              <Dropdown.Toggle variant="light" size="sm" className="btn-sm">
                <MoreVertical size={16} />
              </Dropdown.Toggle>
              <Dropdown.Menu>
                <Dropdown.Item
                  onClick={() => router.push(`/patients/${patient.patientId}/appointments`)}
                >
                  <Calendar size={16} className="me-2" />
                  Book Appointment
                </Dropdown.Item>
                <Dropdown.Item
                  onClick={() => router.push(`/patients/${patient.patientId}/billing/new-transaction`)}
                >
                  <CreditCard size={16} className="me-2" />
                  New Transaction
                </Dropdown.Item>
                <Dropdown.Item
                  onClick={() => router.push(`/patients/${patient.patientId}/transactions`)}
                >
                  <History size={16} className="me-2" />
                  Transaction History
                </Dropdown.Item>
                <Dropdown.Item
                  onClick={() => router.push(`/patients/${patient.patientId}/records`)}
                >
                  <FileText size={16} className="me-2" />
                  Medical Records
                </Dropdown.Item>
                <Dropdown.Item
                  onClick={() => router.push(`/patients/${patient.patientId}/edit`)}
                >
                  <Edit size={16} className="me-2" />
                  Edit Profile
                </Dropdown.Item>
                <Dropdown.Divider />
                <Dropdown.Item
                  className="text-danger"
                  onClick={() => setShowDeleteModal(true)}
                >
                  <Trash2 size={16} className="me-2" />
                  Delete Patient
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>

            <Modal show={showDeleteModal} onHide={() => setShowDeleteModal(false)} centered>
              <Modal.Header closeButton>
                <Modal.Title>Confirm Deletion</Modal.Title>
              </Modal.Header>
              <Modal.Body>
                <p>Are you absolutely sure you want to delete this patient?</p>
                <p className="text-muted">
                  This action cannot be undone. This will permanently delete {patient.firstname} {patient.lastname}'s records and all associated data.
                </p>
              </Modal.Body>
              <Modal.Footer>
                <Button variant="outline-secondary" size="sm" onClick={() => setShowDeleteModal(false)}>
                  Cancel
                </Button>
                <Button
                  variant="outline-danger"
                  size="sm"
                  onClick={() => {
                    handleDelete(patient)
                    setShowDeleteModal(false)
                  }}
                >
                  Delete Patient
                </Button>
              </Modal.Footer>
            </Modal>
          </>
        )
      },
    },
  ]


  return (
    <div className="pls-page-container patientsDirectoryPage">
      <div className="pls-page-header">
        <div className="pls-page-title-group">
          <span
            className="text-uppercase fw-semibold"
            style={{ fontSize: 11, letterSpacing: '0.08em', color: 'var(--muted-foreground)' }}
          >
            Core / Directory
          </span>
          <h1 className="pls-page-title">
            <Users className="pls-page-title-icon" size={24} />
            Patient Directory
          </h1>
          <p className="pls-page-subtitle">
            Search, view, and manage registered client medical records and billing histories.
          </p>
        </div>
        <div className="pls-page-actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => router.push('/client-registration')}
            className="d-flex align-items-center gap-2 px-3"
          >
            <UserPlus size={16} />
            Add New Patient
          </Button>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-6 col-md-4">
          <div className="pps-stat-card">
            <div className="pps-stat-label">Total Registered Patients</div>
            <div className="pps-stat-value" style={{ fontSize: 26 }}>
              {totalPatients.toLocaleString()}
            </div>
            <div className="pps-stat-sub">All clients in system</div>
          </div>
        </div>
        <div className="col-6 col-md-4">
          <div className="pps-stat-card">
            <div className="pps-stat-label">Registered Today</div>
            <div className="pps-stat-value" style={{ fontSize: 26, color: '#15803d' }}>
              {registeredToday.toLocaleString()}
            </div>
            <div className="pps-stat-sub">New intake today</div>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="pps-stat-card">
            <div className="pps-stat-label">Showing on Page</div>
            <div className="pps-stat-value" style={{ fontSize: 26, color: 'var(--theme-accent)' }}>
              {data.length}
            </div>
            <div className="pps-stat-sub">Page {pageIndex + 1} of {Math.max(1, totalPages)}</div>
          </div>
        </div>
      </div>

      <div className="pls-card">
        <div className="pls-toolbar">
          <div className="pls-search-box" style={{ maxWidth: 360 }}>
            <Search size={16} className="text-muted flex-shrink-0" />
            <input
              type="search"
              placeholder="Search by name, ID, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <span className="small text-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {isLoading ? 'Loading...' : `${data.length} patients on this page`}
          </span>
        </div>

        <DataTable
          columns={columns}
          data={data}
          pageCount={totalPages}
          pagination={{ pageIndex, pageSize }}
          onPaginationChange={setPagination}
        />
      </div>
    </div>
  )
}
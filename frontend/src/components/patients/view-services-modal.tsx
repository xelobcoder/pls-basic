"use client"
import { Button, Modal, Badge, Spinner } from "react-bootstrap"
import { Eye } from "lucide-react"
import { customFetch } from "@/lib/api"
import { toast } from "sonner"
import { useState } from "react"
import { currencyFormatter } from "@/lib/utility"

interface ServiceItem {
  id: number
  patientId: string
  billingId: string
  testId: string
  price: number
  refererId: number
  refererType: string
  refunded: boolean
  refundAmount: number
  createdAt: string
  updatedAt: string
}

export function ViewServicesModal({ billingId }: { billingId: string }) {
  const [services, setServices] = useState<ServiceItem[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  const fetchServices = async () => {
    try {
      setLoading(true)
      const response = await customFetch<{
        data: ServiceItem[]
        total: number
        page: number
        limit: number
      }>({
        path: `/services/billing/${billingId}`
      })
      setServices(Array.isArray(response?.data) ? response.data : [])
    } catch {
      toast.error('Failed to load services')
      console.error('Error loading services:')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center">
        <Spinner animation="border" variant="primary" />
      </div>
    )
  }

  return (
    <>
      <Button
        variant="outline-secondary"
        size="sm"
        onClick={() => {
          setOpen(true)
          fetchServices()
        }}
      >
        <Eye className="me-1" size={16} />
        View Services
      </Button>

      <Modal show={open} onHide={() => setOpen(false)} size="xl" dialogClassName="modal-90w">
        <Modal.Header closeButton>
          <Modal.Title>Services for Billing ID: {billingId}</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ maxHeight: '80vh', overflowY: 'auto' }}>
          <div className="table-responsive">
            <table className="table table-striped table-hover">
              <thead className="table-light">
                <tr>
                  <th>Test ID</th>
                  <th>Price</th>
                  <th>Patient ID</th>
                  <th>Referer</th>
                  <th>Status</th>
                  <th>Refund Amt</th>
                  <th>Created</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {services?.length > 0 ? (
                  services.map((service) => (
                    <tr key={service.id}>
                      <td>{service.testId || "-"}</td>
                      <td>{currencyFormatter(service.price)}</td>
                      <td>{service.patientId}</td>
                      <td>{service.refererType} #{service.refererId}</td>
                      <td>
                        <Badge bg={service.refunded ? 'danger' : 'success'}>
                          {service.refunded ? "Refunded" : "Active"}
                        </Badge>
                      </td>
                      <td>{currencyFormatter(service.refundAmount)}</td>
                      <td>{new Date(service.createdAt).toLocaleString()}</td>
                      <td>{new Date(service.updatedAt).toLocaleString()}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center py-4">
                      No services found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Modal.Body>
      </Modal>
    </>
  )
}
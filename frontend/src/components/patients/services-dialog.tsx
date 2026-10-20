"use client"
import { Modal } from "react-bootstrap"
import { currencyFormatter, formatDate } from "@/lib/utility"

interface ServicesDialogProps {
  services: {
    patientId: string
    billingId: string
    testId: string
    price: number
    refererType: string
    refunded: boolean
    refundAmount: number
    createdAt: string
  }[] | null
  onOpenChange: (open: boolean) => void
}

export function ServicesDialog({ services, onOpenChange }: ServicesDialogProps) {
  return (
    <Modal show={!!services} onHide={() => onOpenChange(false)} size="xl" animation={false} dialogClassName="pls-top-dialog">
      <Modal.Header closeButton>
        <Modal.Title>Transaction Services Details</Modal.Title>
      </Modal.Header>
      <Modal.Body style={{ maxHeight: '70vh', overflowY: 'auto' }} data-pls-tables>
        <div className="table-responsive">
          <table className="table table-striped table-hover">
            <thead className="table-light">
              <tr>
                <th className="text-uppercase small fw-medium">Test ID</th>
                <th className="text-uppercase small fw-medium">Price</th>
                <th className="text-uppercase small fw-medium">Status</th>
                <th className="text-uppercase small fw-medium">Referer</th>
                <th className="text-uppercase small fw-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {services?.map((service) => (
                <tr key={service.patientId + service.billingId + service.testId}>
                  <td>{service.testId || 'N/A'}</td>
                  <td>{currencyFormatter(service.price)}</td>
                  <td>
                    <span>
                      {service.refunded ? 'Refunded' : 'Active'}
                    </span>
                  </td>
                  <td>{service.refererType}</td>
                  <td>{formatDate(service.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal.Body>
    </Modal>
  )
}
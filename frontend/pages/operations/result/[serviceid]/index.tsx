'use client'

import React from 'react'
import { useRouter } from 'next/router'
import { Button } from 'react-bootstrap'
import { ArrowLeft } from 'lucide-react'
import { requestReturnUrl } from '@/lib/laboratory-workflow'
import { ServiceResultEntryPanel, type ServiceDetailResponse } from '@/components/results/service-result-entry-panel'

export default function Page() {
  const router = useRouter()
  const rawServiceId = Array.isArray(router.query.serviceid)
    ? router.query.serviceid[0]
    : router.query.serviceid
  const [detail, setDetail] = React.useState<ServiceDetailResponse | null>(null)

  const returnToRequests = requestReturnUrl(
    router.query.returnTo || (detail?.service?.billingId ? `/operations/visit?billingId=${encodeURIComponent(detail.service.billingId)}` : '/operations')
  )

  return (
    <div className="pls-page-container">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
        <Button variant="outline-secondary" size="sm" onClick={() => router.push(returnToRequests)}>
          <ArrowLeft size={16} className="me-1" />
          Back to Visit / Requests
        </Button>
      </div>

      {detail ? (
        <section className="pls-card p-3 mb-2" aria-label="Patient and request details">
          <div className="row g-2 small">
            <div className="col-sm-6">
              <strong>
                {[detail.patient?.firstname, detail.patient?.middlename, detail.patient?.lastname]
                  .filter(Boolean)
                  .join(' ')}
              </strong>
              <div>Patient Ref: {detail.patient?.patientId || detail.service?.patientId}</div>
              <div>
                Age/Sex: {detail.patient?.age} {detail.patient?.ageType} ({detail.patient?.gender})
              </div>
            </div>
            <div className="col-sm-6">
              <div>
                Lab Ref: {detail.service?.billingId} / {rawServiceId}
              </div>
              {detail.service?.createdAt ? (
                <div>Requested: {new Date(detail.service.createdAt).toLocaleString()}</div>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {rawServiceId ? (
        <ServiceResultEntryPanel serviceId={rawServiceId} onLoaded={setDetail} />
      ) : null}
    </div>
  )
}

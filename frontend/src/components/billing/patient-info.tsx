import { useState, useEffect } from "react"
import { customFetch } from "@/lib/api"
import { toast } from "sonner"
import { Phone, Mail, Info } from "lucide-react"
import { OverlayTrigger, Tooltip, Badge } from "react-bootstrap"
import type { Patient } from "./types"

interface PatientInfoProps {
  patientId: string
  singleRow?: boolean
}

export function PatientInfo({ patientId, singleRow = false }: PatientInfoProps) {
  const [loading, setLoading] = useState(false)
  const [patient, setPatient] = useState<Patient | null>(null)

  useEffect(() => {
    async function fetchPatient() {
      try {
        if (!patientId) return
        setLoading(true)
        const data = await customFetch<Patient>({
          path: `/clients/${patientId}`,
        })
        setPatient(data)
      } catch {
        toast.error("Failed to load patient information")
      } finally {
        setLoading(false)
      }
    }

    fetchPatient()
  }, [patientId])

  if (loading) {
    return (
      <div className="d-flex align-items-center gap-3 p-3">
        <div className="bg-secondary rounded-circle d-flex align-items-center justify-content-center" style={{ width: '48px', height: '48px' }}>
          <span className="text-muted">...</span>
        </div>
        <div className="d-flex flex-column gap-2">
          <div className="bg-secondary rounded" style={{ height: '16px', width: '128px' }}></div>
          <div className="bg-secondary rounded" style={{ height: '12px', width: '96px' }}></div>
        </div>
      </div>
    )
  }

  if (!patient) {
    return <div className="text-muted p-3">No patient found</div>
  }

  // Get initials for avatar
  const initials = `${patient.firstname.charAt(0)}${patient.lastname.charAt(0)}`

  return (
    <div className={`d-flex align-items-center gap-2 p-2 small ${singleRow ? 'flex-nowrap overflow-auto' : ''}`}>
      <div className="bg-primary bg-opacity-10 rounded-circle d-flex align-items-center justify-content-center" style={{ width: '32px', height: '32px' }}>
        <span className="text-primary fw-bold" style={{ fontSize: '1rem' }}>{initials}</span>
      </div>
      <div className="flex-fill" style={{ minWidth: singleRow ? 'max-content' : 0 }}>
        <div className={`d-flex align-items-center gap-2 mb-0 ${singleRow ? 'flex-nowrap' : 'flex-wrap'}`}>
          <span className={`fw-semibold ${singleRow ? '' : 'text-truncate'}`}>{patient.firstname} {patient.lastname}</span>
          <Badge bg="secondary" className="text-xs">{patient.patientId}</Badge>
          <span className="text-muted">|</span>
          <span className="text-muted">{patient.gender}, {patient.age} {patient.ageType}</span>
          <span className="text-muted">|</span>
          <OverlayTrigger placement="top" overlay={<Tooltip>Phone</Tooltip>}>
            <span className="d-flex align-items-center gap-1 text-muted">
              <Phone size={12} />
              <span className={singleRow ? '' : 'text-truncate'}>{patient.mobile}</span>
            </span>
          </OverlayTrigger>
          {patient.email && <>
            <span className="text-muted">|</span>
            <OverlayTrigger placement="top" overlay={<Tooltip>Email</Tooltip>}>
              <span className="d-flex align-items-center gap-1 text-muted">
                <Mail size={12} />
                <span className={singleRow ? '' : 'text-truncate'}>{patient.email}</span>
              </span>
            </OverlayTrigger>
          </>}
          <span className="text-muted">|</span>
          <OverlayTrigger
            placement="top"
            overlay={
              <Tooltip>
                <div>
                  {patient.occupation && <div>Occupation: {patient.occupation}</div>}
                  {patient.maritalstatus && <div>Status: {patient.maritalstatus}</div>}
                  {patient.patientOrganization && <div>Organization: {patient.patientOrganization}</div>}
                </div>
              </Tooltip>
            }
          >
            <span><Info size={12} className="text-muted" /></span>
          </OverlayTrigger>
        </div>
      </div>
    </div>
  )
}
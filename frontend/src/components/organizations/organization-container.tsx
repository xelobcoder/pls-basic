"use client"
import { useEffect, useState } from "react"
import { customFetch } from "@/lib/api"
import { Organization } from "@/lib/organzationalTypes"
import { OrganizationForm } from "./form"
import { toast } from "sonner"

interface OrganizationContainerProps {
  id: string
}

export function OrganizationContainer({ id }: OrganizationContainerProps) {
  const [organization, setOrganization] = useState<Organization | undefined>()
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (id) {
      fetchOrganization()
    }
  }, [id])

  async function fetchOrganization() {
    try {
      setLoading(true)
      const data = await customFetch<Organization>({
        path: `/organizations/${id}`,
      })
      setOrganization(data)
    } catch {
      toast.error("Failed to load organization")
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <div>Loading...</div>
  }

  return (
    <div className="pls-page-container">
      <div className="pls-form-surface">
        <div className="mb-4 pb-3 border-bottom">
          <h1 className="h5 fw-bold mb-1" style={{ color: '#111827' }}>
            {id ? "Edit Organization" : "Create Organization"}
          </h1>
          <p className="text-muted small mb-0">
            Configure partner hospital, clinic, insurer, or corporate client details.
          </p>
        </div>
        <OrganizationForm organization={organization} />
      </div>
    </div>
  )
}
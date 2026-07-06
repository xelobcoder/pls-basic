"use client"
import { useEffect, useState } from "react"
import { customFetch } from "@/lib/api"
import { Organization } from "@/lib/organzationalTypes"
import { OrganizationForm } from "./form"
import { Card } from "react-bootstrap"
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
    <Card>
      <Card.Header>
        <Card.Title>
          {id ? "Edit Organization" : "Create Organization"}
        </Card.Title>
      </Card.Header>
      <Card.Body>
        <OrganizationForm organization={organization} />
      </Card.Body>
    </Card>
  )
}
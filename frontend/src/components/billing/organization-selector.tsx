import { Check } from "lucide-react"
import { Form, ListGroup } from "react-bootstrap"
import { useState, useMemo } from "react"
import { Organization } from "./types"

interface OrganizationSelectorProps {
  organizations: Organization[]
  selectedId?: number
  onSelect: (id: number) => void
  searchTerm: string
  onSearchChange: (value: string) => void
}

export function OrganizationSelector({
  organizations,
  selectedId,
  onSelect,
  searchTerm,
  onSearchChange,
}: OrganizationSelectorProps) {
  const filteredOrganizations = useMemo(() => {
    return organizations.filter(org =>
      org.name.toLowerCase().includes(searchTerm.toLowerCase())
    )
  }, [organizations, searchTerm])

  return (
    <div className="border rounded p-4">
      <Form.Label className="fw-semibold mb-3">Organization</Form.Label>
      <Form.Control
        type="text"
        placeholder="Search organizations..."
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        className="mb-3"
      />
      <ListGroup
        style={{ maxHeight: "200px", overflowY: "auto" }}
        className="border"
      >
        {filteredOrganizations.length === 0 ? (
          <ListGroup.Item disabled>No organization found.</ListGroup.Item>
        ) : (
          filteredOrganizations.map(org => (
            <ListGroup.Item
              key={org.id}
              action
              onClick={() => {
                onSelect(org.id)
                onSearchChange("")
              }}
              active={selectedId === org.id}
              className="d-flex align-items-center cursor-pointer"
            >
              {selectedId === org.id && (
                <Check className="me-2" size={16} />
              )}
              {org.name}
            </ListGroup.Item>
          ))
        )}
      </ListGroup>
    </div>
  )
}
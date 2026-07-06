import { Check } from "lucide-react"
import { Form, ListGroup } from "react-bootstrap"
import { Practitioner } from "./types"

interface PractitionerSelectorProps {
  practitioners: Practitioner[]
  selectedId?: number
  onSelect: (id: number) => void
  searchTerm: string
  onSearchChange: (value: string) => void
}

export function PractitionerSelector({
  practitioners,
  selectedId,
  onSelect,
  searchTerm,
  onSearchChange,
}: PractitionerSelectorProps) {
  const filteredPractitioners = practitioners.filter(pract =>
    `${pract.firstName} ${pract.lastName}`.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="border rounded p-4">
      <Form.Label className="fw-semibold mb-3 d-block">Practitioner</Form.Label>
      <Form.Control
        type="text"
        placeholder="Search practitioners..."
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        className="mb-3"
      />
      <ListGroup style={{ maxHeight: "200px", overflowY: "auto" }}>
        {filteredPractitioners.length === 0 ? (
          <ListGroup.Item disabled>No practitioner found.</ListGroup.Item>
        ) : (
          filteredPractitioners.map(pract => (
            <ListGroup.Item
              key={pract.id}
              action
              onClick={() => {
                onSelect(pract.id)
                onSearchChange("")
              }}
              active={selectedId === pract.id}
              className="d-flex align-items-center"
            >
              {selectedId === pract.id && (
                <Check className="me-2" size={16} />
              )}
              {pract.firstName} {pract.lastName}
            </ListGroup.Item>
          ))
        )}
      </ListGroup>
    </div>
  )
}
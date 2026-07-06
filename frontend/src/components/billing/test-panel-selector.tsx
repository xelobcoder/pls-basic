import { Form, ListGroup } from "react-bootstrap"

interface TestPanel {
  primKey: number
  testId: string
  name: string
  category: number
  actualPrice: number
  sellingPrice: number
}

interface TestPanelSelectorProps {
  testPanels: TestPanel[]
  onSelect: (test: TestPanel) => void
  searchTerm: string
  onSearchChange: (value: string) => void
}

export function TestPanelSelector({
  testPanels,
  onSelect,
  searchTerm,
  onSearchChange,
}: TestPanelSelectorProps) {
  const filteredTestPanels = testPanels.filter(test =>
    test.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="border rounded p-4">
      <Form.Label className="fw-semibold mb-3 d-block">Test Panels</Form.Label>
      <Form.Control
        type="text"
        placeholder="Search test panels..."
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        className="mb-3"
      />
      <ListGroup style={{ maxHeight: "200px", overflowY: "auto" }}>
        {filteredTestPanels.length === 0 ? (
          <ListGroup.Item disabled>No test panel found.</ListGroup.Item>
        ) : (
          filteredTestPanels.map(test => (
            <ListGroup.Item
              key={test.primKey}
              action
              onClick={() => {
                onSelect(test)
                onSearchChange("")
              }}
              className="d-flex justify-content-between align-items-center"
            >
              <span>{test.name}</span>
              <span className="text-muted">₵{test.sellingPrice}</span>
            </ListGroup.Item>
          ))
        )}
      </ListGroup>
    </div>
  )
}
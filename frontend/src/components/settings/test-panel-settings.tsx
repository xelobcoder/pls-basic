import { useState, useEffect } from "react"
import { Button, Dropdown, Form, InputGroup } from "react-bootstrap"
import { customFetch, customDelete } from "@/lib/api"
import { PrimeTable } from "@/components/prime-table/PrimeTable"
import { ColumnDef } from "@tanstack/react-table"
import { Plus, MoreVertical, Search, X } from "lucide-react"
import { toast } from "sonner"
import { TestPanel, Category } from "./types"
import { currencyFormatter } from "@/lib/utility"
import { useRouter } from "next/navigation"

export default function TestPanelSettings() {
  const router = useRouter()
  const [testPanels, setTestPanels] = useState<TestPanel[]>([])
  const [filteredPanels, setFilteredPanels] = useState<TestPanel[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")

  const renderVerticalHeader = (label: string) => (
    <div
      style={{
        writingMode: 'vertical-rl',
        transform: 'rotate(180deg)',
        whiteSpace: 'nowrap',
        height: 92,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-start',
        margin: '0 auto',
        fontSize: '0.78rem',
        lineHeight: 1.1,
      }}
      title={label}
    >
      {label}
    </div>
  )

  const columns: ColumnDef<TestPanel>[] = [
    {
      accessorKey: "testId",
      header: "Test ID",
      size: 82,
      minSize: 74,
      maxSize: 96,
    },
    {
      accessorKey: "name",
      header: "Name / Category",
      minSize: 200,
      cell: ({ row }) => {
        const category = categories.find(c => c.id === row.original.category)
        return (
          <div>
            <div className="d-flex align-items-center gap-2">
              <span className="fw-medium">{row.original.name}</span>
              {row.original.isService ? <span className="pls-badge badge-muted">Service</span> : null}
            </div>
            <div className="text-muted small">{category?.category || row.original.category}</div>
          </div>
        )
      }
    },

    {
      accessorKey: "price",
      header: () => renderVerticalHeader("Price"),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.price)}</span>
    },
    {
      accessorKey: "corporatePrice",
      header: () => renderVerticalHeader("Corporate"),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.corporatePrice)}</span>
    },
    {
      accessorKey: "nhisPrice",
      header: () => renderVerticalHeader("NHIS"),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.nhisPrice)}</span>
    },
    {
      accessorKey: "phisPrice",
      header: () => renderVerticalHeader("PHIS"),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.phisPrice)}</span>
    },
    {
      accessorKey: "staffPrice",
      header: () => renderVerticalHeader("Staff"),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.staffPrice)}</span>
    },
    {
      accessorKey: "insurancePrice",
      header: () => renderVerticalHeader("Insurance"),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.insurancePrice)}</span>
    },
    {
      accessorKey: "partnerPrice",
      header: () => renderVerticalHeader("Partner"),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.partnerPrice)}</span>
    },
    {
      id: "actions",
      header: "Actions",
      size: 68,
      minSize: 60,
      maxSize: 76,
      cell: ({ row }) => {
        const panel = row.original
        return (
          <div className="d-flex align-items-center">
            <Dropdown align="end">
              <Dropdown.Toggle variant="outline-secondary" size="sm" id={`panel-actions-${panel.testId}`}>
                <MoreVertical size={16} />
              </Dropdown.Toggle>
              <Dropdown.Menu>
                <Dropdown.Item onClick={() => router.push(`/settings/testcreationrule/${panel.testId}`)}>
                  Parameters
                </Dropdown.Item>
                <Dropdown.Item onClick={() => router.push(`/settings/test-panels/${encodeURIComponent(panel.testId)}`)}>
                  Edit
                </Dropdown.Item>
                <Dropdown.Divider />
                <Dropdown.Item className="text-danger" onClick={() => handleDelete(panel)}>
                  Delete
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
          </div>
        )
      },
    },
  ]

  async function fetchData() {
    try {
      setIsLoading(true)
      const [panelsResponse, categoriesResponse] = await Promise.all([
        customFetch<TestPanel[]>({
          path: '/panels',
          headers: {
            'Content-Type': 'application/json'
          }
        }),
        customFetch<Category[]>({
          path: '/categories',
          headers: {
            'Content-Type': 'application/json'
          }
        })
      ])
      setTestPanels(panelsResponse)
      setFilteredPanels(panelsResponse)
      setCategories(categoriesResponse)
    } catch {
      toast.error("Failed to fetch data")
    } finally {
      setIsLoading(false)
    }
  }

  async function handleDelete(panel: TestPanel) {
    try {
      setIsLoading(true)
      await customDelete({ path: `/panels/test/${panel.testId}` })
      const updated = testPanels.filter(p => p.testId !== panel.testId)
      setTestPanels(updated)
      setFilteredPanels(updated)
      toast.success("Test panel deleted successfully")
    } catch {
      toast.error("Failed to delete test panel")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void fetchData()
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    const filtered = testPanels.filter(panel => {
      const searchTerm = debouncedSearch.toLowerCase()
      return (
        panel.testId.toLowerCase().includes(searchTerm) ||
        panel.name.toLowerCase().includes(searchTerm) ||
        categories.find(c => c.id === panel.category)?.category.toLowerCase().includes(searchTerm)
      )
    })
    setFilteredPanels(filtered)
  }, [debouncedSearch, testPanels, categories])

  return (
    <section className="testPanelSettingsContent">
      <div className="d-flex justify-content-between align-items-center gap-3 pb-3 mb-3 border-bottom">
        <div>
          <h2 className="h5 mb-1">Test Panel Settings</h2>
          <div className="text-muted small">Manage laboratory test panels and configurations</div>
        </div>
        <Button variant="primary" size="sm" onClick={() => router.push('/settings/test-panels/new')} className="d-inline-flex align-items-center gap-2 px-3">
          <Plus size={16} />
          Add Test Panel
        </Button>
      </div>
      <div className="mb-3">
        <InputGroup>
          <InputGroup.Text>
            <Search size={18} />
          </InputGroup.Text>
          <Form.Control
            placeholder="Search by Test ID, Name, or Category..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          {searchInput && (
            <Button
              variant="outline-secondary"
              onClick={() => setSearchInput("")}
            >
              <X size={18} />
            </Button>
          )}
        </InputGroup>
        {filteredPanels.length > 0 && (
          <div className="text-muted small mt-2">
            Showing {filteredPanels.length} of {testPanels.length} test panels
          </div>
        )}
      </div>

      <PrimeTable
        columns={columns}
        data={filteredPanels}
        wrapperClassName="testPanelTableWrapper"
        pageCount={1}
        pagination={{ pageIndex: 0, pageSize: filteredPanels.length }}
        onPaginationChange={() => { }}
        isLoading={isLoading}
      />
    </section>
  )
}
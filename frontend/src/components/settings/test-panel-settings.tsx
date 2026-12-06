import { useState, useEffect } from "react"
import { Card, Button, Dropdown, Form, InputGroup } from "react-bootstrap"
import { customFetch, customPost, customPut, customDelete } from "@/lib/api"
import { PrimeTable } from "@/components/prime-table/PrimeTable"
import { ColumnDef } from "@tanstack/react-table"
import { Plus, MoreVertical, Search, X } from "lucide-react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { toast } from "sonner"
import { TestPanelDialog } from "./test-panel-dialog"
import { TestPanel, TestPanelRequest, Category, testPanelSchema } from "./types"
import { currencyFormatter } from "@/lib/utility"
import { useRouter } from "next/navigation"

export default function TestPanelSettings() {
  const router = useRouter()
  const [testPanels, setTestPanels] = useState<TestPanel[]>([])
  const [filteredPanels, setFilteredPanels] = useState<TestPanel[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedPanel, setSelectedPanel] = useState<TestPanel | null>(null)
  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")

  const form = useForm<z.infer<typeof testPanelSchema>>({
    resolver: zodResolver(testPanelSchema),
    defaultValues: {
      testId: "",
      name: "",
      category: 0,
      hasDrugs: false,
      price: 0,
      corporatePrice: 0,
      nhisPrice: 0,
      phisPrice: 0,
      staffPrice: 0,
      insurancePrice: 0,
      partnerPrice: 0,
      reportTitle: "",
      method: "",
      instrumentation: "",
      useLiterature: false,
      literature: "",
    },
  })

  const columns: ColumnDef<TestPanel>[] = [
    { accessorKey: "testId", header: "Test ID" },
    {
      accessorKey: "name",
      header: "Name / Category",
      cell: ({ row }) => {
        const category = categories.find(c => c.id === row.original.category)
        return (
          <div>
            <div className="fw-medium">{row.original.name}</div>
            <div className="text-muted small">{category?.category || row.original.category}</div>
          </div>
        )
      }
    },
  
    {
      accessorKey: "price",
      header: "Price",
      cell: ({ row }) => `${currencyFormatter(row.original.price)}`
    },
    {
      accessorKey: "corporatePrice",
      header: "Corporate Price",
      cell: ({ row }) => `${currencyFormatter(row.original.corporatePrice)}`
    },
    {
      accessorKey: "nhisPrice",
      header: "NHIS Price",
      cell: ({ row }) => `${currencyFormatter(row.original.nhisPrice)}`
    },
    {
      accessorKey: "phisPrice",
      header: "PHIS Price",
      cell: ({ row }) => `${currencyFormatter(row.original.phisPrice)}`
    },
    {
      accessorKey: "staffPrice",
      header: "Staff Price",
      cell: ({ row }) => `${currencyFormatter(row.original.staffPrice)}`
    },
    {
      accessorKey: "insurancePrice",
      header: "Insurance Price",
      cell: ({ row }) => `${currencyFormatter(row.original.insurancePrice)}`
    },
    {
      accessorKey: "partnerPrice",
      header: "Partner Price",
      cell: ({ row }) => `${currencyFormatter(row.original.partnerPrice)}`
    },
    {
      id: "actions",
      header: "Actions",
      size: 120,
      minSize: 100,
      maxSize: 150,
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
                <Dropdown.Item onClick={() => handleEdit(panel)}>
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

  async function handleSubmit(values: z.infer<typeof testPanelSchema>) {
    try {
      setIsLoading(true)
      let response: TestPanel

      const payload: TestPanelRequest = {
        testId: selectedPanel?.testId || "",
        name: values.name,
        category: values.category,
        hasDrugs: values.hasDrugs,
        price: values.price,
        corporatePrice: values.corporatePrice,
        nhisPrice: values.nhisPrice,
        phisPrice: values.phisPrice,
        staffPrice: values.staffPrice,
        insurancePrice: values.insurancePrice,
        partnerPrice: values.partnerPrice,
        reportTitle: values.reportTitle || "",
        method: values.method || "",
        instrumentation: values.instrumentation || "",
        useLiterature: values.useLiterature ?? false,
        literature: values.literature || "",
      }

      if (selectedPanel) {
        response = await customPut<TestPanel>({
          path: `/panels/test/${selectedPanel.testId}`,
          body: payload,
          headers: {
            'Content-Type': 'application/json'
          }
        })
        setTestPanels(prev => prev.map(panel =>
          panel.testId === selectedPanel.testId ? response : panel
        ))
        toast.success("Test panel updated successfully")
      } else {
        response = await customPost<TestPanel>({
          path: '/panels',
          body: payload,
          headers: {
            'Content-Type': 'application/json'
          }
        })
        setTestPanels(prev => [...prev, response])
        toast.success("Test panel created successfully")
      }

      setIsDialogOpen(false)
      setSelectedPanel(null)
    } catch {
      toast.error("Failed to save test panel")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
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

  function handleEdit(panel: TestPanel) {
    setSelectedPanel(panel)
    form.reset({
      testId: panel.testId,
      name: panel.name,
      category: panel.category,
      hasDrugs: panel.hasDrugs,
      price: panel.price,
      corporatePrice: panel.corporatePrice,
      nhisPrice: panel.nhisPrice,
      phisPrice: panel.phisPrice,
      staffPrice: panel.staffPrice,
      insurancePrice: panel.insurancePrice,
      partnerPrice: panel.partnerPrice,
      reportTitle: panel.reportTitle || "",
      method: panel.method || "",
      instrumentation: panel.instrumentation || "",
      useLiterature: panel.useLiterature ?? false,
      literature: panel.literature || "",
    })
    setIsDialogOpen(true)
  }

  return (
    <Card>
      <Card.Header>
        <div className="d-flex justify-content-between align-items-center">
          <div>
            <Card.Title>Test Panel Settings</Card.Title>
            <div className="text-muted small">Manage laboratory test panels and configurations</div>
          </div>
          <Button variant="outline-primary" size="sm" onClick={() => setIsDialogOpen(true)}>
            <Plus size={16} className="me-2" />
            Add Test Panel
          </Button>
        </div>
      </Card.Header>
      <Card.Body>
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
          pageCount={1}
          pagination={{ pageIndex: 0, pageSize: filteredPanels.length }}
          onPaginationChange={() => { }}
          isLoading={isLoading}
        />
      </Card.Body>
      <TestPanelDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        selectedPanel={selectedPanel}
        categories={categories}
        onSubmit={handleSubmit}
        isLoading={isLoading}
      />
    </Card>
  )
}
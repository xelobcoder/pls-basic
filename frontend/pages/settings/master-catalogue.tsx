'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/router'
import { Alert, Button, Dropdown, Form, InputGroup, Modal } from 'react-bootstrap'
import { ColumnDef } from '@tanstack/react-table'
import {
  Database,
  FolderCog,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { customDelete, customFetch, customPost, customPut } from '@/lib/api'
import { currencyFormatter } from '@/lib/utility'
import { PrimeTable } from '@/components/prime-table/PrimeTable'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

interface MasterCategory {
  id: number
  category: string
  description: string
}

interface MasterPanelRow {
  primKey: number
  testId: string
  name: string
  category: number
  categoryName: string
  hasDrugs: boolean
  isService: boolean
  price: number
  corporatePrice: number
  nhisPrice: number
  phisPrice: number
  staffPrice: number
  insurancePrice: number
  partnerPrice: number
  reportTitle: string
  method: string
  instrumentation: string
  useLiterature: boolean
  literature: string
  parameterCount: number
}

interface MasterCatalogueResponse {
  source: string
  masterCategoryCount: number
  masterPanelCount: number
  masterRuleCount: number
  clientPanelCount: number
  clientRuleCount: number
  categories: MasterCategory[]
  panels: MasterPanelRow[]
}

interface RunMasterCatalogueResponse {
  status: 'prefilled' | 'synced' | 'skipped'
  message: string
  beforePanels: number
  afterPanels: number
  addedPanels: number
  beforeRules: number
  afterRules: number
  addedRules: number
}

export default function MasterCataloguePage() {
  const router = useRouter()
  const { user } = useApp()
  const isAuthorized = user?.role === 'superadmin' || user?.role === 'developer'

  const [catalogue, setCatalogue] = useState<MasterCatalogueResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRunning, setIsRunning] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [lastRunResult, setLastRunResult] = useState<RunMasterCatalogueResponse | null>(null)

  // Categories Modal
  const [catModalOpen, setCatModalOpen] = useState(false)
  const [editingCatId, setEditingCatId] = useState<number | null>(null)
  const [catName, setCatName] = useState('')
  const [catDescription, setCatDescription] = useState('')
  const [savingCat, setSavingCat] = useState(false)

  const loadMasterCatalogue = useCallback(async () => {
    if (!isAuthorized) {
      setIsLoading(false)
      return
    }
    try {
      setIsLoading(true)
      const data = await customFetch<MasterCatalogueResponse>({ path: '/panels/master-catalogue' })
      setCatalogue(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load master catalogue')
    } finally {
      setIsLoading(false)
    }
  }, [isAuthorized])

  useEffect(() => {
    void loadMasterCatalogue()
  }, [loadMasterCatalogue])

  async function handleRunCatalogue(mode: 'if_empty' | 'sync_missing') {
    try {
      setIsRunning(true)
      const result = await customPost<RunMasterCatalogueResponse>({
        path: '/panels/master-catalogue/run',
        body: JSON.stringify({ mode }),
        headers: { 'Content-Type': 'application/json' },
      })
      setLastRunResult(result)
      if (result.status === 'skipped') {
        toast.info(result.message)
      } else {
        toast.success(result.message)
      }
      await loadMasterCatalogue()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to run master catalogue')
    } finally {
      setIsRunning(false)
    }
  }

  async function handleDeletePanel(panel: MasterPanelRow) {
    if (!window.confirm(`Delete master panel "${panel.name}" (${panel.testId}) and all its parameters?`)) {
      return
    }
    try {
      await customDelete({
        path: `/panels/master-catalogue/panels/${encodeURIComponent(panel.testId)}`,
      })
      toast.success('Master panel deleted')
      await loadMasterCatalogue()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete master panel')
    }
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault()
    if (!catName.trim()) {
      toast.error('Category name is required')
      return
    }
    try {
      setSavingCat(true)
      if (editingCatId !== null) {
        await customPut({
          path: `/panels/master-catalogue/categories/${editingCatId}`,
          body: { category: catName.trim(), description: catDescription.trim() },
        })
        toast.success('Master category updated')
      } else {
        await customPost({
          path: '/panels/master-catalogue/categories',
          body: { category: catName.trim(), description: catDescription.trim() },
        })
        toast.success('Master category added')
      }
      setEditingCatId(null)
      setCatName('')
      setCatDescription('')
      await loadMasterCatalogue()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save category')
    } finally {
      setSavingCat(false)
    }
  }

  async function handleDeleteCategory(cat: MasterCategory) {
    if (!window.confirm(`Delete master category "${cat.category}"?`)) return
    try {
      await customDelete({ path: `/panels/master-catalogue/categories/${cat.id}` })
      toast.success('Master category deleted')
      await loadMasterCatalogue()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete category')
    }
  }

  const filteredPanels = useMemo(() => {
    const panels = catalogue?.panels || []
    const q = searchInput.trim().toLowerCase()
    return panels.filter((p) => {
      if (categoryFilter !== 'all' && String(p.category) !== categoryFilter) {
        return false
      }
      if (!q) return true
      return (
        p.testId.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q) ||
        (p.reportTitle || '').toLowerCase().includes(q)
      )
    })
  }, [catalogue, searchInput, categoryFilter])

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

  const columns: ColumnDef<MasterPanelRow>[] = [
    { accessorKey: 'testId', header: 'Test ID', size: 82, minSize: 74, maxSize: 96 },
    {
      accessorKey: 'name',
      header: 'Name / Category',
      minSize: 200,
      cell: ({ row }) => (
        <div>
          <div className="d-flex align-items-center gap-2">
            <span className="fw-medium">{row.original.name}</span>
            <span className="pls-badge badge-muted">{row.original.parameterCount} params</span>
          </div>
          <div className="text-muted small">{row.original.categoryName || row.original.category}</div>
        </div>
      ),
    },
    {
      accessorKey: 'price',
      header: () => renderVerticalHeader('Price'),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.price)}</span>,
    },
    {
      accessorKey: 'corporatePrice',
      header: () => renderVerticalHeader('Corporate'),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.corporatePrice)}</span>,
    },
    {
      accessorKey: 'nhisPrice',
      header: () => renderVerticalHeader('NHIS'),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.nhisPrice)}</span>,
    },
    {
      accessorKey: 'phisPrice',
      header: () => renderVerticalHeader('PHIS'),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.phisPrice)}</span>,
    },
    {
      accessorKey: 'staffPrice',
      header: () => renderVerticalHeader('Staff'),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.staffPrice)}</span>,
    },
    {
      accessorKey: 'insurancePrice',
      header: () => renderVerticalHeader('Insurance'),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.insurancePrice)}</span>,
    },
    {
      accessorKey: 'partnerPrice',
      header: () => renderVerticalHeader('Partner'),
      size: 64,
      minSize: 56,
      maxSize: 76,
      cell: ({ row }) => <span className="text-nowrap">{currencyFormatter(row.original.partnerPrice)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      size: 68,
      minSize: 60,
      maxSize: 76,
      cell: ({ row }) => {
        const panel = row.original
        return (
          <Dropdown align="end">
            <Dropdown.Toggle variant="outline-secondary" size="sm" id={`master-panel-actions-${panel.testId}`}>
              <MoreVertical size={15} />
            </Dropdown.Toggle>
            <Dropdown.Menu>
              <Dropdown.Item onClick={() => router.push(`/settings/master-catalogue/${encodeURIComponent(panel.testId)}`)}>
                Parameters ({panel.parameterCount})
              </Dropdown.Item>
              <Dropdown.Item onClick={() => router.push(`/settings/master-catalogue/${encodeURIComponent(panel.testId)}/edit`)}>
                Edit
              </Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item className="text-danger" onClick={() => void handleDeletePanel(panel)}>
                Delete
              </Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        )
      },
    },
  ]

  if (!isAuthorized) {
    return (
      <SettingsPageShell
        title="Master Catalogue"
        subtitle="Enterprise (LOBNOS) primary test panel and parameter catalogue."
        icon={Database}
      >
        <div className="pls-card p-4">
          <div className="d-flex align-items-start gap-3">
            <ShieldAlert size={22} className="text-danger flex-shrink-0 mt-1" />
            <div>
              <h2 className="h6 fw-bold mb-1">Access Restricted</h2>
              <p className="text-muted small mb-0">
                Only <strong>Super Admin</strong> and <strong>Developer</strong> accounts have access to view, edit, and run the Master Catalogue.
              </p>
            </div>
          </div>
        </div>
      </SettingsPageShell>
    )
  }

  return (
    <SettingsPageShell
      title="Master Catalogue"
      subtitle="Manage Enterprise (LOBNOS) master categories, test panels, clinical notes, and parameters."
      icon={Database}
      actions={
        <div className="d-flex flex-wrap align-items-center gap-2">
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() => setCatModalOpen(true)}
            className="d-inline-flex align-items-center gap-2"
          >
            <FolderCog size={15} />
            Categories
          </Button>
          <Button
            variant="outline-primary"
            size="sm"
            onClick={() => router.push('/settings/master-catalogue/new')}
            className="d-inline-flex align-items-center gap-2"
          >
            <Plus size={15} />
            Add Master Panel
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={isRunning || isLoading}
            onClick={() => void handleRunCatalogue('if_empty')}
            className="d-inline-flex align-items-center gap-2"
          >
            <Play size={15} />
            {isRunning ? 'Running...' : 'Run Master Catalogue'}
          </Button>
          {(catalogue?.clientPanelCount || 0) > 0 ? (
            <Button
              variant="outline-success"
              size="sm"
              disabled={isRunning || isLoading}
              onClick={() => void handleRunCatalogue('sync_missing')}
              className="d-inline-flex align-items-center gap-2"
            >
              <RefreshCw size={15} />
              Sync Missing Panels
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="row g-3 mb-3">
        <div className="col-md-3">
          <div className="pls-card p-3">
            <div className="text-muted small">Master Panels</div>
            <div className="h4 fw-bold mb-0">{catalogue?.masterPanelCount ?? '—'}</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="pls-card p-3">
            <div className="text-muted small">Master Parameters</div>
            <div className="h4 fw-bold mb-0">{catalogue?.masterRuleCount ?? '—'}</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="pls-card p-3">
            <div className="text-muted small">Client Test Panels</div>
            <div className="h4 fw-bold mb-0">{catalogue?.clientPanelCount ?? '—'}</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="pls-card p-3">
            <div className="text-muted small">Client Parameter Rules</div>
            <div className="h4 fw-bold mb-0">{catalogue?.clientRuleCount ?? '—'}</div>
          </div>
        </div>
      </div>

      {lastRunResult ? (
        <Alert
          variant={lastRunResult.status === 'skipped' ? 'info' : 'success'}
          dismissible
          onClose={() => setLastRunResult(null)}
        >
          <strong>{lastRunResult.message}</strong>{' '}
          <span className="small">
            (Panels: {lastRunResult.beforePanels} &rarr; {lastRunResult.afterPanels}, Rules: {lastRunResult.beforeRules} &rarr; {lastRunResult.afterRules})
          </span>
        </Alert>
      ) : null}

      <div className="pls-card p-3">
        <div className="row g-2 mb-3">
          <div className="col-md-8">
            <InputGroup>
              <InputGroup.Text>
                <Search size={18} />
              </InputGroup.Text>
              <Form.Control
                placeholder="Search master catalogue by Test ID, Name, Category, or Report Title..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              {searchInput ? (
                <Button variant="outline-secondary" onClick={() => setSearchInput('')}>
                  <X size={18} />
                </Button>
              ) : null}
            </InputGroup>
          </div>
          <div className="col-md-4">
            <Form.Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All Categories ({catalogue?.masterCategoryCount ?? 0})</option>
              {(catalogue?.categories || []).map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.category}
                </option>
              ))}
            </Form.Select>
          </div>
        </div>
        <div className="text-muted small mb-2">
          Showing {filteredPanels.length} of {catalogue?.masterPanelCount ?? 0} master test panels
        </div>

        <PrimeTable
          columns={columns}
          data={filteredPanels}
          wrapperClassName="testPanelTableWrapper"
          pageCount={1}
          pagination={{ pageIndex: 0, pageSize: Math.max(filteredPanels.length, 10) }}
          onPaginationChange={() => {}}
          isLoading={isLoading}
        />
      </div>

      {/* Manage Master Categories Modal */}
      <Modal show={catModalOpen} onHide={() => setCatModalOpen(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Manage Master Categories</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSaveCategory} className="row g-2 mb-3 pb-3 border-bottom">
            <div className="col-md-5">
              <Form.Control
                placeholder="Category name (e.g. HEMATOLOGY)"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
            </div>
            <div className="col-md-5">
              <Form.Control
                placeholder="Description"
                value={catDescription}
                onChange={(e) => setCatDescription(e.target.value)}
              />
            </div>
            <div className="col-md-2 d-flex gap-1">
              <Button type="submit" variant="primary" className="w-100" disabled={savingCat}>
                {editingCatId !== null ? 'Update' : 'Add'}
              </Button>
              {editingCatId !== null ? (
                <Button
                  variant="outline-secondary"
                  onClick={() => {
                    setEditingCatId(null)
                    setCatName('')
                    setCatDescription('')
                  }}
                >
                  <X size={15} />
                </Button>
              ) : null}
            </div>
          </Form>

          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th style={{ width: 100 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(catalogue?.categories || []).map((cat) => (
                  <tr key={cat.id}>
                    <td>{cat.id}</td>
                    <td className="fw-medium">{cat.category}</td>
                    <td className="text-muted small">{cat.description}</td>
                    <td>
                      <div className="d-flex gap-1">
                        <Button
                          size="sm"
                          variant="outline-secondary"
                          onClick={() => {
                            setEditingCatId(cat.id)
                            setCatName(cat.category)
                            setCatDescription(cat.description)
                          }}
                        >
                          <Pencil size={13} />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline-danger"
                          onClick={() => void handleDeleteCategory(cat)}
                        >
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal.Body>
      </Modal>
    </SettingsPageShell>
  )
}

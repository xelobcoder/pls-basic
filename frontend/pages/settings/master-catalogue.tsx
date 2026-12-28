'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, Badge, Button, Form, InputGroup } from 'react-bootstrap'
import { ColumnDef } from '@tanstack/react-table'
import { Database, Play, RefreshCw, Search, ShieldAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { customFetch, customPost } from '@/lib/api'
import { currencyFormatter } from '@/lib/utility'
import { PrimeTable } from '@/components/prime-table/PrimeTable'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

interface MasterPanelRow {
  testId: string
  name: string
  category: string
  price: number
  reportTitle: string
  method: string
  instrumentation: string
  parameterCount: number
}

interface MasterCatalogueResponse {
  source: string
  masterCategoryCount: number
  masterPanelCount: number
  masterRuleCount: number
  clientPanelCount: number
  clientRuleCount: number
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
  const { user } = useApp()
  const isAuthorized = user?.role === 'superadmin' || user?.role === 'developer'

  const [catalogue, setCatalogue] = useState<MasterCatalogueResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRunning, setIsRunning] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [lastRunResult, setLastRunResult] = useState<RunMasterCatalogueResponse | null>(null)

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

  const filteredPanels = useMemo(() => {
    const panels = catalogue?.panels || []
    const q = searchInput.trim().toLowerCase()
    if (!q) return panels
    return panels.filter(
      (p) =>
        p.testId.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.reportTitle.toLowerCase().includes(q)
    )
  }, [catalogue, searchInput])

  const columns: ColumnDef<MasterPanelRow>[] = [
    { accessorKey: 'testId', header: 'Test ID' },
    {
      accessorKey: 'name',
      header: 'Panel Name / Report Title',
      cell: ({ row }) => (
        <div>
          <div className="fw-medium">{row.original.name}</div>
          {row.original.reportTitle ? (
            <div className="text-muted small">{row.original.reportTitle}</div>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'category',
      header: 'Category',
      cell: ({ row }) => <Badge bg="light" text="dark" className="border">{row.original.category || 'General'}</Badge>,
    },
    {
      accessorKey: 'price',
      header: 'Default Price',
      cell: ({ row }) => currencyFormatter(row.original.price),
    },
    {
      accessorKey: 'method',
      header: 'Method / Instrument',
      cell: ({ row }) => (
        <div className="small">
          <div>{row.original.method || '—'}</div>
          {row.original.instrumentation ? (
            <div className="text-muted">{row.original.instrumentation}</div>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'parameterCount',
      header: 'Parameters',
      cell: ({ row }) => <span className="fw-medium">{row.original.parameterCount}</span>,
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
                Only <strong>Super Admin</strong> and <strong>Developer</strong> accounts have access to view and run the Master Catalogue.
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
      subtitle="Enterprise (LOBNOS) master test panels and parameter structures for facility provisioning."
      icon={Database}
      actions={
        <div className="d-flex align-items-center gap-2">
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
              variant="outline-primary"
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
        <div className="mb-3">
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
          <div className="text-muted small mt-2">
            Showing {filteredPanels.length} of {catalogue?.masterPanelCount ?? 0} master test panels
          </div>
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
    </SettingsPageShell>
  )
}

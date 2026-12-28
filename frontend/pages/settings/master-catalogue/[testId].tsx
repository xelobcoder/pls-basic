'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { Badge, Button, Form, Modal, Spinner } from 'react-bootstrap'
import { ArrowLeft, Database, Pencil, Plus, ShieldAlert, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { customDelete, customFetch, customPost, customPut } from '@/lib/api'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

interface MasterPanelDetail {
  testId: string
  name: string
  categoryId: number
  price: number
  reportTitle: string
  method: string
  instrumentation: string
}

interface MasterRule {
  testId: string
  name: string
  value: string
  hasUnits: boolean
  units: string
  plan: string
  plain: string
  ordering: number
  textReference: string
  upperLimit: string
  lowerLimit: string
  options: string
  underCategory: boolean
  sourceCategoryId?: number | null
  upperLimitFemale: string
  lowerLimitFemale: string
  upperLimitMale: string
  lowerLimitMale: string
  upperLimitChildren: string
  lowerLimitChildren: string
  upperLimitNeonates: string
  lowerLimitNeonates: string
}

interface MasterPanelResponse {
  panel: MasterPanelDetail
  rules: MasterRule[]
}

const PLAN_OPTIONS = [
  'input',
  'limits',
  'options',
  'textReference',
  'plain',
  'greaterLess',
  'greaterLessEqualTo',
  'time',
  'date',
  'datetime',
  'ultrasoundFields',
  'fetalBiometry',
]

function emptyRule(testId: string, nextOrdering: number): MasterRule {
  return {
    testId,
    name: '',
    value: '',
    hasUnits: false,
    units: '',
    plan: 'input',
    plain: '',
    ordering: nextOrdering,
    textReference: '',
    upperLimit: '',
    lowerLimit: '',
    options: '',
    underCategory: false,
    sourceCategoryId: null,
    upperLimitFemale: '',
    lowerLimitFemale: '',
    upperLimitMale: '',
    lowerLimitMale: '',
    upperLimitChildren: '',
    lowerLimitChildren: '',
    upperLimitNeonates: '',
    lowerLimitNeonates: '',
  }
}

export default function MasterCatalogueParametersPage() {
  const router = useRouter()
  const testId = Array.isArray(router.query.testId) ? router.query.testId[0] : router.query.testId
  const { user } = useApp()
  const isAuthorized = user?.role === 'superadmin' || user?.role === 'developer'

  const [data, setData] = useState<MasterPanelResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRuleName, setEditingRuleName] = useState<string | null>(null)
  const [formState, setFormState] = useState<MasterRule>(emptyRule('', 1))
  const [isSaving, setIsSaving] = useState(false)

  const loadPanel = useCallback(async () => {
    if (!isAuthorized || !testId) {
      setIsLoading(false)
      return
    }
    try {
      setIsLoading(true)
      const res = await customFetch<MasterPanelResponse>({
        path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}`,
      })
      setData(res)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load master panel parameters')
    } finally {
      setIsLoading(false)
    }
  }, [isAuthorized, testId])

  useEffect(() => {
    void loadPanel()
  }, [loadPanel])

  function openAddModal() {
    if (!testId) return
    const nextOrder = (data?.rules?.length || 0) + 1
    setEditingRuleName(null)
    setFormState(emptyRule(testId, nextOrder))
    setModalOpen(true)
  }

  function openEditModal(rule: MasterRule) {
    setEditingRuleName(rule.name)
    setFormState({ ...rule })
    setModalOpen(true)
  }

  async function handleSaveRule(e: React.FormEvent) {
    e.preventDefault()
    if (!testId || !formState.name.trim()) {
      toast.error('Parameter name is required')
      return
    }
    try {
      setIsSaving(true)
      if (editingRuleName !== null) {
        await customPut({
          path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}/rules/${encodeURIComponent(editingRuleName)}`,
          body: formState,
        })
        toast.success('Master parameter updated')
      } else {
        await customPost({
          path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}/rules`,
          body: formState,
        })
        toast.success('Master parameter added')
      }
      setModalOpen(false)
      await loadPanel()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save master parameter')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDeleteRule(rule: MasterRule) {
    if (!testId || !window.confirm(`Delete parameter "${rule.name}" from master panel?`)) return
    try {
      await customDelete({
        path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}/rules/${encodeURIComponent(rule.name)}`,
      })
      toast.success('Master parameter deleted')
      await loadPanel()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete parameter')
    }
  }

  if (!isAuthorized) {
    return (
      <SettingsPageShell title="Master Parameters" subtitle="Restricted" icon={Database}>
        <div className="pls-card p-4 d-flex align-items-center gap-3">
          <ShieldAlert size={22} className="text-danger" />
          <div className="small text-muted">Only Super Admin and Developer accounts can edit Master Catalogue parameters.</div>
        </div>
      </SettingsPageShell>
    )
  }

  return (
    <SettingsPageShell
      title={data?.panel ? `Master Parameters: ${data.panel.name}` : 'Master Parameters'}
      subtitle={data?.panel ? `Test ID ${data.panel.testId} · Configure master parameter structure and reference ranges` : 'Loading master panel...'}
      icon={Database}
      actions={
        <div className="d-flex gap-2">
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() => router.push('/settings/master-catalogue')}
            className="d-inline-flex align-items-center gap-1"
          >
            <ArrowLeft size={14} /> Back to Master Catalogue
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={openAddModal}
            className="d-inline-flex align-items-center gap-1"
          >
            <Plus size={14} /> Add Parameter
          </Button>
        </div>
      }
    >
      <div className="pls-card p-3">
        {isLoading ? (
          <div className="py-4 text-center text-muted">
            <Spinner animation="border" size="sm" className="me-2" /> Loading parameters...
          </div>
        ) : !data?.rules?.length ? (
          <div className="py-4 text-center text-muted">
            No parameters configured for this master panel yet. Click <strong>Add Parameter</strong> to add one.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th style={{ width: 65 }}>Order</th>
                  <th>Parameter Name</th>
                  <th style={{ width: 140 }}>Plan</th>
                  <th style={{ width: 110 }}>Units</th>
                  <th>Reference / Limits / Options</th>
                  <th style={{ width: 100 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.rules.map((rule) => {
                  const refParts: string[] = []
                  if (rule.lowerLimit || rule.upperLimit) refParts.push(`${rule.lowerLimit || '—'} - ${rule.upperLimit || '—'}`)
                  if (rule.lowerLimitMale || rule.upperLimitMale) refParts.push(`M: ${rule.lowerLimitMale}-${rule.upperLimitMale}`)
                  if (rule.lowerLimitFemale || rule.upperLimitFemale) refParts.push(`F: ${rule.lowerLimitFemale}-${rule.upperLimitFemale}`)
                  if (rule.options) refParts.push(`Options: ${rule.options}`)
                  if (rule.textReference) refParts.push(rule.textReference)
                  return (
                    <tr key={rule.name}>
                      <td>{rule.ordering}</td>
                      <td className="fw-medium">{rule.name}</td>
                      <td>
                        <Badge bg="light" text="dark" className="border">
                          {rule.plan}
                        </Badge>
                      </td>
                      <td>{rule.hasUnits ? rule.units || '—' : '—'}</td>
                      <td className="small text-muted">{refParts.join(' · ') || '—'}</td>
                      <td>
                        <div className="d-flex gap-1">
                          <Button size="sm" variant="outline-secondary" onClick={() => openEditModal(rule)}>
                            <Pencil size={13} />
                          </Button>
                          <Button size="sm" variant="outline-danger" onClick={() => void handleDeleteRule(rule)}>
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal show={modalOpen} onHide={() => setModalOpen(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>{editingRuleName ? `Edit Parameter: ${editingRuleName}` : 'Add Master Parameter'}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSaveRule}>
          <Modal.Body>
            <div className="row g-3">
              <div className="col-md-6">
                <Form.Label>Parameter Name</Form.Label>
                <Form.Control
                  required
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                />
              </div>
              <div className="col-md-4">
                <Form.Label>Input Plan</Form.Label>
                <Form.Select
                  value={formState.plan}
                  onChange={(e) => setFormState({ ...formState, plan: e.target.value })}
                >
                  {PLAN_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </Form.Select>
              </div>
              <div className="col-md-2">
                <Form.Label>Order</Form.Label>
                <Form.Control
                  type="number"
                  value={formState.ordering}
                  onChange={(e) => setFormState({ ...formState, ordering: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="col-md-4 d-flex align-items-end">
                <Form.Check
                  type="checkbox"
                  id="master-rule-has-units"
                  label="Has Units"
                  checked={formState.hasUnits}
                  onChange={(e) => setFormState({ ...formState, hasUnits: e.target.checked })}
                />
              </div>
              <div className="col-md-8">
                <Form.Label>Units</Form.Label>
                <Form.Control
                  value={formState.units}
                  disabled={!formState.hasUnits}
                  onChange={(e) => setFormState({ ...formState, units: e.target.value })}
                  placeholder="e.g. g/dL, mmol/L, %"
                />
              </div>

              <div className="col-md-6">
                <Form.Label>Lower Limit (General)</Form.Label>
                <Form.Control
                  value={formState.lowerLimit}
                  onChange={(e) => setFormState({ ...formState, lowerLimit: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <Form.Label>Upper Limit (General)</Form.Label>
                <Form.Control
                  value={formState.upperLimit}
                  onChange={(e) => setFormState({ ...formState, upperLimit: e.target.value })}
                />
              </div>

              <div className="col-md-3">
                <Form.Label>Male Lower</Form.Label>
                <Form.Control
                  value={formState.lowerLimitMale}
                  onChange={(e) => setFormState({ ...formState, lowerLimitMale: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <Form.Label>Male Upper</Form.Label>
                <Form.Control
                  value={formState.upperLimitMale}
                  onChange={(e) => setFormState({ ...formState, upperLimitMale: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <Form.Label>Female Lower</Form.Label>
                <Form.Control
                  value={formState.lowerLimitFemale}
                  onChange={(e) => setFormState({ ...formState, lowerLimitFemale: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <Form.Label>Female Upper</Form.Label>
                <Form.Control
                  value={formState.upperLimitFemale}
                  onChange={(e) => setFormState({ ...formState, upperLimitFemale: e.target.value })}
                />
              </div>

              <div className="col-md-6">
                <Form.Label>Options (comma-separated)</Form.Label>
                <Form.Control
                  value={formState.options}
                  onChange={(e) => setFormState({ ...formState, options: e.target.value })}
                  placeholder="e.g. Positive, Negative"
                />
              </div>
              <div className="col-md-6">
                <Form.Label>Default Value</Form.Label>
                <Form.Control
                  value={formState.value}
                  onChange={(e) => setFormState({ ...formState, value: e.target.value })}
                />
              </div>
              <div className="col-12">
                <Form.Label>Text Reference</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  value={formState.textReference}
                  onChange={(e) => setFormState({ ...formState, textReference: e.target.value })}
                />
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSaving}>
              {isSaving ? <Spinner animation="border" size="sm" /> : editingRuleName ? 'Save Changes' : 'Add Parameter'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </SettingsPageShell>
  )
}

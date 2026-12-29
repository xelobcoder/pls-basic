"use client"

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { Button, Form, Modal, Spinner } from 'react-bootstrap'
import { ArrowLeft, FileText, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { customDelete, customFetch, customPost, customPut } from '@/lib/api'
import { RichTextEditor } from '@/components/editor/RichTextEditor'

interface UltrasoundTemplate {
  id: number
  testId: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

interface TestPanel {
  id: number
  testId: string
  name: string
  category?: number | string
  categoryName?: string
  categoryDetails?: { category?: string }
}

function getPanelCategoryLabel(panel: TestPanel): string {
  return panel.categoryName || panel.categoryDetails?.category || ''
}

function hasTextContent(html: string): boolean {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0
}

export default function UltrasoundTemplatesPage() {
  const [templates, setTemplates] = useState<UltrasoundTemplate[]>([])
  const [panels, setPanels] = useState<TestPanel[]>([])
  const [loading, setLoading] = useState(true)
  const [filterTestId, setFilterTestId] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<UltrasoundTemplate | null>(null)
  const [title, setTitle] = useState('')
  const [testId, setTestId] = useState('')
  const [content, setContent] = useState('')
  const [editorKey, setEditorKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [tmplRes, panelsRes] = await Promise.all([
        customFetch<{ data: UltrasoundTemplate[] }>({ path: '/ultrasound-templates', params: { all: 'true' } }),
        customFetch<TestPanel[] | { data?: TestPanel[] }>({ path: '/panels' }),
      ])
      setTemplates(tmplRes?.data || [])
      const rawPanels = Array.isArray(panelsRes) ? panelsRes : panelsRes?.data || []
      setPanels(rawPanels)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to load ultrasound templates')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const ultrasoundPanels = useMemo(() => {
    const matched = panels.filter((p) => {
      const label = getPanelCategoryLabel(p).toLowerCase()
      const name = (p.name || '').toLowerCase()
      return label.includes('ultrasound') || name.includes('usg') || name.includes('ultrasound')
    })
    return matched.length > 0 ? matched : panels
  }, [panels])

  const panelNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const panel of panels) {
      map.set(panel.testId, panel.name)
    }
    return map
  }, [panels])

  const filteredTemplates = useMemo(() => {
    if (!filterTestId) return templates
    return templates.filter((t) => t.testId === filterTestId)
  }, [templates, filterTestId])

  const openCreate = () => {
    setEditing(null)
    setTitle('')
    setTestId(filterTestId || '')
    setContent('')
    setEditorKey((k) => k + 1)
    setShowModal(true)
  }

  const openEdit = (tmpl: UltrasoundTemplate) => {
    setEditing(tmpl)
    setTitle(tmpl.title)
    setTestId(tmpl.testId || '')
    setContent(tmpl.content || '')
    setEditorKey((k) => k + 1)
    setShowModal(true)
  }

  const handleSave = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) {
      toast.error('Please enter a template title')
      return
    }
    if (!hasTextContent(content)) {
      toast.error('Please enter template content')
      return
    }
    setSaving(true)
    try {
      const body = { title: title.trim(), testId: testId.trim(), content }
      if (editing) {
        await customPut<UltrasoundTemplate>({ path: `/ultrasound-templates/${editing.id}`, body })
        toast.success('Template updated')
      } else {
        await customPost<UltrasoundTemplate>({ path: '/ultrasound-templates', body })
        toast.success('Template created')
      }
      setShowModal(false)
      await loadData()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save template')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this ultrasound template?')) return
    setDeletingId(id)
    try {
      await customDelete<{ success: boolean }>({ path: `/ultrasound-templates/${id}` })
      setTemplates((prev) => prev.filter((item) => item.id !== id))
      toast.success('Template deleted')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to delete template')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="pls-page-container">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <Link href="/imaging" className="btn btn-sm btn-outline-secondary mb-2 d-inline-flex align-items-center gap-1">
            <ArrowLeft size={14} />
            Back to Imaging Queue
          </Link>
          <h1 className="h4 mb-1 fw-bold d-flex align-items-center gap-2">
            <FileText size={20} />
            Ultrasound Templates
          </h1>
          <div className="text-muted small">Create reusable report templates for ultrasound examinations</div>
        </div>
        <Button variant="primary" size="sm" onClick={openCreate} className="d-inline-flex align-items-center gap-1">
          <Plus size={15} />
          New Template
        </Button>
      </div>

      <div className="pls-card p-3 mb-3 d-flex flex-wrap align-items-center gap-2">
        <Form.Label htmlFor="template-filter-panel" className="small fw-semibold mb-0">
          Filter by Examination:
        </Form.Label>
        <Form.Select
          id="template-filter-panel"
          size="sm"
          style={{ maxWidth: 320 }}
          value={filterTestId}
          onChange={(e) => setFilterTestId(e.target.value)}
        >
          <option value="">All Examinations</option>
          {ultrasoundPanels.map((panel) => (
            <option key={panel.testId} value={panel.testId}>
              {panel.name} ({panel.testId})
            </option>
          ))}
        </Form.Select>
        <span className="badge bg-secondary ms-auto">{filteredTemplates.length} templates</span>
      </div>

      <div className="pls-card overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover table-sm align-middle mb-0">
            <thead>
              <tr>
                <th>Title</th>
                <th>Examination</th>
                <th>Updated</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="text-center text-muted py-4">
                    <Spinner animation="border" size="sm" className="me-2" />
                    Loading templates...
                  </td>
                </tr>
              ) : filteredTemplates.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center text-muted py-4">
                    No ultrasound templates yet. Click <strong>New Template</strong> to create one.
                  </td>
                </tr>
              ) : (
                filteredTemplates.map((tmpl) => (
                  <tr key={tmpl.id}>
                    <td className="fw-semibold">{tmpl.title}</td>
                    <td className="small text-muted">
                      {tmpl.testId ? `${panelNameById.get(tmpl.testId) || tmpl.testId} (${tmpl.testId})` : 'All Examinations'}
                    </td>
                    <td className="small text-muted text-nowrap">
                      {tmpl.updatedAt ? new Date(tmpl.updatedAt).toLocaleString() : '—'}
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="d-inline-flex gap-1">
                        <Button variant="outline-primary" size="sm" onClick={() => openEdit(tmpl)} title="Edit template">
                          <Pencil size={14} />
                        </Button>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          disabled={deletingId === tmpl.id}
                          onClick={() => handleDelete(tmpl.id)}
                          title="Delete template"
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal show={showModal} onHide={() => setShowModal(false)} size="xl" centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title className="h5 mb-0">
              {editing ? 'Edit Ultrasound Template' : 'Create Ultrasound Template'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <div className="row g-3 mb-3">
              <div className="col-md-7">
                <Form.Label className="fw-semibold small">Template Title</Form.Label>
                <Form.Control
                  required
                  placeholder="e.g. Normal Pelvic Ultrasound"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="col-md-5">
                <Form.Label className="fw-semibold small">Examination (optional)</Form.Label>
                <Form.Select value={testId} onChange={(e) => setTestId(e.target.value)}>
                  <option value="">Shared across all ultrasound scans</option>
                  {ultrasoundPanels.map((panel) => (
                    <option key={panel.testId} value={panel.testId}>
                      {panel.name} ({panel.testId})
                    </option>
                  ))}
                </Form.Select>
              </div>
            </div>
            <div>
              <Form.Label className="fw-semibold small">Template Content</Form.Label>
              <RichTextEditor
                key={editorKey}
                value={content}
                onChange={setContent}
                placeholder="Write the reusable ultrasound findings and IMPRESSION here..."
                minHeight={340}
              />
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" size="sm" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {saving ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Saving...
                </>
              ) : editing ? (
                'Save Changes'
              ) : (
                'Create Template'
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  )
}

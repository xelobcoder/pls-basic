'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { Button, Card } from 'react-bootstrap'
import { ColumnDef } from '@tanstack/react-table'
import { ArrowLeft, Pencil, Plus, RefreshCw, ShieldAlert, SlidersHorizontal, Trash } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { customDelete, customFetch, customPost, customPut } from '@/lib/api'
import { DataTable } from '@/components/patients/data-table'
import { type ParameterFormValues, type PlanType } from '@/lib/validations/test-creation-rule'
import { TestParameterDialog } from '@/components/settings/test-parameter-dialog'
import { TestCategoryDialog } from '@/components/settings/test-field-category-single-dialog'

interface RuleCategory {
  id: number
  name: string
  testId: string
  createdBy: number
}

interface MasterTestCreationRule {
  id: number
  name: string
  value?: string
  hasUnits: boolean
  units?: string
  plan: PlanType
  plain?: string
  ordering: number
  textReference?: string
  upperLimit?: string
  lowerLimit?: string
  upperLimitMale?: string
  lowerLimitMale?: string
  upperLimitFemale?: string
  lowerLimitFemale?: string
  upperLimitChildren?: string
  lowerLimitChildren?: string
  upperLimitNeonates?: string
  lowerLimitNeonates?: string
  underCategory: boolean
  categoryId?: number
  options?: string
  testId: string
}

export default function MasterCatalogueParametersPage() {
  const router = useRouter()
  const testId = Array.isArray(router.query.testId) ? router.query.testId[0] : router.query.testId
  const { user } = useApp()
  const isAuthorized = user?.role === 'superadmin' || user?.role === 'developer'

  const [panelName, setPanelName] = useState('')
  const [rules, setRules] = useState<MasterTestCreationRule[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedParameter, setSelectedParameter] = useState<MasterTestCreationRule | null>(null)
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false)
  const [ruleCategories, setRuleCategories] = useState<RuleCategory[]>([])

  const fetchCategories = useCallback(async () => {
    if (!isAuthorized || !testId) return
    try {
      const response = await customFetch<RuleCategory[]>({
        path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}/rule-categories`,
      })
      setRuleCategories(Array.isArray(response) ? response : [])
    } catch {
      toast.error('Failed to fetch parameter categories')
    }
  }, [isAuthorized, testId])

  const fetchRules = useCallback(async () => {
    if (!isAuthorized || !testId) return
    try {
      setIsLoading(true)
      const [rulesRes, panelRes] = await Promise.all([
        customFetch<MasterTestCreationRule[]>({
          path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}/rules`,
        }),
        customFetch<{ name: string }>({
          path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}`,
        }),
      ])
      setRules(Array.isArray(rulesRes) ? rulesRes : [])
      setPanelName(panelRes?.name || '')
    } catch {
      toast.error('Failed to fetch master parameters')
    } finally {
      setIsLoading(false)
    }
  }, [isAuthorized, testId])

  useEffect(() => {
    void fetchRules()
    void fetchCategories()
  }, [fetchRules, fetchCategories])

  const handleDelete = async (rule: MasterTestCreationRule) => {
    if (!testId || !window.confirm(`Delete parameter "${rule.name}"?`)) return
    try {
      setIsLoading(true)
      await customDelete({
        path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}/rules/${rule.id}`,
      })
      setRules((prev) => prev.filter((r) => r.id !== rule.id))
      toast.success('Master parameter deleted successfully')
    } catch {
      toast.error('Failed to delete master parameter')
    } finally {
      setIsLoading(false)
    }
  }

  const handleEdit = (rule: MasterTestCreationRule) => {
    setSelectedParameter(rule)
    setIsDialogOpen(true)
  }

  const handleSubmit = async (values: ParameterFormValues) => {
    if (!testId) return
    try {
      setIsLoading(true)
      const payload = { ...values, testId }
      if (selectedParameter) {
        const response = await customPut<MasterTestCreationRule>({
          path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}/rules/${selectedParameter.id}`,
          body: { id: selectedParameter.id, ...payload },
        })
        setRules((prev) => prev.map((rule) => (rule.id === selectedParameter.id ? response : rule)))
        toast.success('Master parameter updated successfully')
      } else {
        const response = await customPost<MasterTestCreationRule>({
          path: `/panels/master-catalogue/panels/${encodeURIComponent(testId)}/rules`,
          body: payload,
        })
        setRules((prev) => [...prev, response])
        toast.success('Master parameter created successfully')
      }
      setIsDialogOpen(false)
      setSelectedParameter(null)
    } catch {
      toast.error('Failed to save master parameter')
    } finally {
      setIsLoading(false)
    }
  }

  const PLAN_LABELS: Record<string, string> = {
    input: 'Input',
    plain: 'Plain (Text Area)',
    options: 'Dropdown',
    textReference: 'Text Reference',
    limits: 'Range / Limits',
    greaterLess: 'Compare (> / <)',
    greaterLessEqualTo: 'Compare (>= / <=)',
    fetalBiometry: 'Fetal Biometry',
    ultrasoundFields: 'Ultrasound',
    time: 'Time',
    datetime: 'Date & Time',
    date: 'Date',
  }

  const renderLimitsPreview = (rule: MasterTestCreationRule) => {
    const hasDemographic =
      rule.lowerLimitMale ||
      rule.upperLimitMale ||
      rule.lowerLimitFemale ||
      rule.upperLimitFemale ||
      rule.lowerLimitChildren ||
      rule.upperLimitChildren ||
      rule.lowerLimitNeonates ||
      rule.upperLimitNeonates
    if (hasDemographic) {
      return (
        <div style={{ fontSize: '0.75rem', lineHeight: '1.4' }}>
          <div>M: {rule.lowerLimitMale || '-'} – {rule.upperLimitMale || '-'}</div>
          <div>F: {rule.lowerLimitFemale || '-'} – {rule.upperLimitFemale || '-'}</div>
          <div>C: {rule.lowerLimitChildren || '-'} – {rule.upperLimitChildren || '-'}</div>
          <div>N: {rule.lowerLimitNeonates || '-'} – {rule.upperLimitNeonates || '-'}</div>
        </div>
      )
    }
    if (rule.lowerLimit || rule.upperLimit) {
      return <span>{rule.lowerLimit || '-'} – {rule.upperLimit || '-'}</span>
    }
    return <span className="text-muted">-</span>
  }

  const columns: ColumnDef<MasterTestCreationRule>[] = [
    { accessorKey: 'name', header: 'Parameter Name' },
    {
      accessorKey: 'plan',
      header: 'Type',
      cell: ({ row }) => PLAN_LABELS[row.original.plan] || row.original.plan,
    },
    {
      id: 'reference',
      header: 'Reference',
      cell: ({ row }) => {
        const rule = row.original
        if (rule.plan === 'limits') return renderLimitsPreview(rule)
        if (rule.plan === 'options') return <span style={{ fontSize: '0.8rem' }}>{rule.options}</span>
        if (rule.plan === 'textReference' || rule.plan === 'greaterLess' || rule.plan === 'greaterLessEqualTo') {
          return <span style={{ fontSize: '0.8rem' }}>{rule.textReference}</span>
        }
        return <span className="text-muted">-</span>
      },
    },
    {
      accessorKey: 'hasUnits',
      header: 'Units',
      cell: ({ row }) => (row.original.hasUnits ? row.original.units || 'Yes' : '-'),
    },
    { accessorKey: 'ordering', header: 'Order' },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="d-flex gap-2">
          <Button variant="outline-primary" size="sm" onClick={() => handleEdit(row.original)}>
            <Pencil className="me-1" size={14} /> Edit
          </Button>
          <Button variant="outline-danger" size="sm" onClick={() => void handleDelete(row.original)}>
            <Trash className="me-1" size={14} /> Delete
          </Button>
        </div>
      ),
    },
  ]

  if (!isAuthorized) {
    return (
      <div className="container-fluid py-4">
        <div className="pls-card p-4 d-flex align-items-center gap-3">
          <ShieldAlert size={22} className="text-danger" />
          <div className="small text-muted">Only Super Admin and Developer accounts can edit Master Catalogue parameters.</div>
        </div>
      </div>
    )
  }

  return (
    <div className="container-fluid py-4">
      <Card>
        <Card.Header className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <Card.Title className="mb-0">
              {panelName ? `Master Parameters: ${panelName}` : 'Master Parameters'}
            </Card.Title>
            <small className="text-muted">Master Test ID: {testId}</small>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => router.push('/settings/master-catalogue')}
              className="d-inline-flex align-items-center gap-1"
            >
              <ArrowLeft size={14} /> Back
            </Button>
            {testId ? (
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={() => router.push(`/settings/master-catalogue/${encodeURIComponent(testId)}/edit`)}
                className="d-inline-flex align-items-center gap-1"
              >
                <SlidersHorizontal size={14} /> Edit Panel
              </Button>
            ) : null}
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => {
                void fetchRules()
                void fetchCategories()
              }}
            >
              <RefreshCw className="me-1" size={14} /> Refresh
            </Button>
            <Button variant="outline-primary" size="sm" onClick={() => setIsCategoryDialogOpen(true)}>
              <Plus className="me-1" size={14} /> Add Category
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setSelectedParameter(null)
                setIsDialogOpen(true)
              }}
            >
              <Plus className="me-1" size={14} /> Add Parameter
            </Button>
          </div>
        </Card.Header>
        <Card.Body>
          <DataTable
            columns={columns}
            data={rules}
            isLoading={isLoading}
            pageCount={1}
            pagination={{ pageIndex: 0, pageSize: Math.max(rules.length, 10) }}
            onPaginationChange={() => {}}
          />
        </Card.Body>
      </Card>

      <TestParameterDialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) setSelectedParameter(null)
        }}
        selectedParameter={
          selectedParameter
            ? {
                name: selectedParameter.name,
                value: selectedParameter.value,
                hasUnits: selectedParameter.hasUnits,
                units: selectedParameter.units,
                plan: selectedParameter.plan,
                plain: selectedParameter.plain,
                ordering: selectedParameter.ordering,
                textReference: selectedParameter.textReference,
                upperLimit: selectedParameter.upperLimit,
                lowerLimit: selectedParameter.lowerLimit,
                upperLimitMale: selectedParameter.upperLimitMale,
                lowerLimitMale: selectedParameter.lowerLimitMale,
                upperLimitFemale: selectedParameter.upperLimitFemale,
                lowerLimitFemale: selectedParameter.lowerLimitFemale,
                upperLimitChildren: selectedParameter.upperLimitChildren,
                lowerLimitChildren: selectedParameter.lowerLimitChildren,
                upperLimitNeonates: selectedParameter.upperLimitNeonates,
                lowerLimitNeonates: selectedParameter.lowerLimitNeonates,
                underCategory: Boolean(selectedParameter.underCategory),
                categoryId: selectedParameter.categoryId ? Number(selectedParameter.categoryId) : undefined,
                options: selectedParameter.options,
              }
            : undefined
        }
        onSubmit={handleSubmit}
        isLoading={isLoading}
        testId={testId || ''}
        testcreationrulecategories={ruleCategories}
      />

      <TestCategoryDialog
        open={isCategoryDialogOpen}
        testcreationrulecategories={ruleCategories}
        onOpenChange={setIsCategoryDialogOpen}
        testId={testId || ''}
        fetchCategories={fetchCategories}
        apiBasePath={`/panels/master-catalogue/panels/${encodeURIComponent(testId || '')}/rule-categories`}
      />
    </div>
  )
}

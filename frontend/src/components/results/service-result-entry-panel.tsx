'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { Alert, Button, Card } from 'react-bootstrap'
import { Printer } from 'lucide-react'
import { toast } from 'sonner'
import { customFetch, customPost, customPut } from '@/lib/api'
import { TestResultsForm } from '@/components/results/test-results-form'
import { ResultComments } from '@/components/results/result-comments'
import { TestCreationRule, TestResults } from '@/components/results/types'
import { useApp } from '@/context/AppContext'

interface ResultItem {
  id: number
  name: string
  plan: string
  value: string | null
  lowerLimit: string
  upperLimit: string
  textReference: string
  options: string
  plain?: string
  hasUnits: boolean
  units: string
}

interface ResultRecord {
  id: number
  serviceId: number
  testId: string
  patientId: string
  year: number
  month: number
  day: number
  status: 'pending' | 'completed' | 'validated'
  results: ResultItem[] | null
  testCreationRuleIds: number[] | null
  resultEntryBy: number
  validatedBy: number
  validatedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ServiceDetailResponse {
  isNew: boolean
  testId?: string
  result?: ResultRecord
  testCreationRules: TestCreationRule[]
  hasDrugs?: boolean
  drugResults?: Record<string, string>
  servicePanelName: string
  drugs?: Array<{ drugId: string; name: string }>
  patient?: {
    patientId?: string
    firstname?: string
    middlename?: string
    lastname?: string
    age: number
    ageType: string
    gender: string
  }
  service?: { billingId: string; patientId: string; createdAt: string }
  resultEntryByUser?: {
    id: number
    name: string
    role: string
  }
}

interface DrugOption {
  drugId: string
  name: string
}

interface ServiceResultEntryPanelProps {
  serviceId: string | number
  compact?: boolean
  onChanged?: () => void
  onLoaded?: (detail: ServiceDetailResponse) => void
}

export function ServiceResultEntryPanel({
  serviceId,
  compact = false,
  onChanged,
  onLoaded,
}: ServiceResultEntryPanelProps) {
  const router = useRouter()
  const [service, setService] = useState<ServiceDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [isCompleted, setIsCompleted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [reload, setReload] = useState(0)
  const user = useApp().user
  const employeeid = user?.employeeid
  const canManageComments = ['admin', 'manager'].includes(user?.role || '')

  useEffect(() => {
    let active = true
    async function fetchService() {
      if (!serviceId) return
      try {
        setLoading(true)
        const response = await customFetch<ServiceDetailResponse>({
          path: `/testresults/service/${serviceId}`,
        })

        let drugOptions: DrugOption[] = []
        if (response.hasDrugs) {
          const allDrugs = await customFetch<DrugOption[]>({ path: '/drugs' })
          drugOptions = allDrugs || []
        }

        if (!active) return
        const nextDetail = {
          ...response,
          testCreationRules: response.testCreationRules || [],
          drugs: drugOptions,
        }
        setService(nextDetail)
        setIsCompleted(response.result?.status === 'completed')
        setLoadError('')
        onLoaded?.(nextDetail)
      } catch (error) {
        if (!active) return
        const message = error instanceof Error ? error.message : 'Failed to load service data'
        setLoadError(message)
        toast.error(message)
      } finally {
        if (active) setLoading(false)
      }
    }

    void fetchService()
    return () => {
      active = false
    }
  }, [serviceId, reload])

  const handleSubmit = async (data: TestResults) => {
    if (!employeeid || !serviceId || !service) return
    setIsSubmitting(true)
    try {
      const numericServiceId = Number(serviceId)
      const requestData = {
        updatedAt: service.result?.updatedAt,
        resultEntryBy: employeeid,
        testId: service.testId || data.results[0]?.testId || '',
        serviceid: numericServiceId,
        results: data.results
          .filter(result => {
            if ((result.plan || '').toLowerCase() !== 'drugsensitivity') return true
            const value = (result.value || '').toLowerCase().trim()
            return ['reactive', 'sensitive', 'resistant', 'intermediate'].includes(value)
          })
          .map(result => {
            const matchedRule = (service.testCreationRules || []).find(
              rule => (result.id && rule.id === result.id) || rule.name === result.name
            )
            const baseFields = {
              ...(matchedRule?.id ? { id: matchedRule.id } : {}),
              name: result.name,
              value: result.value,
              plan: result.plan,
              hasUnits: matchedRule?.hasUnits ?? false,
              units: matchedRule?.units || '',
              ...(matchedRule?.ordering !== undefined ? { ordering: matchedRule.ordering } : {}),
              ...(matchedRule?.categoryid !== undefined ? { categoryid: matchedRule.categoryid } : {}),
              ...(result.drugId ? { drugId: result.drugId } : {}),
              ...(result.drugName ? { drugName: result.drugName } : {}),
            }

            if (result.plan === 'limits') {
              return {
                ...baseFields,
                upperLimit: result.upperLimit,
                lowerLimit: result.lowerLimit,
                ...(matchedRule?.upperLimitMale !== undefined ? { upperLimitMale: matchedRule.upperLimitMale } : {}),
                ...(matchedRule?.lowerLimitMale !== undefined ? { lowerLimitMale: matchedRule.lowerLimitMale } : {}),
                ...(matchedRule?.upperLimitFemale !== undefined ? { upperLimitFemale: matchedRule.upperLimitFemale } : {}),
                ...(matchedRule?.lowerLimitFemale !== undefined ? { lowerLimitFemale: matchedRule.lowerLimitFemale } : {}),
                ...(matchedRule?.upperLimitChildren !== undefined ? { upperLimitChildren: matchedRule.upperLimitChildren } : {}),
                ...(matchedRule?.lowerLimitChildren !== undefined ? { lowerLimitChildren: matchedRule.lowerLimitChildren } : {}),
                ...(matchedRule?.upperLimitNeonates !== undefined ? { upperLimitNeonates: matchedRule.upperLimitNeonates } : {}),
                ...(matchedRule?.lowerLimitNeonates !== undefined ? { lowerLimitNeonates: matchedRule.lowerLimitNeonates } : {}),
              }
            }

            const plan = (result.plan || '').toLowerCase()
            if (plan === 'textreference' || plan === 'greaterless' || plan === 'greaterlessequalto') {
              return { ...baseFields, textReference: result.textReference }
            }
            if (plan === 'options') {
              return { ...baseFields, options: result.options }
            }
            if (plan === 'plain') {
              return { ...baseFields, plain: result.plain }
            }
            return baseFields
          }),
      }

      const apiCall = service.isNew ? customPost : customPut
      const path = service.isNew ? '/testresults' : `/testresults/${requestData.serviceid}`

      const response = await apiCall<{ success: boolean | string; message?: string }>({
        path,
        body: requestData,
      })

      if (response?.success) {
        toast.success(response.message || (service.isNew ? 'Results saved successfully' : 'Results updated successfully'))
        setReload(value => value + 1)
        onChanged?.()
      } else {
        toast.error(response?.message || 'Operation failed')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save the result')
    } finally {
      setIsSubmitting(false)
    }
  }

  const validateResultsAction = async () => {
    if (!employeeid || !serviceId) return
    try {
      const response = await customPut<{ status: string; message?: string }>({
        path: `/testresults/${serviceId}/validate`,
        body: {
          validatedBy: employeeid,
          updatedAt: service?.result?.updatedAt,
        },
      })

      if (response?.status === 'success') {
        toast.success(response.message || 'Results validated successfully')
        setReload(value => value + 1)
        onChanged?.()
      } else {
        toast.error(response?.message || 'Validation failed')
      }
    } catch {
      toast.error('Failed to validate results')
    }
  }

  if (loading) {
    const loadingContent = (
      <div className="placeholder-glow">
        <span className="placeholder col-3"></span>{' '}
        <span className="placeholder col-5"></span>
      </div>
    )

    if (compact) {
      return <div className="py-2">{loadingContent}</div>
    }

    return (
      <Card className="mb-3">
        <Card.Header>
          <div className="placeholder-glow">
            <span className="placeholder col-4"></span>
          </div>
        </Card.Header>
        <Card.Body>{loadingContent}</Card.Body>
      </Card>
    )
  }

  if (!service) {
    return (
      <Alert variant="danger" className={compact ? 'mb-0' : 'mb-3'}>
        {loadError || 'Unable to load this test result.'}
      </Alert>
    )
  }

  const status = service.result?.status || 'pending'

  return (
    <div className={compact ? 'mb-4 pb-3 border-bottom' : ''}>
      {service.resultEntryByUser?.name && status !== 'pending' ? (
        <div className="alert alert-success py-2 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2" role="status">
          <div>
            <div className="fw-semibold">
              Result entered by: {service.resultEntryByUser.name}
            </div>
            {service.result?.updatedAt ? (
              <div className="small">
                Entered on: {new Date(service.result.updatedAt).toLocaleString()}
              </div>
            ) : null}
          </div>
          {status === 'validated' ? (
            <Button
              variant="outline-success"
              size="sm"
              onClick={() => router.push(`/reports/service/${serviceId}`)}
            >
              <Printer size={14} className="me-1" />
              View / Print Result
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
          <span
            className={`badge ${
              status === 'validated'
                ? 'bg-success'
                : status === 'completed'
                  ? 'bg-primary'
                  : 'bg-warning text-dark'
            } text-capitalize`}
          >
            {status}
          </span>
          {status === 'validated' ? (
            <Button
              variant="outline-success"
              size="sm"
              onClick={() => router.push(`/reports/service/${serviceId}`)}
            >
              <Printer size={14} className="me-1" />
              View / Print Result
            </Button>
          ) : null}
        </div>
      )}

      <TestResultsForm
        servicePanelName={service.servicePanelName}
        testRules={service.testCreationRules as TestCreationRule[]}
        testId={service.testId || service.result?.testId}
        hasDrugs={service.hasDrugs}
        drugs={service.drugs || []}
        drugResults={service.drugResults || {}}
        patient={service.patient}
        isNew={service.isNew}
        isCompleted={isCompleted}
        isSubmitting={isSubmitting}
        validateResultsAction={validateResultsAction}
        onSubmit={data => handleSubmit(data)}
      />

      <ResultComments
        serviceId={String(serviceId)}
        disabled={service.isNew}
        canDelete={canManageComments}
      />
    </div>
  )
}

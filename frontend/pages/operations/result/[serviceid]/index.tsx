'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { customFetch, customPost, customPut } from '@/lib/api'
import { TestResultsForm } from '@/components/results/test-results-form'
import { ResultComments } from '@/components/results/result-comments'
import { TestCreationRule, TestResults } from '@/components/results/types'
import { Alert, Button, Card } from 'react-bootstrap'
import { ArrowLeft, Printer } from 'lucide-react'
import { dailyRequestUrl, requestReturnUrl } from '@/lib/laboratory-workflow'
import { useApp } from '@/context/AppContext'
import { toast } from 'sonner'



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

interface Result {
    id: number
    serviceId: number
    testId: string
    patientId: string
    year: number
    month: number
    day: number
    status: "pending" | "completed" | "validated"
    results: ResultItem[] | null
    testCreationRuleIds: number[] | null
    resultEntryBy: number
    validatedBy: number
    validatedAt: string | null
    createdAt: string
    updatedAt: string
}

interface ServiceResponse {
    isNew: boolean
    testId?: string
    result?: Result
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

export default function Page() {
    const router = useRouter()
    const [service, setService] = useState<ServiceResponse | null>(null)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState('')
    const [isCompleted, setIsCompleted] = useState<boolean>(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [reload, setReload] = useState(0)
    const user = useApp().user
    const employeeid = user?.employeeid
    const canManageComments = ['admin', 'manager'].includes(user?.role || '')

    useEffect(() => {
        async function fetchService() {
            try {
                if (!router.query.serviceid) return
                setLoading(true)
                const response = await customFetch<ServiceResponse>({
                    path: `/testresults/service/${router.query.serviceid}`,
                    params: {
                    }
                })

                let drugOptions: DrugOption[] = []
                if (response.hasDrugs) {
                    const allDrugs = await customFetch<DrugOption[]>({
                        path: '/drugs',
                    })
                    drugOptions = allDrugs || []
                }

                setService({ ...response, testCreationRules: response.testCreationRules || [], drugs: drugOptions })
                setIsCompleted(response.result?.status === 'completed')
                setLoadError('')
            } catch (error) {
                const message = error instanceof Error ? error.message : 'Failed to load service data'
                setLoadError(message)
                toast.error(message)
            } finally {
                setLoading(false)
            }
        }

        fetchService()
    }, [router.query.serviceid, reload])

    const returnToRequests = requestReturnUrl(router.query.returnTo || (service?.service?.billingId ? dailyRequestUrl(service.service.billingId) : '/operations'))

    const handleSubmit = async (data: TestResults, returnAfterSave = false) => {
        if (employeeid && router.query.serviceid && service) {
            setIsSubmitting(true)
            try {
                const requestData = {
                    updatedAt: service.result?.updatedAt,
                    resultEntryBy: employeeid,
                    testId: service.testId || data.results[0]?.testId || '',
                    serviceid: parseInt(router.query.serviceid.toString()),
                    results: data.results
                        .filter((result) => {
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
                                ...(result.drugName ? { drugName: result.drugName } : {})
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
                                return {
                                    ...baseFields,
                                    textReference: result.textReference
                                }
                            }

                            if (plan === 'options') {
                                return {
                                    ...baseFields,
                                    options: result.options
                                }
                            }

                            if (plan === 'plain') {
                                return {
                                    ...baseFields,
                                    plain: result.plain
                                }
                            }

                            return baseFields
                        })
                }

                const apiCall = service.isNew
                    ? customPost
                    : customPut

                const path = service.isNew
                    ? '/testresults'
                    : `/testresults/${requestData.serviceid}`

                const response = await apiCall<{ success: string, message?: string }>({
                    path,
                    body: requestData
                })
                setIsSubmitting(false)
                if (response?.success) {
                    toast.success(response.message || (service.isNew ? 'Results saved successfully' : 'Results updated successfully'))
                    if (returnAfterSave) router.push(returnToRequests)
                    else setReload(value => value + 1)
                } else {
                    toast.error(response?.message || 'Operation failed')
                }

            } catch (error) {
                toast.error(error instanceof Error ? error.message : 'Unable to save the result')
                setIsSubmitting(false)
            }
        }
    }

    const validateResultsAction = async () => {
        if (!employeeid || !router.query.serviceid) return;

        try {
            const response = await customPut<{ status: string, message?: string }>({
                path: `/testresults/${router.query.serviceid}/validate`,
                body: {
                    validatedBy: employeeid,
                    updatedAt: service?.result?.updatedAt,
                }
            });

            if (response?.status == "success") {
                toast.success(response.message || 'Results validated successfully');
                setReload(value => value + 1);
            } else {
                toast.error(response?.message || 'Validation failed');
            }
        } catch {
            toast.error('Failed to validate results');
        }
    }

    if (loading) {
        return (
            <Card>
                <Card.Header>
                    <div className="placeholder-glow">
                        <span className="placeholder col-4"></span>
                    </div>
                </Card.Header>
                <Card.Body>
                    <div className="placeholder-glow">
                        <span className="placeholder col-3"></span>
                        <span className="placeholder col-5"></span>
                    </div>
                </Card.Body>
            </Card>
        )
    }

    if (!service) {
        return (
            <Alert variant="danger" className="d-flex justify-content-between align-items-center gap-2">
                <span>{loadError || 'Unable to load this test result.'}</span>
                <Button variant="outline-secondary" size="sm" onClick={() => router.push('/operations')}>Back to Operations</Button>
            </Alert>
        )
    }

    return (
        <div>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <Button variant="outline-secondary" size="sm" onClick={() => router.push(returnToRequests)}><ArrowLeft size={16} className="me-1" />Back to Requests</Button>
                <span className="text-capitalize">{service.result?.status || 'Pending'}</span>
                {service.result?.status === 'validated' && <Button variant="outline-secondary" size="sm" onClick={() => router.push(`/reports/service/${router.query.serviceid}`)}><Printer size={16} className="me-1" />View / Print Result</Button>}
            </div>
            <section className="border-bottom pb-3 mb-3" aria-label="Patient and request details">
                <div className="row g-2 small"><div className="col-sm-6"><strong>{[service.patient?.firstname, service.patient?.middlename, service.patient?.lastname].filter(Boolean).join(' ')}</strong><div>Patient Ref: {service.patient?.patientId || service.service?.patientId}</div><div>Age/Sex: {service.patient?.age} {service.patient?.ageType} ({service.patient?.gender})</div></div><div className="col-sm-6"><div>Lab Ref: {service.service?.billingId} / {router.query.serviceid}</div>{service.service?.createdAt && <div>Requested: {new Date(service.service.createdAt).toLocaleString()}</div>}</div></div>
            </section>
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
                onSaveAndReturn={data => handleSubmit(data, true)}
            />
            <ResultComments
                serviceId={router.query.serviceid as string}
                disabled={service.isNew}
                canDelete={canManageComments}
            />
        </div>
    )
}

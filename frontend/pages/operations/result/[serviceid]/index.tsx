'use client'

import React, { useEffect, useState } from 'react'
import { notFound } from 'next/navigation'
import { useRouter } from 'next/router'
import { customFetch, customPost, customPut } from '@/lib/api'
import { TestResultsForm } from '@/components/results/test-results-form'
import { TestCreationRule, TestResults } from '@/components/results/types'
import { Card } from 'react-bootstrap'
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
    testCreationRules: ResultItem[]
    hasDrugs?: boolean
    drugResults?: Record<string, string>
    servicePanelName: string
    drugs?: Array<{ drugId: string; name: string }>
    patient?: {
        age: number
        ageType: string
        gender: string
    }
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
    const [isCompleted, setIsCompleted] = useState<boolean>(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const employeeid = useApp().user?.employeeid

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

                if (response.isNew === false && response.result) {
                    setService({
                        isNew: response.isNew,
                        testId: response.testId,
                        hasDrugs: response.hasDrugs,
                        drugs: drugOptions,
                        drugResults: response.drugResults,
                        servicePanelName: response.servicePanelName,
                        result: response.result,
                        patient: response.patient,
                        testCreationRules: response.testCreationRules.map(rule => ({
                            id: rule.id,
                            name: rule.name,
                            value: rule.value,
                            hasUnits: rule.hasUnits,
                            units: rule.units,
                            plan: rule.plan,
                            textReference: rule.textReference,
                            upperLimit: rule.upperLimit,
                            lowerLimit: rule.lowerLimit,
                            options: rule.options
                        })),
                    })
                    setIsCompleted(response.result.status === 'completed');

                } else if (response.isNew === true && response.testCreationRules) {
                    setService({
                        isNew: response.isNew,
                        testId: response.testId,
                        hasDrugs: response.hasDrugs,
                        drugs: drugOptions,
                        drugResults: response.drugResults,
                        servicePanelName: response.servicePanelName,
                        patient: response.patient,
                        testCreationRules: response.testCreationRules.map(rule => ({
                            id: rule.id,
                            name: rule.name,
                            value: rule.value,
                            hasUnits: rule.hasUnits,
                            units: rule.units,
                            plan: rule.plan,
                            textReference: rule.textReference,
                            upperLimit: rule.upperLimit,
                            lowerLimit: rule.lowerLimit,
                            options: rule.options
                        })),
                    })
                } else {
                    notFound()
                }
            } catch {
                toast.error('Failed to load service data')
            } finally {
                setLoading(false)
            }
        }

        fetchService()
    }, [router.query.serviceid])

    const handleSubmit = async (data: TestResults) => {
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
                            if (result.plan !== 'drugSensitivity') return true
                            const value = (result.value || '').toLowerCase().trim()
                            return value === 'reactive' || value === 'sensitive'
                        })
                        .map(result => {
                            const baseFields = {
                                name: result.name,
                                value: result.value,
                                plan: result.plan,
                                ...(result.drugId ? { drugId: result.drugId } : {}),
                                ...(result.drugName ? { drugName: result.drugName } : {})
                            }

                            if (result.plan === 'limits') {
                                return {
                                    ...baseFields,
                                    upperLimit: result.upperLimit,
                                    lowerLimit: result.lowerLimit
                                }
                            }

                            if (result.plan === 'textReference') {
                                return {
                                    ...baseFields,
                                    textReference: result.textReference
                                }
                            }

                            if (result.plan === 'options') {
                                return {
                                    ...baseFields,
                                    options: result.options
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
                    window.location.reload()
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
                window.location.reload();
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

    if (!service?.testCreationRules) return null

    return (
        <div className="rounded">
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
                onSubmit={handleSubmit}
            />
        </div>
    )
}

'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import { Button } from 'react-bootstrap'
import { ArrowLeft, Download, Eye, EyeOff, Printer } from 'lucide-react'
import { customFetch } from '@/lib/api'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { resolveFontFamily, useLayoutPreference } from '@/hooks/useLayoutPreference'
import { mergeReportSettings, type ReportSettings } from '@/hooks/useReportSettings'
import { CombinedLaboratoryReport, LaboratoryReport } from './laboratory-report/laboratory-report'
import type { LaboratoryReportCompanyInfo, LaboratoryReportData } from './laboratory-report/types'
import { createLaboratoryReportPdf, downloadPdf, laboratoryReportFilename } from './laboratory-report/pdf'
import styles from './laboratory-report/laboratory-report.module.css'

interface ServiceInfo {
    id: number
    patientId: string
    billingId: string
    testId: string
    panelName?: string
    categoryName?: string
    createdAt: string
}

interface ReportResponse {
    service: ServiceInfo
    report?: LaboratoryReportData | null
    reportSettings?: Partial<ReportSettings> | null
}

interface FormalLabReportProps {
    serviceId?: string
    billingId?: string
    selectedServiceIds?: string[]
    /** Pass multiple service IDs directly (no billingId needed). Opens all on one report. */
    serviceIds?: string[]
}

interface BillingServicesResponse {
    data: ServiceInfo[]
    total: number
    page: number
    limit: number
}

export interface ReportReferenceItem {
    plan: string
    lowerLimit?: string | number | null
    upperLimit?: string | number | null
    lowerLimitMale?: string | number | null
    upperLimitMale?: string | number | null
    lowerLimitFemale?: string | number | null
    upperLimitFemale?: string | number | null
    lowerLimitChildren?: string | number | null
    upperLimitChildren?: string | number | null
    lowerLimitNeonates?: string | number | null
    upperLimitNeonates?: string | number | null
    options?: string
    textReference?: string
}

export interface ReportReferencePatient {
    age?: number
    ageType?: string
    gender?: string
}

type AgeGroup = 'male' | 'female' | 'children' | 'neonates'

function getAgeGroup(patient: ReportReferencePatient): AgeGroup {
    const ageTypeRaw = (patient.ageType || 'Yrs').toLowerCase()
    const age = patient.age ?? 0
    const gender = (patient.gender || '').toLowerCase()

    if (ageTypeRaw === 'days' && age <= 28) return 'neonates'
    if (ageTypeRaw === 'months' || (ageTypeRaw.startsWith('yr') && age < 18)) return 'children'
    if (gender === 'male' || gender === 'm') return 'male'
    return 'female'
}

function resolveReferenceLimits(
    result: ReportReferenceItem,
    ageGroup: AgeGroup
): { lower: string | number | null; upper: string | number | null } {
    if (result.plan !== 'limits') return { lower: null, upper: null }

    const pairs: Record<AgeGroup, { lower?: string | number | null; upper?: string | number | null }> = {
        male: { lower: result.lowerLimitMale, upper: result.upperLimitMale },
        female: { lower: result.lowerLimitFemale, upper: result.upperLimitFemale },
        children: { lower: result.lowerLimitChildren, upper: result.upperLimitChildren },
        neonates: { lower: result.lowerLimitNeonates, upper: result.upperLimitNeonates },
    }

    const specific = pairs[ageGroup]
    if (specific.lower || specific.upper) {
        return { lower: specific.lower ?? null, upper: specific.upper ?? null }
    }

    return { lower: result.lowerLimit ?? null, upper: result.upperLimit ?? null }
}

export function buildReferenceRange(result: ReportReferenceItem, patient: ReportReferencePatient): string {
    if ((result.plan || '').toLowerCase() === 'drugsensitivity') {
        return ''
    }

    if (result.plan === 'limits') {
        const { lower, upper } = resolveReferenceLimits(result, getAgeGroup(patient))
        if (String(lower ?? '').trim() !== '' || String(upper ?? '').trim() !== '') {
            return `${lower ?? ''}~${upper ?? ''}`
        }
    } else {
        const hasLimits =
            String(result.lowerLimit ?? '').trim() !== '' ||
            String(result.upperLimit ?? '').trim() !== ''
        if (hasLimits) {
            return `${result.lowerLimit ?? ''}~${result.upperLimit ?? ''}`
        }
    }

    if (result.plan === 'options' && result.options) {
        return result.options.split(',').map(option => option.trim()).join(' | ')
    }

    if (result.textReference) return result.textReference

    return ''
}

interface FacilityRecord {
    ID?: number
    FacilityName?: string
    Address?: string
    Street?: string
    Phone?: string
    Email?: string
    Website?: string
    AdditionalInfo?: string
    Image?: string
}

export function FormalLabReport({ serviceId, billingId, selectedServiceIds = [], serviceIds = [] }: FormalLabReportProps) {
    const router = useRouter()
    const { user, company } = useApp()
    const { settings: appearance } = useLayoutPreference(user?.employeeid)
    const [reports, setReports] = useState<ReportResponse[]>([])
    const [loading, setLoading] = useState(true)
    const [facilityFallback, setFacilityFallback] = useState<Partial<LaboratoryReportCompanyInfo> | null>(null)
    const [facilityLogoFallback, setFacilityLogoFallback] = useState<string>('')
    const [isExporting, setIsExporting] = useState(false)
    const [showPdfPreview, setShowPdfPreview] = useState(false)
    const [pdfPreview, setPdfPreview] = useState<{ url: string; filename: string } | null>(null)
    const [internallySelectedServiceIds, setInternallySelectedServiceIds] = useState<number[]>([])
    const reportContainerRef = useRef<HTMLDivElement | null>(null)

    useEffect(() => {
        if (reports.length > 0) {
            setInternallySelectedServiceIds(reports.map(report => report.service.id))
        }
    }, [reports])

    useEffect(() => {
        return () => {
            if (pdfPreview?.url) URL.revokeObjectURL(pdfPreview.url)
        }
    }, [pdfPreview])

    const toggleInternalSelect = (id: number) => {
        setInternallySelectedServiceIds(previous => (
            previous.includes(id)
                ? previous.filter(item => item !== id)
                : [...previous, id]
        ))
    }

    const toggleSelectAll = () => {
        if (internallySelectedServiceIds.length === reports.length) {
            setInternallySelectedServiceIds([])
        } else {
            setInternallySelectedServiceIds(reports.map(report => report.service.id))
        }
    }

    const serviceIdsKey = serviceIds.join(',')
    const selectedServiceIdsKey = selectedServiceIds.join(',')

    useEffect(() => {
        if (!serviceId && !billingId && serviceIdsKey === '') {
            setLoading(false)
            return
        }

        async function loadReport() {
            setLoading(true)
            setShowPdfPreview(false)
            try {
                const selectedIds = new Set(selectedServiceIdsKey.split(',').filter(Boolean))

                if (serviceIdsKey !== '') {
                    const ids = serviceIdsKey.split(',').filter(Boolean)
                    const reportResponses = await Promise.all(
                        ids.map(id => customFetch<ReportResponse>({ path: `/testresults/result/printout/detail/${id}` }))
                    )
                    setReports(reportResponses)
                    return
                }

                if (billingId) {
                    const servicesResponse = await customFetch<BillingServicesResponse>({
                        path: `/services/billing/${billingId}`,
                        params: { page: 1, limit: 200 },
                    })

                    const servicesToPrint = servicesResponse.data.filter(service => {
                        if (selectedIds.size === 0) return true
                        return selectedIds.has(String(service.id))
                    })

                    const reportResponses = await Promise.all(
                        servicesToPrint.map(service =>
                            customFetch<ReportResponse>({ path: `/testresults/result/printout/detail/${service.id}` })
                        )
                    )
                    setReports(reportResponses)
                    return
                }

                if (serviceId) {
                    const response = await customFetch<ReportResponse>({
                        path: `/testresults/result/printout/detail/${serviceId}`,
                    })
                    setReports([response])
                }
            } catch {
                toast.error('Failed to load report details')
                setReports([])
            } finally {
                setLoading(false)
            }
        }

        loadReport()
    }, [serviceId, billingId, serviceIdsKey, selectedServiceIdsKey])

    const validReports = reports.filter(
        report => report?.report && internallySelectedServiceIds.includes(report.service.id)
    )

    async function buildReportPdf(): Promise<{ blob: Blob; filename: string } | null> {
        const element = reportContainerRef.current?.querySelector<HTMLElement>('[data-laboratory-report]')
        if (!element) {
            toast.error('Select at least one test to generate PDF')
            return null
        }
        const blob = await createLaboratoryReportPdf([element])
        const primary = validReports[0]
        const filename = laboratoryReportFilename(
            primary.service.billingId,
            validReports.length === 1 ? primary.service.id : undefined
        )
        return { blob, filename }
    }

    async function handleDownloadPdf() {
        try {
            setIsExporting(true)
            const built = await buildReportPdf()
            if (!built) return
            downloadPdf(built.blob, built.filename)
        } catch (cause) {
            toast.error(cause instanceof Error ? cause.message : 'Failed to export report PDF')
        } finally {
            setIsExporting(false)
        }
    }

    async function handleTogglePdfPreview() {
        if (showPdfPreview) {
            setShowPdfPreview(false)
            return
        }
        try {
            setIsExporting(true)
            const built = await buildReportPdf()
            if (!built) return
            const url = URL.createObjectURL(built.blob)
            setPdfPreview(prev => {
                if (prev?.url) URL.revokeObjectURL(prev.url)
                return { url, filename: built.filename }
            })
            setShowPdfPreview(true)
        } catch (cause) {
            toast.error(cause instanceof Error ? cause.message : 'Failed to generate PDF preview')
        } finally {
            setIsExporting(false)
        }
    }

    const triggerPrint = () => {
        window.dispatchEvent(new Event('beforeprint'))
        window.setTimeout(() => window.print(), 60)
    }

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
                event.preventDefault()
                void handleDownloadPdf()
            }
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p') {
                event.preventDefault()
                triggerPrint()
            }
            if (event.key === 'Escape' && showPdfPreview) {
                event.preventDefault()
                setShowPdfPreview(false)
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    })

    useEffect(() => {
        if (reports.length === 0) return

        let mounted = true
        customFetch<{ data?: FacilityRecord[] }>({ path: '/facilities' })
            .then(response => {
                if (!mounted) return
                const first = response?.data?.[0]
                if (first) {
                    setFacilityFallback({
                        name: first.FacilityName || company || '',
                        address: first.Address || '',
                        street: first.Street || '',
                        phonenumber: first.Phone || '',
                        email: first.Email || '',
                        prNum: first.Email || '',
                        website: first.Website || '',
                        additionalInfo: first.AdditionalInfo || '',
                    })
                    if (first.Image) {
                        setFacilityLogoFallback(`/api/backend/facilities/images/${encodeURIComponent(first.Image)}`)
                    }
                } else if (company) {
                    setFacilityFallback({ name: company })
                }
            })
            .catch(() => {
                if (mounted && company) {
                    setFacilityFallback({ name: company })
                }
            })
        return () => { mounted = false }
    }, [company, reports.length])

    if (loading) {
        return <div className={styles.emptyState}>Loading report...</div>
    }

    if (reports.length === 0) {
        return <div className={styles.emptyState}>No report data available.</div>
    }

    const allSelected = reports.length > 0 && internallySelectedServiceIds.length === reports.length
    const isMulti = reports.length > 1
    const baseSettings = reports[0]?.report?.resultsettings ?? reports[0]?.reportSettings
    const appearanceReportFont = resolveFontFamily(appearance.reportFontFamily, true)
    const primarySettings: Partial<ReportSettings> | null | undefined = baseSettings
        ? {
            ...mergeReportSettings(baseSettings),
            fontfamily:
                !baseSettings.fontfamily || baseSettings.fontfamily === 'Lexend Deca, Helvetica, Arial, sans-serif'
                    ? appearanceReportFont
                    : baseSettings.fontfamily,
        }
        : baseSettings
    const fallbackCompanyInfo: Partial<LaboratoryReportCompanyInfo> | null =
        facilityFallback || (company ? { name: company } : null)

    return (
        <div>
            <div className={styles.toolbar}>
                <Button variant="outline-secondary" size="sm" onClick={() => router.back()} className="me-auto">
                    <ArrowLeft size={14} className="me-1" />
                    Back
                </Button>
                <Button variant="success" size="sm" onClick={triggerPrint} disabled={validReports.length === 0}>
                    <Printer size={14} className="me-1" />
                    Print Report
                </Button>
                <Button variant="outline-primary" size="sm" onClick={handleTogglePdfPreview} disabled={isExporting || validReports.length === 0}>
                    {showPdfPreview ? <EyeOff size={14} className="me-1" /> : <Eye size={14} className="me-1" />}
                    {showPdfPreview ? 'Back to Report' : 'PDF Preview'}
                </Button>
                <Button variant="primary" size="sm" onClick={handleDownloadPdf} disabled={isExporting || validReports.length === 0}>
                    <Download size={14} className="me-1" />
                    {isExporting ? 'Preparing PDF...' : 'Download PDF'}
                </Button>
            </div>

            {showPdfPreview && pdfPreview ? (
                <div className={styles.pdfPreviewFrame}>
                    <iframe
                        src={`${pdfPreview.url}#toolbar=1&navpanes=1&scrollbar=1`}
                        title="Laboratory Report PDF Preview"
                        style={{ width: '100%', height: '100%', border: 'none' }}
                    />
                </div>
            ) : isMulti ? (
                <div className={styles.multiLayout}>
                    <aside className={styles.multiSidebar}>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <h6 className="mb-0 fw-bold text-uppercase" style={{ fontSize: '0.8rem', letterSpacing: 1 }}>
                                Select Tests ({internallySelectedServiceIds.length}/{reports.length})
                            </h6>
                        </div>
                        <div className="d-flex flex-column gap-2 mb-3">
                            {reports.map(report => {
                                const isSelected = internallySelectedServiceIds.includes(report.service.id)
                                return (
                                    <label
                                        key={report.service.id}
                                        className={`d-flex align-items-center gap-2 px-2 py-2 rounded border ${isSelected ? 'border-primary bg-primary bg-opacity-10 fw-semibold' : 'border-secondary-subtle'}`}
                                        style={{ cursor: 'pointer', fontSize: '0.85rem' }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => toggleInternalSelect(report.service.id)}
                                            className="form-check-input mt-0"
                                            style={{ cursor: 'pointer' }}
                                        />
                                        <span>{report.service.panelName || report.service.testId}</span>
                                    </label>
                                )
                            })}
                        </div>
                        <div className="d-grid gap-2">
                            <Button variant="outline-primary" size="sm" onClick={toggleSelectAll}>
                                {allSelected ? 'Deselect All' : 'Select All'}
                            </Button>
                            <Button variant="success" size="sm" onClick={triggerPrint} disabled={validReports.length === 0}>
                                <Printer size={14} className="me-1" />
                                Print Combined
                            </Button>
                            <Button variant="primary" size="sm" onClick={handleDownloadPdf} disabled={isExporting || validReports.length === 0}>
                                <Download size={14} className="me-1" />
                                {isExporting ? 'Preparing PDF...' : 'Download PDF'}
                            </Button>
                        </div>
                        <div className={styles.shortcutCard}>
                            <div className={styles.shortcutCardTitle}>Keyboard Shortcuts</div>
                            <div className="d-flex flex-column gap-1">
                                <div><kbd>Ctrl+P</kbd> Print report</div>
                                <div><kbd>Ctrl+S</kbd> Download PDF</div>
                            </div>
                        </div>
                    </aside>

                    <div className={styles.reportWrapper} ref={reportContainerRef}>
                        {validReports.length === 0 ? (
                            <div className={styles.emptyState}>Select at least one test from the sidebar to preview the combined report.</div>
                        ) : (
                            <CombinedLaboratoryReport
                                reports={validReports.map(r => ({
                                    ...(r.report as LaboratoryReportData),
                                    logourl: r.report?.logourl || facilityLogoFallback || undefined,
                                }))}
                                settings={primarySettings}
                                fallbackCompanyInfo={fallbackCompanyInfo}
                            />
                        )}
                    </div>
                </div>
            ) : (
                <div className={styles.reportWrapper} ref={reportContainerRef}>
                    {validReports.length === 0 ? (
                        <div className={styles.emptyState}>No report data available.</div>
                    ) : (
                        <LaboratoryReport
                            data={{
                                ...(validReports[0].report as LaboratoryReportData),
                                logourl: validReports[0].report?.logourl || facilityLogoFallback || undefined,
                            }}
                            settings={primarySettings ?? validReports[0].report?.resultsettings ?? validReports[0].reportSettings}
                            fallbackCompanyInfo={fallbackCompanyInfo}
                        />
                    )}
                </div>
            )}
        </div>
    )
}

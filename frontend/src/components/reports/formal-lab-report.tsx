'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import { Button } from 'react-bootstrap'
import { ArrowLeft, Download, Eye, EyeOff, Printer } from 'lucide-react'
import { customFetch } from '@/lib/api'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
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
    AlternativeNumber?: string
    Email?: string
    Website?: string
    AdditionalInfo?: string
    Image?: string
}

export function FormalLabReport({ serviceId, billingId, selectedServiceIds = [], serviceIds = [] }: FormalLabReportProps) {
    const router = useRouter()
    const { company } = useApp()
    const [reports, setReports] = useState<ReportResponse[]>([])
    const [loading, setLoading] = useState(true)
    const [facilityFallback, setFacilityFallback] = useState<Partial<LaboratoryReportCompanyInfo> | null>(null)
    const [facilityLogoFallback, setFacilityLogoFallback] = useState<string>('')
    const [isExporting, setIsExporting] = useState(false)
    const [showPdfPreview, setShowPdfPreview] = useState(false)
    const [pdfPreview, setPdfPreview] = useState<{ url: string; filename: string } | null>(null)
    const [internallySelectedServiceIds, setInternallySelectedServiceIds] = useState<number[]>([])
    const reportContainerRef = useRef<HTMLDivElement | null>(null)
    const pdfIframeRef = useRef<HTMLIFrameElement | null>(null)

    useEffect(() => {
        if (!showPdfPreview) return
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => {
            document.body.style.overflow = prevOverflow
        }
    }, [showPdfPreview])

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
                        alternativenumber: first.AlternativeNumber || '',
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

    const isMulti = reports.length > 1
    const baseSettings = reports[0]?.report?.resultsettings ?? reports[0]?.reportSettings
    const primarySettings: Partial<ReportSettings> | null | undefined = baseSettings
        ? mergeReportSettings(baseSettings)
        : undefined
    const fallbackCompanyInfo: Partial<LaboratoryReportCompanyInfo> | null =
        facilityFallback || (company ? { name: company } : null)

    if (showPdfPreview && pdfPreview) {
        return (
            <div
                style={{
                    position: 'fixed',
                    inset: 0,
                    zIndex: 9999,
                    display: 'flex',
                    flexDirection: 'column',
                    background: '#525659',
                }}
            >
                <div
                    style={{
                        height: 52,
                        flexShrink: 0,
                        background: '#1f2937',
                        borderBottom: '1px solid #374151',
                        padding: '0 16px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                    }}
                >
                    <button
                        type="button"
                        onClick={() => setShowPdfPreview(false)}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            background: '#374151',
                            color: '#ffffff',
                            border: '1px solid #4b5563',
                            borderRadius: 4,
                            padding: '6px 14px',
                            fontWeight: 600,
                            fontSize: 13,
                            cursor: 'pointer',
                        }}
                    >
                        <ArrowLeft size={14} />
                        <span>Back to Report</span>
                    </button>
                    <div
                        style={{
                            color: '#d1d5db',
                            fontSize: 13,
                            fontWeight: 500,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {pdfPreview.filename}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button
                            type="button"
                            onClick={() => {
                                try {
                                    pdfIframeRef.current?.contentWindow?.focus()
                                    pdfIframeRef.current?.contentWindow?.print()
                                } catch {
                                    window.open(pdfPreview.url, '_blank', 'noopener,noreferrer')
                                }
                            }}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                background: '#28a745',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: 4,
                                padding: '6px 14px',
                                fontWeight: 600,
                                fontSize: 13,
                                cursor: 'pointer',
                            }}
                        >
                            <Printer size={14} />
                            <span>Print PDF</span>
                        </button>
                        <a
                            href={pdfPreview.url}
                            download={pdfPreview.filename}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                background: '#4169e1',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: 4,
                                padding: '6px 14px',
                                fontWeight: 600,
                                fontSize: 13,
                                textDecoration: 'none',
                            }}
                        >
                            <Download size={14} />
                            <span>Download PDF</span>
                        </a>
                    </div>
                </div>
                <div style={{ flex: 1, minHeight: 0, width: '100%', overflow: 'hidden' }}>
                    <iframe
                        ref={pdfIframeRef}
                        src={`${pdfPreview.url}#toolbar=1&navpanes=0&scrollbar=1&view=FitH`}
                        title="Laboratory Report PDF Preview"
                        style={{
                            width: '100%',
                            height: '100%',
                            border: 'none',
                            display: 'block',
                            background: '#525659',
                        }}
                        onLoad={event => {
                            try {
                                event.currentTarget.focus()
                                event.currentTarget.contentWindow?.focus()
                            } catch {
                                // ignore cross-context focus errors
                            }
                        }}
                    />
                </div>
            </div>
        )
    }

    if (isMulti) {
        return (
            <div className={styles.multiLayout}>
                <aside className={styles.multiSidebar}>
                    <button
                        type="button"
                        onClick={() => router.back()}
                        className={styles.sidebarBackButton}
                    >
                        <ArrowLeft size={14} />
                        <span>Back</span>
                    </button>
                    <h4 className={styles.sidebarHeading}>Select Tests</h4>
                    <div className={styles.sidebarTestList}>
                        {reports.map(report => {
                            const isSelected = internallySelectedServiceIds.includes(report.service.id)
                            return (
                                <label
                                    key={report.service.id}
                                    className={[
                                        styles.sidebarTestItem,
                                        isSelected ? styles.sidebarTestItemSelected : '',
                                    ].filter(Boolean).join(' ')}
                                >
                                    <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={() => toggleInternalSelect(report.service.id)}
                                        style={{ cursor: 'pointer' }}
                                    />
                                    <span>{report.service.panelName || report.service.testId}</span>
                                </label>
                            )
                        })}
                    </div>
                    <div className={styles.sidebarActions}>
                        <button
                            type="button"
                            onClick={() => setInternallySelectedServiceIds(reports.map(report => report.service.id))}
                            className={styles.sidebarSelectAllBtn}
                        >
                            Select All
                        </button>
                        <button
                            type="button"
                            onClick={() => setInternallySelectedServiceIds([])}
                            className={styles.sidebarDeselectAllBtn}
                        >
                            Deselect All
                        </button>
                        <button
                            type="button"
                            onClick={triggerPrint}
                            disabled={validReports.length === 0}
                            className={styles.sidebarPrintBtn}
                        >
                            Print
                        </button>
                        <button
                            type="button"
                            onClick={handleTogglePdfPreview}
                            disabled={isExporting || validReports.length === 0}
                            className={styles.sidebarPdfBtn}
                        >
                            {isExporting ? 'Generating PDF...' : 'PDF PRINTING'}
                        </button>
                        <div className={styles.shortcutCard}>
                            <div className={styles.shortcutCardTitle}>Keyboard Shortcuts:</div>
                            <div className="d-flex flex-column gap-1">
                                <div><kbd>Ctrl+P</kbd> Print report</div>
                                <div><kbd>Ctrl+S</kbd> Download PDF</div>
                            </div>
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
        )
    }

    return (
        <div style={{ background: '#ffffff', minHeight: '100vh' }}>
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
        </div>
    )
}

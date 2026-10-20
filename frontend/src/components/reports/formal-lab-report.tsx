'use client'

import { Fragment, useEffect, useState } from 'react'
import { Button, Form } from 'react-bootstrap'
import { Printer } from 'lucide-react'
import { customFetch } from '@/lib/api'
import { toast } from 'sonner'
import styles from './formal-lab-report.module.css'

const FONT_OPTIONS = [
    { name: 'Times New Roman', value: '"Times New Roman", Times, serif' },
    { name: 'Arial', value: 'Arial, sans-serif' },
    { name: 'Calibri', value: 'Calibri, sans-serif' },
    { name: 'Verdana', value: 'Verdana, sans-serif' },
    { name: 'Candara', value: "'Candara', Calibri, Segoe, 'Segoe UI', Optima, Arial, sans-serif" },
]

const LOCAL_STORAGE_KEY = 'formal-lab-report-font-family'

interface ResultItem {
    id?: number
    name: string
    plan: string
    value?: string | null
    units?: string
    options?: string
    textReference?: string
    hasUnits?: boolean
    upperLimit?: string | number | null
    lowerLimit?: string | number | null
    upperLimitMale?: string | null
    lowerLimitMale?: string | null
    upperLimitFemale?: string | null
    lowerLimitFemale?: string | null
    upperLimitChildren?: string | null
    lowerLimitChildren?: string | null
    upperLimitNeonates?: string | null
    lowerLimitNeonates?: string | null
    categoryid?: number | string | null
    categoryName?: string | null
    comment?: string | null
    ordering?: number
}

interface FacilityInfo {
    FacilityName: string
    Address: string
    Phone: string
    Email: string
    Website?: string
    Image?: string
    AdditionalInfo?: string
}

interface PatientInfo {
    id: number
    patientId: string
    firstname: string
    lastname: string
    middlename?: string
    dateOfBirth?: string
    age?: number
    ageType?: string
    gender?: string
    mobile?: string
    email?: string
    patientOrganization?: string
    refered?: string
    contactBelongsTo?: string
    designation?: string
}

interface ServiceInfo {
    id: number
    patientId: string
    billingId: string
    testId: string
    refererType?: string
    panelName?: string
    categoryName?: string
    createdAt: string
    time?: string
    refunded?: boolean
}

interface ResultInfo {
    id: number
    serviceId: number
    testId: string
    patientId: string
    year: number
    month: number
    day: number
    results: ResultItem[] | string
    status: string
    resultEntryBy: number
    validatedBy: number | null
    validatedAt: string | null
    createdAt: string
    updatedAt: string
    comments?: string | null
}

interface StaffInfo {
    name?: string
    phone?: string
    role?: string
}

interface CategoryInfo {
    id: number
    category: string
    description?: string
}

interface ReportResponse {
    service: ServiceInfo
    result: ResultInfo
    patient: PatientInfo
    facility: FacilityInfo | null
    entryUser?: StaffInfo | null
    validationUser?: StaffInfo | null
    category?: CategoryInfo | null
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

type GroupedResults = Array<{ category: string; items: ResultItem[] }>

function groupByCategory(items: ResultItem[]): GroupedResults {
    const groups: GroupedResults = []
    const seen = new Map<string, ResultItem[]>()
    const sorted = [...items].sort((a, b) => (a.ordering ?? 0) - (b.ordering ?? 0))

    for (const item of sorted) {
        const cat = item.categoryName?.trim() || ''
        if (!seen.has(cat)) {
            seen.set(cat, [])
            groups.push({ category: cat, items: seen.get(cat)! })
        }
        seen.get(cat)!.push(item)
    }

    return groups
}

function normalizeResultItems(results: ResultInfo['results']): ResultItem[] {
    const normalize = (items: ResultItem[]): ResultItem[] => {
        return items.filter((item) => {
            if ((item.plan || '').toLowerCase() !== 'drugsensitivity') return true
            const value = (item.value || '').toString().toLowerCase().trim()
            return value === 'reactive' || value === 'sensitive'
        })
    }

    if (Array.isArray(results)) return normalize(results)
    if (typeof results === 'string') {
        try {
            const parsed = JSON.parse(results)
            return Array.isArray(parsed) ? normalize(parsed) : []
        } catch {
            return []
        }
    }
    return []
}

function extractNumeric(val?: string | number | null): number {
    if (val === null || val === undefined) return Number.NaN
    return Number.parseFloat(String(val).trim().replace(/^[><=]+/, ''))
}

type AgeGroup = 'male' | 'female' | 'children' | 'neonates'

function getAgeGroup(patient: PatientInfo): AgeGroup {
    const ageTypeRaw = (patient.ageType || 'Yrs').toLowerCase()
    const age = patient.age ?? 0
    const gender = (patient.gender || '').toLowerCase()

    if (ageTypeRaw === 'days' && age <= 28) return 'neonates'
    if (ageTypeRaw === 'months' || (ageTypeRaw.startsWith('yr') && age < 18)) return 'children'
    if (gender === 'male' || gender === 'm') return 'male'
    return 'female'
}

function resolveReferenceLimits(
    result: ResultItem,
    ageGroup: AgeGroup
): { lower: string | number | null; upper: string | number | null } {
    if (result.plan !== 'limits') return { lower: null, upper: null }

    const pairs: Record<AgeGroup, { lower?: string | null; upper?: string | null }> = {
        male: { lower: result.lowerLimitMale, upper: result.upperLimitMale },
        female: { lower: result.lowerLimitFemale, upper: result.upperLimitFemale },
        children: { lower: result.lowerLimitChildren, upper: result.upperLimitChildren },
        neonates: { lower: result.lowerLimitNeonates, upper: result.upperLimitNeonates },
    }

    const specific = pairs[ageGroup]
    if (specific.lower || specific.upper) {
        return { lower: specific.lower ?? null, upper: specific.upper ?? null }
    }

    // Fallback to general limits
    return { lower: result.lowerLimit ?? null, upper: result.upperLimit ?? null }
}

function buildFlag(result: ResultItem, patient: PatientInfo): string {
    const plans = ['limits', 'greaterLess', 'greaterLessEqualTo']
    if (!plans.includes(result.plan)) return ''

    const current = extractNumeric(result.value)
    if (Number.isNaN(current)) return ''

    let lower: string | number | null
    let upper: string | number | null

    if (result.plan === 'limits') {
        const resolved = resolveReferenceLimits(result, getAgeGroup(patient))
        lower = resolved.lower
        upper = resolved.upper
    } else {
        lower = result.lowerLimit ?? null
        upper = result.upperLimit ?? null
    }

    if (!Number.isNaN(extractNumeric(upper)) && current > extractNumeric(upper)) return 'H'
    if (!Number.isNaN(extractNumeric(lower)) && current < extractNumeric(lower)) return 'L'
    return ''
}

function buildReferenceRange(result: ResultItem, patient: PatientInfo): string {
    if ((result.plan || '').toLowerCase() === 'drugsensitivity') {
        return ''
    }

    if (result.plan === 'limits') {
        const { lower, upper } = resolveReferenceLimits(result, getAgeGroup(patient))
        if (lower !== null || upper !== null) {
            return `${lower ?? ''}~${upper ?? ''}`
        }
    } else {
        const hasLimits =
            (result.lowerLimit !== undefined && result.lowerLimit !== null) ||
            (result.upperLimit !== undefined && result.upperLimit !== null)
        if (hasLimits) {
            return `${result.lowerLimit ?? ''}~${result.upperLimit ?? ''}`
        }
    }

    if (result.plan === 'options' && result.options) {
        return result.options.split(',').map(o => o.trim()).join(' | ')
    }

    if (result.textReference) return result.textReference

    return ''
}

function buildUnit(result: ResultItem): string {
    if (result.units) return result.units
    if (result.plan === 'unit' && result.textReference) return result.textReference
    return ''
}

function buildPatientName(patient: PatientInfo): string {
    return [patient.firstname, patient.middlename, patient.lastname].filter(Boolean).join(' ') || 'N/A'
}

function buildAge(patient: PatientInfo): string {
    return `${patient.age} ${patient.ageType || 'Yrs'}`
}

export function FormalLabReport({ serviceId, billingId, selectedServiceIds = [], serviceIds = [] }: FormalLabReportProps) {
    const [reports, setReports] = useState<ReportResponse[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedFont, setSelectedFont] = useState<string>(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem(LOCAL_STORAGE_KEY) || FONT_OPTIONS[0].value
        }
        return FONT_OPTIONS[0].value
    })
    const [internallySelectedServiceIds, setInternallySelectedServiceIds] = useState<number[]>([])

    // Initialize internal selection when reports load
    useEffect(() => {
        if (reports.length > 0) {
            setInternallySelectedServiceIds(reports.map(r => r.service.id))
        }
    }, [reports])

    const toggleInternalSelect = (serviceId: number) => {
        setInternallySelectedServiceIds(prev => {
            if (prev.includes(serviceId)) {
                return prev.filter(id => id !== serviceId)
            } else {
                return [...prev, serviceId]
            }
        })
    }

    const toggleSelectAll = () => {
        if (internallySelectedServiceIds.length === reports.length) {
            setInternallySelectedServiceIds([])
        } else {
            setInternallySelectedServiceIds(reports.map(r => r.service.id))
        }
    }

    // Stable string keys to avoid infinite re-renders from array prop references changing each render
    const serviceIdsKey = serviceIds.join(',')
    const selectedServiceIdsKey = selectedServiceIds.join(',')

    useEffect(() => {
        if (!serviceId && !billingId && serviceIdsKey === '') {
            setLoading(false)
            return
        }

        async function loadReport() {
            setLoading(true)
            try {
                const selectedIds = new Set(selectedServiceIdsKey.split(',').filter(Boolean))

                // Multi-service direct fetch (no billingId required)
                if (serviceIdsKey !== '') {
                    const ids = serviceIdsKey.split(',').filter(Boolean)
                    const reportResponses = await Promise.all(
                        ids.map((id) =>
                            customFetch<ReportResponse>({
                                path: `/testresults/result/printout/detail/${id}`,
                            })
                        )
                    )
                    setReports(reportResponses)
                    return
                }

                if (billingId) {
                    const servicesResponse = await customFetch<BillingServicesResponse>({
                        path: `/services/billing/${billingId}`,
                        params: { page: 1, limit: 200 },
                    })

                    const servicesToPrint = servicesResponse.data.filter((service) => {
                        if (selectedIds.size === 0) return true
                        return selectedIds.has(String(service.id))
                    })

                    const reportResponses = await Promise.all(
                        servicesToPrint.map((service) =>
                            customFetch<ReportResponse>({
                                path: `/testresults/result/printout/detail/${service.id}`,
                            })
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

    // Save font preference to localStorage
    useEffect(() => {
        if (typeof window !== 'undefined') {
            localStorage.setItem(LOCAL_STORAGE_KEY, selectedFont)
        }
    }, [selectedFont])

    if (loading) {
        return <div className={styles.emptyState}>Loading report...</div>
    }

    const validReports = reports.filter(
        (r) => r?.result && r.patient && r.service && internallySelectedServiceIds.includes(r.service.id)
    )

    if (validReports.length === 0) {
        return <div className={styles.emptyState}>No report data available.</div>
    }

    const primary = validReports[0]
    const facility: FacilityInfo = primary.facility ?? {
        FacilityName: 'Laboratory',
        Address: '',
        Phone: '',
        Email: '',
        Website: '',
        Image: '',
        AdditionalInfo: '',
    }
    const logoUrl = facility.Image
        ? `/api/backend/facilities/images/${encodeURIComponent(facility.Image)}`
        : ''

    const patientName = buildPatientName(primary.patient)
    const ageGender = `${buildAge(primary.patient)} (${primary.patient.gender || 'N/A'})`
    const patientIdBillId = `${primary.patient.patientId} (${primary.service.billingId})`
    const reportDate = new Date().toLocaleString()

    const allSelected = reports.length > 0 && internallySelectedServiceIds.length === reports.length

    return (
        <div className={styles.page} style={{ fontFamily: selectedFont }}>
            {/* Print toolbar */}
            <div className={styles.toolbar}>
                <Form.Select
                    size="sm"
                    className="me-2"
                    style={{ width: '180px' }}
                    value={selectedFont}
                    onChange={(e) => setSelectedFont(e.target.value)}
                >
                    {FONT_OPTIONS.map((font) => (
                        <option key={font.value} value={font.value}>
                            {font.name}
                        </option>
                    ))}
                </Form.Select>

                <Button variant="outline-secondary" size="sm" onClick={() => window.print()}>
                    <Printer size={14} className="me-1" />
                    Print
                </Button>
            </div>

            {/* Test selection UI (only show when there are multiple tests) */}
            {reports.length > 1 && (
                <div className={`card mb-3 test-selection-panel ${styles.testSelectionPanel}`} style={{ maxWidth: '1050px', margin: '0 auto' }}>
                    <div className="card-body p-3">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <h6 className="mb-0 fw-bold text-uppercase" style={{ fontSize: '0.8rem', letterSpacing: 1 }}>
                                Select Tests to Print ({internallySelectedServiceIds.length}/{reports.length})
                            </h6>
                            <Button
                                variant="outline-secondary"
                                size="sm"
                                onClick={toggleSelectAll}
                            >
                                {allSelected ? 'Deselect All' : 'Select All'}
                            </Button>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                            {reports.map((report) => {
                                const isSelected = internallySelectedServiceIds.includes(report.service.id);
                                return (
                                    <div
                                        key={report.service.id}
                                        className={`d-flex align-items-center gap-2 px-2 py-1 rounded border ${
                                            isSelected ? 'border-primary bg-primary bg-opacity-10' : 'border-secondary'
                                        }`}
                                        style={{ cursor: 'pointer', fontSize: '0.85rem' }}
                                        onClick={() => toggleInternalSelect(report.service.id)}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={(e) => e.stopPropagation()}
                                            className="form-check-input"
                                            style={{ cursor: 'pointer' }}
                                        />
                                        <span>{report.service.panelName || report.service.testId}</span>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
            )}

            <div className={styles.result}>
                {/* ── SECTION 1: Company header ── */}
                <section>
                    <div className={styles.companyInfo}>
                        <div className={styles.logoBox}>
                            {logoUrl ? (
                                <img
                                    src={logoUrl}
                                    alt={facility.FacilityName}
                                    className={styles.logo}
                                    crossOrigin="anonymous"
                                />
                            ) : (
                                <div className={styles.logoFallback}>
                                    {facility.FacilityName}
                                </div>
                            )}
                        </div>
                        <div className={styles.companyText}>
                            <div className={styles.companyName}>{facility.FacilityName}</div>
                            {facility.AdditionalInfo && (
                                <div className={styles.companyAddress}>{facility.AdditionalInfo}</div>
                            )}
                            <div className={styles.companyAddress}>{facility.Address}</div>
                            <div className={styles.companyContact}>
                                Tel: {facility.Phone || 'N/A'} &nbsp;|&nbsp; Email: {facility.Email || 'N/A'}
                                {facility.Website && <span> &nbsp;|&nbsp; {facility.Website}</span>}
                            </div>
                        </div>
                    </div>
                </section>

                {/* ── Report title bar ── */}
                <div className={styles.reportTitleBar}>
                    MEDICAL LABORATORY REPORT
                </div>

                {/* ── SECTION 2: Patient information ── */}
                <section>
                    <div className={styles.patientSection}>
                        <h6 className={styles.sectionHeader}>Personal Information</h6>
                        <div className={styles.patientGrid}>
                            <div>
                                <div className={styles.infoPair}>
                                    <span className={styles.infoLabel}>Full Name:</span>
                                    <span className={styles.infoValue}>{patientName}</span>
                                </div>
                                <div className={styles.infoPair}>
                                    <span className={styles.infoLabel}>Age (Gender):</span>
                                    <span className={styles.infoValue}>{ageGender}</span>
                                </div>
                            </div>
                            <div>
                                <div className={styles.infoPair}>
                                    <span className={styles.infoLabel}>Patient ID / Bill ID:</span>
                                    <span className={styles.infoValue}>{patientIdBillId}</span>
                                </div>
                                <div className={styles.infoPair}>
                                    <span className={styles.infoLabel}>Report Date:</span>
                                    <span className={styles.infoValue}>{reportDate}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ── SECTION 3: Result panels ── */}
                {validReports.map((report, reportIndex) => {
                    const resultItems = normalizeResultItems(report.result.results)
                    const grouped = groupByCategory(resultItems)
                    const panelName = report.service.panelName || report.result.testId || 'Laboratory Result'
                    const panelComments = report.result.comments
                    const entryUser = report.entryUser
                    const validationUser = report.validationUser
                    const reportedAt = report.result.validatedAt || report.result.updatedAt || report.result.createdAt

                    return (
                        <section key={`panel-${report.service.id}-${reportIndex}`} className={styles.panelBlock}>
                            {/* Test name banner */}
                            <h5 className={styles.testNameBand}>{panelName}</h5>

                            {/* Results table */}
                            <table className={styles.resultsTable}>
                                <thead>
                                    <tr>
                                        <th style={{ width: '45%' }}>Investigation</th>
                                        <th style={{ width: '20%' }}>Observed Value</th>
                                        <th style={{ width: '10%' }}>Units</th>
                                        <th style={{ width: '20%' }}>Range</th>
                                        <th style={{ width: '5%' }}>Flag</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {resultItems.length === 0 && (
                                        <tr>
                                            <td colSpan={5}>No result items available.</td>
                                        </tr>
                                    )}
                                    {grouped.map(({ category, items }, groupIdx) => (
                                        <Fragment key={`g-${reportIndex}-${groupIdx}`}>
                                            {category ? (
                                                <tr className={styles.categoryRow}>
                                                    <td colSpan={5}>{category}</td>
                                                </tr>
                                            ) : null}
                                            {items.map((result, idx) => {
                                                const flag = buildFlag(result, report.patient)
                                                const isHigh = flag === 'H'
                                                const isLow = flag === 'L'
                                                return (
                                                    <tr key={result.id ?? `r-${reportIndex}-${groupIdx}-${idx}`}>
                                                        <td style={{ width: '45%' }}>
                                                            {result.name}
                                                        </td>
                                                        <td
                                                            style={{ width: '20%' }}
                                                            className={isHigh ? styles.valueHigh : isLow ? styles.valueLow : undefined}
                                                        >
                                                            {(result.plan || '').toLowerCase() === 'drugsensitivity' && result.value
                                                                ? result.value.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
                                                                : result.value ?? ''}
                                                        </td>
                                                        <td style={{ width: '10%' }}>
                                                            {buildUnit(result)}
                                                        </td>
                                                        <td style={{ width: '20%' }}>
                                                            {result.plan === 'options' ? '' : buildReferenceRange(result, report.patient)}
                                                        </td>
                                                        <td
                                                            style={{ width: '5%' }}
                                                            className={isHigh ? styles.flagHigh : isLow ? styles.flagLow : undefined}
                                                        >
                                                            {flag}
                                                        </td>
                                                    </tr>
                                                )
                                            })}
                                        </Fragment>
                                    ))}
                                </tbody>
                            </table>

                            {/* Comments */}
                            {panelComments && panelComments.trim().length > 0 && (
                                <div className={styles.commentsBlock}>
                                    <div className={styles.commentsLabel}>Comments</div>
                                    <div dangerouslySetInnerHTML={{ __html: panelComments }} />
                                </div>
                            )}

                            {/* Entry scientist */}
                            <div className={styles.entrySection}>
                                {entryUser?.name && validationUser?.name && entryUser.name === validationUser.name ? (
                                    <div className={styles.entryRow}>
                                        <span>Result Entered & Validated By:</span>
                                        <span>{entryUser.name}{entryUser.role ? ` (${entryUser.role})` : ''}</span>
                                        <span>{reportedAt ? new Date(reportedAt).toLocaleString() : ''}</span>
                                    </div>
                                ) : (
                                    <>
                                        {entryUser?.name && (
                                            <div className={styles.entryRow}>
                                                <span>Result Entry By:</span>
                                                <span>{entryUser.name}{entryUser.role ? ` (${entryUser.role})` : ''}</span>
                                                <span>{reportedAt ? new Date(reportedAt).toLocaleString() : ''}</span>
                                            </div>
                                        )}
                                        {validationUser?.name && (
                                            <div className={styles.entryRow}>
                                                <span>Validated By:</span>
                                                <span>{validationUser.name}{validationUser.role ? ` (${validationUser.role})` : ''}</span>
                                                <span>{reportedAt ? new Date(reportedAt).toLocaleString() : ''}</span>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </section>
                    )
                })}

                {/* ── SECTION 4: End of report ── */}
                <section>
                    <span className={styles.endOfReport}>****** End of Report ******</span>
                </section>
            </div>

            {/* ── Developer info footer ── */}
            <footer className={styles.versionFooter}>
                Software by leonides intell,PLS v0.0.1 copyright @{new Date().getFullYear()}. Tell: 0249434803 || 0595964565
            </footer>
        </div>
    )
}

'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import { toast } from 'sonner'
import { ArrowLeft, Printer } from 'lucide-react'
import { customFetch } from '@/lib/api'
import { useApp } from '@/context/AppContext'
import { getReceiptPreferences } from '@/lib/receipt-preferences'
import { currencyFormatter } from '@/lib/utility'
import styles from './[billingId].module.css'

interface FacilityInfo {
    id?: number
    facilityName: string
    address: string
    phone: string
    email?: string
    website?: string
    image?: string
}

interface ClientInfo {
    id: number
    patientId: string
    firstname: string
    lastname: string
    middlename?: string
    mobile?: string
}

interface ServiceInfo {
    id: number
    testId: string
    price: number
    panelName?: string
    refererType?: string
    createdAt?: string
}

interface BillingDetail {
    id: number
    billingId: string
    patientId: string
    totalPaid: number
    totalPayable: number
    totalDiscount: number
    totalRefunded: number
    billingDate: string
    createdAt: string
    updatedAt: string
    client?: ClientInfo
    services?: ServiceInfo[]
}

interface FacilityResponse {
    data: Array<{
        ID?: number
        IDString?: string
        FacilityName?: string
        Address?: string
        Phone?: string
        Email?: string
        Website?: string
        Image?: string
    }>
}

interface PaymentHistoryEntry {
    id: number
    transactionType: string
    amount: number
    transactionCode?: string
    paymentModeRef?: {
        name: string
    }
    createdAt: string
}

interface PaymentStatusResponse {
    payments: PaymentHistoryEntry[]
    paymentStatus: {
        totalPayable: number
        totalPaid: number
        remainingAmount: number
        isFullyPaid: boolean
    }
}

type PrintMode = 'thermal' | 'a4'

function formatDateTime(value?: string) {
    if (!value) return 'N/A'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'N/A'
    return date.toLocaleString('en-GH')
}

function buildPatientName(client?: ClientInfo) {
    if (!client) return 'Walk-in Client'
    return [client.firstname, client.middlename, client.lastname].filter(Boolean).join(' ')
}

export default function ReceiptPrintPage() {
    const router = useRouter()
    const { user } = useApp()
    const billingId = Array.isArray(router.query.billingId) ? router.query.billingId[0] : router.query.billingId
    const modeQuery = Array.isArray(router.query.mode) ? router.query.mode[0] : router.query.mode
    const autoPrintQuery = Array.isArray(router.query.autoprint) ? router.query.autoprint[0] : router.query.autoprint

    const [mode, setMode] = useState<PrintMode>('thermal')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [billing, setBilling] = useState<BillingDetail | null>(null)
    const [facility, setFacility] = useState<FacilityInfo | null>(null)
    const [payments, setPayments] = useState<PaymentHistoryEntry[]>([])
    const [remainingAmount, setRemainingAmount] = useState(0)
    const [printing, setPrinting] = useState(false)
    const [printHtml, setPrintHtml] = useState<string | null>(null)

    const receiptRef = useRef<HTMLElement>(null)
    const frameRef = useRef<HTMLIFrameElement>(null)

    useEffect(() => {
        if (modeQuery === 'thermal' || modeQuery === 'a4') {
            setMode(modeQuery)
        }
    }, [modeQuery])

    useEffect(() => {
        async function loadReceipt() {
            try {
                if (!billingId) return
                setLoading(true)

                const [billingResponse, facilityResponse, paymentsResponse] = await Promise.all([
                    customFetch<BillingDetail>({
                        path: `/billings/billing/${billingId}`,
                        params: { status: 'full' },
                    }),
                    customFetch<FacilityResponse>({
                        path: '/facilities',
                    }),
                    customFetch<PaymentStatusResponse>({
                        path: `/payment-history/billing/${billingId}`,
                        params: { determine: 'true' },
                    }),
                ])

                setBilling(billingResponse)

                const facilityItem = facilityResponse?.data?.[0]
                if (facilityItem) {
                    setFacility({
                        id: facilityItem.ID,
                        facilityName: facilityItem.FacilityName || 'Laboratory',
                        address: facilityItem.Address || '',
                        phone: facilityItem.Phone || '',
                        email: facilityItem.Email || '',
                        website: facilityItem.Website || '',
                        image: facilityItem.Image || '',
                    })
                }

                setPayments(paymentsResponse?.payments || [])
                setRemainingAmount(paymentsResponse?.paymentStatus?.remainingAmount || 0)
            } catch (receiptError) {
                setError('Failed to load receipt details')
                toast.error('Failed to load receipt details')
                console.error(receiptError)
            } finally {
                setLoading(false)
            }
        }

        void loadReceipt()
    }, [billingId])

    const triggerPrint = () => {
        if (!receiptRef.current || printing) return
        setPrinting(true)
        const thermal = mode === 'thermal'
        setPrintHtml(`<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${billing?.billingId || ''}</title><style>
            @page{size:${thermal ? '80mm auto' : 'A4'};margin:${thermal ? '4mm' : '12mm'}}
            body{margin:0;color:#111;background:white;font:${thermal ? '12px/1.4' : '14px/1.5'} Arial,sans-serif}
            article{max-width:${thermal ? '72mm' : '185mm'};margin:auto;overflow-wrap:anywhere}
            header{text-align:center;padding:6px 0}
            header img{max-width:105px;max-height:45px;object-fit:contain;margin-bottom:4px}
            h2{font:700 17px/1.3 Arial,sans-serif;margin:6px 0}
            h3{font:700 13px/1.4 Arial,sans-serif;margin:10px 0 0}
            p{margin:3px 0}
            section,footer,table{border-top:1px dashed #888;padding:9px 0}
            dl div,li{display:flex;justify-content:space-between;gap:12px;padding:6px 0}
            dt,dd{margin:0}
            ul{list-style:none;padding:0;margin:0}
            li>span{display:grid;gap:3px}
            small{font-size:11px;color:#555}
            strong{font-weight:700}
            li,tr{break-inside:avoid}
            table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:11px}
            th,td{text-align:right;vertical-align:top;padding:5px 2px;overflow-wrap:anywhere}
            th:first-child,td:first-child{text-align:left;width:44%}
            th:nth-child(2){width:10%}
            th:nth-child(3),th:nth-child(4){width:23%}
            .${styles.totals} p,section>p:has(>span),section>p:has(>strong+strong){display:flex;justify-content:space-between;gap:10px}
            footer{text-align:center;font-size:11px;margin-top:8px}
        </style></head><body>${receiptRef.current.outerHTML}</body></html>`)
    }

    useEffect(() => {
        if (!loading && billing && autoPrintQuery === '1' && getReceiptPreferences().autoPrintAfterBilling) {
            triggerPrint()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading, billing, autoPrintQuery])

    const readyToPrint = async () => {
        const printWindow = frameRef.current?.contentWindow
        if (!printWindow) return
        await Promise.all(
            Array.from(printWindow.document.images).map(img => img.decode?.().catch(() => {}))
        )
        printWindow.onafterprint = () => {
            setPrinting(false)
            setPrintHtml(null)
        }
        try {
            printWindow.focus()
            printWindow.print()
        } catch {
            setPrinting(false)
            setPrintHtml(null)
            window.print()
        }
    }

    const paymentMethodsLabel = useMemo(() => {
        const names = Array.from(
            new Set(payments.map(p => p.paymentModeRef?.name || p.transactionType).filter(Boolean))
        )
        return names.join(', ')
    }, [payments])

    if (loading) {
        return <div className={styles.loadingState}>Loading the saved receipt…</div>
    }

    if (error || !billing) {
        return (
            <div className={styles.errorState}>
                <p className="mb-3">{error || 'Receipt not found'}</p>
                <button type="button" className={styles.secondaryBtn} onClick={() => router.back()}>
                    Go Back
                </button>
            </div>
        )
    }

    const services = billing.services || []
    const patientName = buildPatientName(billing.client)
    const facilityName = facility?.facilityName || 'Prime Laboratory'
    const logoUrl = facility?.image ? `/api/backend/facilities/images/${encodeURIComponent(facility.image)}` : ''
    const totalPayable = Number(billing.totalPayable || 0)
    const totalPaid = Number(billing.totalPaid || 0)
    const discount = Number(billing.totalDiscount || 0)
    const refunded = Number(billing.totalRefunded || 0)
    const outstanding = Math.max(remainingAmount, 0)
    const money = (v: number) => v.toFixed(2)

    return (
        <div className={styles.receiptWorkspace}>
            <aside className={`${styles.receiptActions} d-print-none`} aria-label="Receipt printing">
                <button
                    type="button"
                    className={styles.backBtn}
                    onClick={() => router.back()}
                >
                    <ArrowLeft size={14} /> Back
                </button>

                <h2>Receipt &amp; printing</h2>
                <p>The receipt below uses the saved transaction. Select your paper format, then print.</p>

                <div className={styles.paymentTypes} role="group" aria-label="Receipt format">
                    <button
                        type="button"
                        aria-pressed={mode === 'thermal'}
                        onClick={() => setMode('thermal')}
                    >
                        <strong>POS receipt</strong>
                        <span>80 mm thermal paper</span>
                    </button>
                    <button
                        type="button"
                        aria-pressed={mode === 'a4'}
                        onClick={() => setMode('a4')}
                    >
                        <strong>A4 receipt</strong>
                        <span>Full-page paper</span>
                    </button>
                </div>

                <button
                    type="button"
                    className={styles.primaryBtn}
                    disabled={printing}
                    onClick={triggerPrint}
                >
                    <Printer size={15} />
                    {printing ? 'Preparing print…' : 'Print receipt'}
                </button>
            </aside>

            <section className={styles.receiptPreview} aria-label="Receipt preview">
                {mode === 'thermal' ? (
                    /* Lobnos LabThermalReceipt */
                    <article ref={receiptRef} className={styles.thermalReceipt} aria-label="Thermal receipt preview">
                        <header>
                            {logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={logoUrl} alt="Company logo" onError={e => { e.currentTarget.style.display = 'none' }} />
                            ) : null}
                            <h2>{facilityName}</h2>
                            {facility?.address ? <p>{facility.address}</p> : null}
                            {facility?.phone ? <p>Tel: {facility.phone}</p> : null}
                            {facility?.email ? <p>{facility.email}</p> : null}
                            <h3>Payment Receipt</h3>
                        </header>

                        <section>
                            <p>Receipt: {billing.billingId}</p>
                            <p>Bill: #{billing.billingId}</p>
                            <p>{formatDateTime(billing.billingDate)}</p>
                            <p><strong>Patient: {patientName}</strong></p>
                            <p>Patient ID: {billing.patientId}</p>
                            {billing.client?.mobile ? <p>Phone: {billing.client.mobile}</p> : null}
                        </section>

                        <table>
                            <thead>
                                <tr>
                                    <th>ITEM</th>
                                    <th>QTY</th>
                                    <th>RATE</th>
                                    <th>TOTAL</th>
                                </tr>
                            </thead>
                            <tbody>
                                {services.length === 0 ? (
                                    <tr>
                                        <td colSpan={4}>No billed services</td>
                                    </tr>
                                ) : (
                                    services.map((service, index) => (
                                        <tr key={service.id || index}>
                                            <td>{service.panelName || service.testId}</td>
                                            <td>1</td>
                                            <td>{money(Number(service.price || 0))}</td>
                                            <td>{money(Number(service.price || 0))}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>

                        <section className={styles.totals}>
                            <p><strong>TOTAL (GHS)</strong><strong>{money(totalPayable)}</strong></p>
                            {discount > 0 ? <p><span>Discount</span><span>{money(discount)}</span></p> : null}
                            <p><span>Paid / covered</span><span>{money(totalPaid)}</span></p>
                            <p><strong>Amount due (GHS)</strong><strong>{money(outstanding)}</strong></p>
                            {refunded > 0 ? <p><span>Refunded</span><span>{money(refunded)}</span></p> : null}
                        </section>

                        {paymentMethodsLabel ? <p>Payment: {paymentMethodsLabel}</p> : null}
                        {user?.username ? <p>Printed by: {user.username}</p> : null}

                        <footer>Thank you for choosing {facilityName}.</footer>
                    </article>
                ) : (
                    /* Lobnos ModernReceipt A4 */
                    <article ref={receiptRef} className={styles.a4Receipt} aria-label="A4 receipt preview">
                        <header>
                            {logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={logoUrl} alt="Company logo" onError={e => { e.currentTarget.style.display = 'none' }} />
                            ) : null}
                            <h2>{facilityName}</h2>
                            {facility?.address ? <p>{facility.address}</p> : null}
                            {(facility?.phone || facility?.email) ? (
                                <p>{[facility?.phone, facility?.email].filter(Boolean).join(' · ')}</p>
                            ) : null}
                        </header>

                        <section>
                            <h3>Payment receipt</h3>
                            <dl>
                                <div><dt>Receipt</dt><dd>{billing.billingId}</dd></div>
                                <div><dt>Bill</dt><dd>#{billing.billingId}</dd></div>
                                <div><dt>Patient</dt><dd>{patientName}</dd></div>
                                <div><dt>Patient ID</dt><dd>{billing.patientId}</dd></div>
                                <div><dt>Date</dt><dd>{formatDateTime(billing.billingDate)}</dd></div>
                            </dl>
                        </section>

                        <ul>
                            {services.map((service, index) => (
                                <li key={service.id || index}>
                                    <span>
                                        <strong>{service.panelName || service.testId}</strong>
                                        <small>Code: {service.testId}</small>
                                    </span>
                                    <strong>{currencyFormatter(Number(service.price || 0))}</strong>
                                </li>
                            ))}
                        </ul>

                        <footer>
                            <dl>
                                <div><dt>Amount payable</dt><dd><strong>{currencyFormatter(totalPayable)}</strong></dd></div>
                                {discount > 0 ? <div><dt>Discount</dt><dd>{currencyFormatter(discount)}</dd></div> : null}
                                <div><dt>Paid</dt><dd>{currencyFormatter(totalPaid)}</dd></div>
                                <div><dt>Outstanding</dt><dd><strong>{currencyFormatter(outstanding)}</strong></dd></div>
                            </dl>
                            {paymentMethodsLabel ? <p className="mt-2">Payment method: {paymentMethodsLabel}</p> : null}
                            {user?.username ? <p>Printed by: {user.username}</p> : null}
                            <p className="mt-2">Thank you for choosing {facilityName}.</p>
                        </footer>
                    </article>
                )}
            </section>

            {printHtml ? (
                <iframe
                    ref={frameRef}
                    title="Receipt print document"
                    srcDoc={printHtml}
                    onLoad={() => void readyToPrint()}
                    className={styles.printFrame}
                />
            ) : null}
        </div>
    )
}

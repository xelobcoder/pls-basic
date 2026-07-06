'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/router'
import { Button } from 'react-bootstrap'
import { toast } from 'sonner'
import { customFetch } from '@/lib/api'
import { currencyFormatter } from '@/lib/utility'
import styles from './[billingId].module.css'

interface FacilityInfo {
    id?: number
    facilityName: string
    address: string
    phone: string
    email?: string
    website?: string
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
    return date.toLocaleString()
}

function buildPatientName(client?: ClientInfo) {
    if (!client) return 'Walk-in Client'
    return [client.firstname, client.middlename, client.lastname].filter(Boolean).join(' ')
}

export default function ReceiptPrintPage() {
    const router = useRouter()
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

    useEffect(() => {
        if (modeQuery === 'thermal' || modeQuery === 'a4') {
            setMode(modeQuery)
        }
    }, [modeQuery])

    useEffect(() => {
        if (!loading && autoPrintQuery === '1') {
            window.print()
        }
    }, [loading, autoPrintQuery])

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

        loadReceipt()
    }, [billingId])

    const isPaid = useMemo(() => {
        if (!billing) return false
        return billing.totalPayable <= 0 || remainingAmount <= 0
    }, [billing, remainingAmount])

    if (loading) {
        return <div className={styles.loadingState}>Loading receipt...</div>
    }

    if (error || !billing) {
        return <div className={styles.errorState}>{error || 'Receipt not found'}</div>
    }

    const services = billing.services || []
    const patientName = buildPatientName(billing.client)
    const statusText = isPaid ? 'PAID' : 'PENDING'
    const printableClass = mode === 'thermal' ? styles.thermalPrint : ''

    return (
        <div className={styles.page}>
            <div className={styles.toolbar}>
                <Button variant="outline-secondary" size="sm" onClick={() => router.back()}>
                    Back
                </Button>
                <button
                    type="button"
                    className={`${styles.modeButton} ${mode === 'thermal' ? styles.modeButtonActive : ''}`}
                    onClick={() => setMode('thermal')}
                >
                    Thermal 80mm
                </button>
                <button
                    type="button"
                    className={`${styles.modeButton} ${mode === 'a4' ? styles.modeButtonActive : ''}`}
                    onClick={() => setMode('a4')}
                >
                    Standard A4
                </button>
                <Button variant="dark" size="sm" onClick={() => window.print()}>
                    Print Receipt
                </Button>
            </div>

            <div className={`${styles.printCard} ${mode === 'thermal' ? styles.printCardThermal : styles.printCardA4}`}>
                <div className={`${styles.receipt} ${mode === 'a4' ? styles.receiptA4 : ''} ${printableClass}`}>
                    <div className={styles.center}>
                        <div className={styles.facilityName}>{facility?.facilityName || 'Laboratory'}</div>
                        {facility?.address && <div className={styles.mutedLine}>{facility.address}</div>}
                        {facility?.phone && <div className={styles.mutedLine}>Tel: {facility.phone}</div>}
                        {facility?.email && <div className={styles.mutedLine}>{facility.email}</div>}
                        {facility?.website && <div className={styles.mutedLine}>{facility.website}</div>}
                    </div>

                    <div className={styles.divider} />

                    <div className={styles.center}>
                        <div className={styles.sectionTitle}>Payment Receipt</div>
                        <div className={`${styles.totalStrong} ${isPaid ? styles.statusPaid : styles.statusPending}`}>{statusText}</div>
                    </div>

                    <div className={styles.divider} />

                    <div className={styles.metaGrid}>
                        <div className={styles.row}><span className={styles.rowLabel}>Receipt No</span><span className={styles.rowValue}>{billing.billingId}</span></div>
                        <div className={styles.row}><span className={styles.rowLabel}>Date</span><span className={styles.rowValue}>{formatDateTime(billing.billingDate)}</span></div>
                        <div className={styles.row}><span className={styles.rowLabel}>Patient</span><span className={styles.rowValue}>{patientName}</span></div>
                        <div className={styles.row}><span className={styles.rowLabel}>Patient ID</span><span className={styles.rowValue}>{billing.patientId}</span></div>
                        {billing.client?.mobile && <div className={styles.row}><span className={styles.rowLabel}>Phone</span><span className={styles.rowValue}>{billing.client.mobile}</span></div>}
                    </div>

                    <div className={styles.divider} />

                    <div className={styles.sectionTitle}>Items</div>
                    <div className={styles.items}>
                        {services.length === 0 && <div className={styles.mutedLine}>No billed services found.</div>}
                        {services.map((service) => (
                            <div key={service.id} className={styles.item}>
                                <div>
                                    <div className={styles.itemName}>{service.panelName || service.testId}</div>
                                    <div className={styles.itemMeta}>Test ID: {service.testId}</div>
                                </div>
                                <div className={styles.rowValue}>{currencyFormatter(service.price || 0)}</div>
                            </div>
                        ))}
                    </div>

                    <div className={styles.divider} />

                    <div className={styles.totals}>
                        <div className={styles.row}><span className={styles.rowLabel}>Total</span><span className={styles.rowValue}>{currencyFormatter(billing.totalPayable || 0)}</span></div>
                        <div className={styles.row}><span className={styles.rowLabel}>Paid</span><span className={styles.rowValue}>{currencyFormatter(billing.totalPaid || 0)}</span></div>
                        {Number(billing.totalDiscount || 0) > 0 && (
                            <div className={styles.row}><span className={styles.rowLabel}>Discount</span><span className={styles.rowValue}>{currencyFormatter(billing.totalDiscount || 0)}</span></div>
                        )}
                        {Number(billing.totalRefunded || 0) > 0 && (
                            <div className={styles.row}><span className={styles.rowLabel}>Refunded</span><span className={styles.rowValue}>{currencyFormatter(billing.totalRefunded || 0)}</span></div>
                        )}
                        <div className={`${styles.row} ${styles.totalStrong}`}>
                            <span className={styles.rowLabel}>Balance</span>
                            <span className={styles.rowValue}>{currencyFormatter(Math.max(remainingAmount, 0))}</span>
                        </div>
                    </div>

                    <div className={styles.divider} />

                    <div className={styles.sectionTitle}>Payments</div>
                    <div className={styles.items}>
                        {payments.length === 0 && <div className={styles.mutedLine}>No payment records yet.</div>}
                        {payments.map((payment) => (
                            <div key={payment.id} className={styles.item}>
                                <div>
                                    <div className={styles.itemName}>{payment.paymentModeRef?.name || payment.transactionType}</div>
                                    <div className={styles.itemMeta}>{formatDateTime(payment.createdAt)}</div>
                                    {payment.transactionCode && <div className={styles.itemMeta}>Ref: {payment.transactionCode}</div>}
                                </div>
                                <div className={styles.rowValue}>{currencyFormatter(payment.amount || 0)}</div>
                            </div>
                        ))}
                    </div>

                    <div className={styles.divider} />

                    <div className={styles.footer}>
                        <div>Printed: {formatDateTime(new Date().toISOString())}</div>
                        <div>Thank you</div>
                    </div>
                </div>
            </div>
        </div>
    )
}
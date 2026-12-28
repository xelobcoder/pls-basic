export type ReceiptPrintMode = 'thermal' | 'a4'

export interface ReceiptPrintPreferences {
    mode: ReceiptPrintMode
    autoPrintAfterBilling: boolean
}

const RECEIPT_PREFERENCES_KEY = 'primebasic-receipt-preferences'

const defaultReceiptPreferences: ReceiptPrintPreferences = {
    mode: 'thermal',
    autoPrintAfterBilling: true,
}

export function getReceiptPreferences(): ReceiptPrintPreferences {
    if (typeof window === 'undefined') {
        return defaultReceiptPreferences
    }

    try {
        const raw = window.localStorage.getItem(RECEIPT_PREFERENCES_KEY)
        if (!raw) {
            return defaultReceiptPreferences
        }

        const parsed = JSON.parse(raw) as Partial<ReceiptPrintPreferences>
        return {
            mode: parsed.mode === 'a4' ? 'a4' : 'thermal',
            autoPrintAfterBilling: parsed.autoPrintAfterBilling !== false,
        }
    } catch {
        return defaultReceiptPreferences
    }
}

export function setReceiptPreferences(preferences: ReceiptPrintPreferences): void {
    if (typeof window === 'undefined') {
        return
    }

    window.localStorage.setItem(RECEIPT_PREFERENCES_KEY, JSON.stringify(preferences))
}

export function buildReceiptUrl(billingId: string, options?: { autoPrint?: boolean; mode?: ReceiptPrintMode }): string {
    const mode = options?.mode ?? getReceiptPreferences().mode
    const params = new URLSearchParams({ mode })

    if (options?.autoPrint) {
        params.set('autoprint', '1')
    }

    return `/print/receipt/${billingId}?${params.toString()}`
}

import { useEffect, useMemo, useState } from "react"
import { Button, Form, Spinner } from "react-bootstrap"
import { RotateCcw, Save, Search } from "lucide-react"
import { toast } from "sonner"
import { customFetch, customPut } from "@/lib/api"
import { TestPanel } from "./types"

type BulkPriceUpdateItem = {
    testId: string
    price: number
    corporatePrice: number
    nhisPrice: number
    phisPrice: number
    staffPrice: number
    insurancePrice: number
    partnerPrice: number
}

const PRICE_FIELDS: Array<{ key: keyof Omit<BulkPriceUpdateItem, "testId">; label: string }> = [
    { key: "price", label: "Standard" },
    { key: "corporatePrice", label: "Corporate" },
    { key: "nhisPrice", label: "NHIS" },
    { key: "phisPrice", label: "PHIS" },
    { key: "staffPrice", label: "Staff" },
    { key: "insurancePrice", label: "Insurance" },
    { key: "partnerPrice", label: "Partner" },
]

function isPanelModified(current: TestPanel, original?: TestPanel): boolean {
    if (!original) return false
    return PRICE_FIELDS.some(
        f => Number(current[f.key] || 0) !== Number(original[f.key] || 0)
    )
}

export default function TestPanelBulkPricing() {
    const [panels, setPanels] = useState<TestPanel[]>([])
    const [originalPanels, setOriginalPanels] = useState<Record<string, TestPanel>>({})
    const [isLoading, setIsLoading] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [search, setSearch] = useState("")
    const [onlyModified, setOnlyModified] = useState(false)

    async function fetchPanels() {
        try {
            setIsLoading(true)
            const response = await customFetch<TestPanel[]>({
                path: "/panels",
                headers: { "Content-Type": "application/json" },
            })
            const list = Array.isArray(response) ? response : []
            setPanels(list)
            const map: Record<string, TestPanel> = {}
            for (const p of list) map[p.testId] = { ...p }
            setOriginalPanels(map)
        } catch {
            toast.error("Failed to fetch test panels")
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        void fetchPanels()
    }, [])

    const modifiedCount = useMemo(
        () => panels.filter(p => isPanelModified(p, originalPanels[p.testId])).length,
        [panels, originalPanels]
    )

    const filteredPanels = useMemo(() => {
        const term = search.trim().toLowerCase()
        return panels.filter(p => {
            if (onlyModified && !isPanelModified(p, originalPanels[p.testId])) return false
            if (!term) return true
            return (
                p.testId.toLowerCase().includes(term) ||
                p.name.toLowerCase().includes(term)
            )
        })
    }, [panels, originalPanels, search, onlyModified])

    function updatePrice<K extends keyof Omit<BulkPriceUpdateItem, "testId">>(
        testId: string,
        key: K,
        raw: string
    ) {
        const value = raw === "" ? 0 : parseFloat(raw)
        setPanels(prev =>
            prev.map(panel =>
                panel.testId === testId
                    ? { ...panel, [key]: Number.isFinite(value) ? value : 0 }
                    : panel
            )
        )
    }

    function resetChanges() {
        setPanels(prev => prev.map(p => (originalPanels[p.testId] ? { ...originalPanels[p.testId] } : p)))
        toast.info("Reverted unsaved price changes")
    }

    async function saveAllPrices() {
        try {
            setIsSaving(true)

            const updates: BulkPriceUpdateItem[] = panels.map(panel => ({
                testId: panel.testId,
                price: panel.price || 0,
                corporatePrice: panel.corporatePrice || 0,
                nhisPrice: panel.nhisPrice || 0,
                phisPrice: panel.phisPrice || 0,
                staffPrice: panel.staffPrice || 0,
                insurancePrice: panel.insurancePrice || 0,
                partnerPrice: panel.partnerPrice || 0,
            }))

            await customPut({
                path: "/panels/bulk-prices",
                body: { updates },
                headers: { "Content-Type": "application/json" },
            })

            const map: Record<string, TestPanel> = {}
            for (const p of panels) map[p.testId] = { ...p }
            setOriginalPanels(map)

            toast.success(`Updated prices for ${updates.length} test panels`)
        } catch {
            toast.error("Failed to bulk update prices")
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <div className="d-flex flex-column gap-3">
            {/* KPI Summary Row */}
            <div className="row g-3">
                <div className="col-6 col-md-4">
                    <div className="pps-stat-card">
                        <div className="pps-stat-label">Total Test Panels</div>
                        <div className="pps-stat-value" style={{ fontSize: 24 }}>{panels.length}</div>
                        <div className="pps-stat-sub">Available in catalogue</div>
                    </div>
                </div>
                <div className="col-6 col-md-4">
                    <div className="pps-stat-card">
                        <div className="pps-stat-label">Unsaved Changes</div>
                        <div
                            className="pps-stat-value"
                            style={{ fontSize: 24, color: modifiedCount > 0 ? "var(--theme-accent)" : "var(--foreground)" }}
                        >
                            {modifiedCount}
                        </div>
                        <div className="pps-stat-sub">
                            {modifiedCount > 0 ? "Panels modified in table" : "All prices in sync"}
                        </div>
                    </div>
                </div>
                <div className="col-12 col-md-4">
                    <div className="pps-stat-card">
                        <div className="pps-stat-label">Filtered View</div>
                        <div className="pps-stat-value" style={{ fontSize: 24 }}>{filteredPanels.length}</div>
                        <div className="pps-stat-sub">Showing matching panels</div>
                    </div>
                </div>
            </div>

            <div className="pls-card">
                <div className="pls-toolbar">
                    <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1">
                        <div className="pls-search-box" style={{ maxWidth: 320 }}>
                            <Search size={15} className="text-muted flex-shrink-0" />
                            <input
                                type="search"
                                placeholder="Search by test ID or name..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>
                        <label className="d-inline-flex align-items-center gap-2 small text-muted mb-0" style={{ cursor: "pointer" }}>
                            <input
                                type="checkbox"
                                className="form-check-input mt-0"
                                checked={onlyModified}
                                onChange={e => setOnlyModified(e.target.checked)}
                            />
                            Modified only ({modifiedCount})
                        </label>
                    </div>

                    <div className="d-flex align-items-center gap-2">
                        {modifiedCount > 0 && (
                            <Button
                                variant="outline-secondary"
                                size="sm"
                                onClick={resetChanges}
                                disabled={isSaving}
                                className="d-inline-flex align-items-center gap-1"
                            >
                                <RotateCcw size={14} />
                                Reset
                            </Button>
                        )}
                        <Button
                            variant="primary"
                            size="sm"
                            onClick={saveAllPrices}
                            disabled={isSaving || isLoading || panels.length === 0}
                            className="d-inline-flex align-items-center gap-2 px-3"
                        >
                            {isSaving ? <Spinner animation="border" size="sm" /> : <Save size={14} />}
                            {isSaving ? "Saving..." : modifiedCount > 0 ? `Save Changes (${modifiedCount})` : "Save All Prices"}
                        </Button>
                    </div>
                </div>

                {isLoading ? (
                    <div className="text-center py-5 text-muted">
                        <Spinner animation="border" size="sm" className="text-primary me-2" />
                        Loading test panels...
                    </div>
                ) : (
                    <div className="table-responsive">
                        <table className="table align-middle mb-0">
                            <thead>
                                <tr>
                                    <th style={{ paddingLeft: 18, minWidth: 220 }}>Test Panel</th>
                                    {PRICE_FIELDS.map(field => (
                                        <th key={field.key} className="text-end" style={{ minWidth: 112 }}>
                                            {field.label} (GHS)
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {filteredPanels.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="text-center text-muted py-5">
                                            No test panels match your current filter.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredPanels.map(panel => {
                                        const dirty = isPanelModified(panel, originalPanels[panel.testId])
                                        return (
                                            <tr
                                                key={panel.testId}
                                                style={{
                                                    background: dirty ? "rgba(15, 82, 214, 0.04)" : undefined,
                                                }}
                                            >
                                                <td style={{ paddingLeft: 18 }}>
                                                    <div className="d-flex align-items-center gap-2">
                                                        <span className="fw-semibold">{panel.name}</span>
                                                        {dirty ? (
                                                            <span className="pls-badge badge-partial">Edited</span>
                                                        ) : null}
                                                    </div>
                                                    <div className="small text-muted" style={{ fontVariantNumeric: "tabular-nums" }}>
                                                        {panel.testId}
                                                    </div>
                                                </td>
                                                {PRICE_FIELDS.map(field => (
                                                    <td key={field.key}>
                                                        <Form.Control
                                                            size="sm"
                                                            type="number"
                                                            min="0"
                                                            step="0.01"
                                                            className="text-end"
                                                            style={{ fontVariantNumeric: "tabular-nums", minWidth: 92 }}
                                                            value={panel[field.key] ?? 0}
                                                            onChange={e => updatePrice(panel.testId, field.key, e.target.value)}
                                                            aria-label={`${panel.name} ${field.label} price`}
                                                        />
                                                    </td>
                                                ))}
                                            </tr>
                                        )
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    )
}

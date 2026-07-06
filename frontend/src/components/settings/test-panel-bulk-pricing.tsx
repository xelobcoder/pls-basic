import { useEffect, useMemo, useState } from "react"
import { Card, Button, Form, Spinner } from "react-bootstrap"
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

export default function TestPanelBulkPricing() {
    const [panels, setPanels] = useState<TestPanel[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [search, setSearch] = useState("")

    async function fetchPanels() {
        try {
            setIsLoading(true)
            const response = await customFetch<TestPanel[]>({
                path: "/panels",
                headers: {
                    "Content-Type": "application/json",
                },
            })
            setPanels(response)
        } catch {
            toast.error("Failed to fetch test panels")
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        fetchPanels()
    }, [])

    const filteredPanels = useMemo(() => {
        const term = search.trim().toLowerCase()
        if (!term) return panels
        return panels.filter(
            p =>
                p.testId.toLowerCase().includes(term) ||
                p.name.toLowerCase().includes(term)
        )
    }, [panels, search])

    function updatePrice<K extends keyof BulkPriceUpdateItem>(testId: string, key: K, value: number) {
        setPanels(prev =>
            prev.map(panel =>
                panel.testId === testId
                    ? {
                        ...panel,
                        [key]: Number.isFinite(value) ? value : 0,
                    }
                    : panel
            )
        )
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
                headers: {
                    "Content-Type": "application/json",
                },
            })

            toast.success(`Updated prices for ${updates.length} test panels`)
        } catch {
            toast.error("Failed to bulk update prices")
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <Card>
            <Card.Header>
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <div>
                        <Card.Title className="mb-1">Bulk Test Panel Pricing</Card.Title>
                        <div className="text-muted small">
                            Edit all prices at once and save in one click.
                        </div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                        <Form.Control
                            size="sm"
                            style={{ width: 260 }}
                            placeholder="Search by test id or name"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                        <Button
                            variant="outline-primary"
                            size="sm"
                            onClick={saveAllPrices}
                            disabled={isSaving || isLoading || panels.length === 0}
                        >
                            {isSaving && <Spinner animation="border" size="sm" className="me-2" />}
                            {isSaving ? "Saving..." : "Save All Prices"}
                        </Button>
                    </div>
                </div>
            </Card.Header>
            <Card.Body>
                {isLoading ? (
                    <div className="d-flex align-items-center justify-content-center py-5">
                        <Spinner animation="border" />
                    </div>
                ) : (
                    <div className="table-responsive">
                        <table className="table table-sm table-striped align-middle">
                            <thead>
                                <tr>
                                    <th>Test ID</th>
                                    <th>Name</th>
                                    <th>Price</th>
                                    <th>Corporate</th>
                                    <th>NHIS</th>
                                    <th>PHIS</th>
                                    <th>Staff</th>
                                    <th>Insurance</th>
                                    <th>Partner</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredPanels.map(panel => (
                                    <tr key={panel.testId}>
                                        <td>{panel.testId}</td>
                                        <td>{panel.name}</td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                step="0.01"
                                                value={panel.price}
                                                onChange={e => updatePrice(panel.testId, "price", parseFloat(e.target.value))}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                step="0.01"
                                                value={panel.corporatePrice}
                                                onChange={e => updatePrice(panel.testId, "corporatePrice", parseFloat(e.target.value))}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                step="0.01"
                                                value={panel.nhisPrice}
                                                onChange={e => updatePrice(panel.testId, "nhisPrice", parseFloat(e.target.value))}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                step="0.01"
                                                value={panel.phisPrice}
                                                onChange={e => updatePrice(panel.testId, "phisPrice", parseFloat(e.target.value))}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                step="0.01"
                                                value={panel.staffPrice}
                                                onChange={e => updatePrice(panel.testId, "staffPrice", parseFloat(e.target.value))}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                step="0.01"
                                                value={panel.insurancePrice}
                                                onChange={e => updatePrice(panel.testId, "insurancePrice", parseFloat(e.target.value))}
                                            />
                                        </td>
                                        <td>
                                            <Form.Control
                                                size="sm"
                                                type="number"
                                                step="0.01"
                                                value={panel.partnerPrice}
                                                onChange={e => updatePrice(panel.testId, "partnerPrice", parseFloat(e.target.value))}
                                            />
                                        </td>
                                    </tr>
                                ))}
                                {filteredPanels.length === 0 && (
                                    <tr>
                                        <td colSpan={9} className="text-center text-muted py-4">
                                            No test panels found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card.Body>
        </Card>
    )
}

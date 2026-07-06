import { useEffect, useMemo, useState } from "react"
import { Button, Card, Col, Form, Row, Spinner, Table } from "react-bootstrap"
import { toast } from "sonner"
import { customDelete, customFetch, customPost, customPut } from "@/lib/api"

type DrugCategory = {
    id: number
    categoryId: string
    name: string
    description: string
}

type Drug = {
    primKey: number
    drugId: string
    name: string
    categoryId: number
}

type TestPanel = {
    testId: string
    name: string
    hasDrugs: boolean
}

type LinkedDrugsResponse = {
    testId: string
    drugs: Drug[]
}

export default function DrugsSettings() {
    const [isLoading, setIsLoading] = useState(false)
    const [isSavingLinks, setIsSavingLinks] = useState(false)

    const [categories, setCategories] = useState<DrugCategory[]>([])
    const [drugs, setDrugs] = useState<Drug[]>([])
    const [testPanels, setTestPanels] = useState<TestPanel[]>([])

    const [categoryName, setCategoryName] = useState("")
    const [categoryDescription, setCategoryDescription] = useState("")

    const [drugName, setDrugName] = useState("")
    const [drugCategoryId, setDrugCategoryId] = useState<number | "">("")

    const [selectedTestId, setSelectedTestId] = useState("")
    const [selectedDrugIds, setSelectedDrugIds] = useState<string[]>([])
    const [drugSearch, setDrugSearch] = useState("")

    const selectedPanel = useMemo(
        () => testPanels.find(panel => panel.testId === selectedTestId) || null,
        [testPanels, selectedTestId]
    )

    async function loadAll() {
        try {
            setIsLoading(true)
            const [categoriesRes, drugsRes, panelsRes] = await Promise.all([
                customFetch<DrugCategory[]>({ path: "/drug-categories" }),
                customFetch<Drug[]>({ path: "/drugs" }),
                customFetch<TestPanel[]>({ path: "/panels" }),
            ])

            setCategories(categoriesRes)
            setDrugs(drugsRes)
            setTestPanels(panelsRes)

            if (!selectedTestId && panelsRes.length > 0) {
                setSelectedTestId(panelsRes[0].testId)
            }
        } catch {
            toast.error("Failed to load drugs settings")
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        loadAll()
    }, [])

    async function loadLinkedDrugs(testId: string) {
        if (!testId) {
            setSelectedDrugIds([])
            return
        }

        try {
            const response = await customFetch<LinkedDrugsResponse>({
                path: `/panels/test/${testId}/drugs`,
            })
            setSelectedDrugIds((response.drugs || []).map(d => d.drugId))
        } catch {
            setSelectedDrugIds([])
            toast.error("Failed to load linked drugs for selected test")
        }
    }

    useEffect(() => {
        if (selectedPanel && !selectedPanel.hasDrugs) {
            setSelectedDrugIds([])
            return
        }
        loadLinkedDrugs(selectedTestId)
    }, [selectedTestId, selectedPanel])

    const categoryById = useMemo(() => {
        const map = new Map<number, DrugCategory>()
        for (const category of categories) {
            map.set(category.id, category)
        }
        return map
    }, [categories])

    const filteredDrugs = useMemo(() => {
        const term = drugSearch.trim().toLowerCase()
        if (!term) return drugs

        return drugs.filter(drug => {
            const category = categoryById.get(drug.categoryId)
            return (
                drug.drugId.toLowerCase().includes(term) ||
                drug.name.toLowerCase().includes(term) ||
                (category?.name || "").toLowerCase().includes(term)
            )
        })
    }, [drugs, drugSearch, categoryById])

    async function handleCreateCategory(e: React.FormEvent) {
        e.preventDefault()

        if (!categoryName.trim()) {
            toast.error("Category name is required")
            return
        }

        try {
            await customPost({
                path: "/drug-categories",
                body: {
                    name: categoryName.trim(),
                    description: categoryDescription.trim(),
                },
            })

            toast.success("Drug category created")
            setCategoryName("")
            setCategoryDescription("")
            await loadAll()
        } catch {
            toast.error("Failed to create drug category")
        }
    }

    async function handleDeleteCategory(id: number) {
        if (!confirm("Delete this drug category?")) return

        try {
            await customDelete({ path: `/drug-categories/${id}` })
            toast.success("Drug category deleted")
            await loadAll()
        } catch {
            toast.error("Failed to delete drug category")
        }
    }

    async function handleCreateDrug(e: React.FormEvent) {
        e.preventDefault()

        if (!drugName.trim()) {
            toast.error("Drug name is required")
            return
        }

        if (!drugCategoryId) {
            toast.error("Select a category for the drug")
            return
        }

        try {
            await customPost({
                path: "/drugs",
                body: {
                    name: drugName.trim(),
                    categoryId: Number(drugCategoryId),
                },
            })

            toast.success("Drug created")
            setDrugName("")
            await loadAll()
        } catch {
            toast.error("Failed to create drug")
        }
    }

    async function handleDeleteDrug(id: number) {
        if (!confirm("Delete this drug?")) return

        try {
            await customDelete({ path: `/drugs/${id}` })
            toast.success("Drug deleted")
            await loadAll()
            if (selectedTestId) {
                await loadLinkedDrugs(selectedTestId)
            }
        } catch {
            toast.error("Failed to delete drug")
        }
    }

    function toggleDrugSelection(drugId: string) {
        setSelectedDrugIds(prev =>
            prev.includes(drugId)
                ? prev.filter(id => id !== drugId)
                : [...prev, drugId]
        )
    }

    async function handleSaveLinks() {
        if (!selectedTestId) {
            toast.error("Select a test panel first")
            return
        }

        if (!selectedPanel?.hasDrugs) {
            toast.error("Selected test panel does not support drugs")
            return
        }

        try {
            setIsSavingLinks(true)
            await customPut({
                path: `/panels/test/${selectedTestId}/drugs`,
                body: {
                    drugIds: selectedDrugIds,
                },
            })
            toast.success("Drugs linked to test successfully")
        } catch {
            toast.error("Failed to save test-drug links")
        } finally {
            setIsSavingLinks(false)
        }
    }

    return (
        <div className="d-flex flex-column gap-3">
            <Card>
                <Card.Header>
                    <Card.Title className="mb-0">Drug Categories</Card.Title>
                </Card.Header>
                <Card.Body>
                    <Form onSubmit={handleCreateCategory}>
                        <Row className="g-2 align-items-end">
                            <Col md={4}>
                                <Form.Label>Category Name</Form.Label>
                                <Form.Control value={categoryName} onChange={e => setCategoryName(e.target.value)} />
                            </Col>
                            <Col md={6}>
                                <Form.Label>Description</Form.Label>
                                <Form.Control value={categoryDescription} onChange={e => setCategoryDescription(e.target.value)} />
                            </Col>
                            <Col md={2}>
                                <Button type="submit" variant="outline-primary" className="w-100">Add Category</Button>
                            </Col>
                        </Row>
                    </Form>

                    <div className="table-responsive mt-3">
                        <Table size="sm" striped>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Name</th>
                                    <th>Description</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {categories.map(category => (
                                    <tr key={category.id}>
                                        <td>{category.categoryId}</td>
                                        <td>{category.name}</td>
                                        <td>{category.description || "-"}</td>
                                        <td>
                                            <Button size="sm" variant="outline-danger" onClick={() => handleDeleteCategory(category.id)}>
                                                Delete
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                                {categories.length === 0 && (
                                    <tr><td colSpan={4} className="text-center text-muted">No categories found.</td></tr>
                                )}
                            </tbody>
                        </Table>
                    </div>
                </Card.Body>
            </Card>

            <Card>
                <Card.Header>
                    <Card.Title className="mb-0">Drugs</Card.Title>
                </Card.Header>
                <Card.Body>
                    <Form onSubmit={handleCreateDrug}>
                        <Row className="g-2 align-items-end">
                            <Col md={5}>
                                <Form.Label>Drug Name</Form.Label>
                                <Form.Control value={drugName} onChange={e => setDrugName(e.target.value)} />
                            </Col>
                            <Col md={5}>
                                <Form.Label>Category</Form.Label>
                                <Form.Select value={drugCategoryId} onChange={e => setDrugCategoryId(e.target.value ? Number(e.target.value) : "")}>
                                    <option value="">Select category</option>
                                    {categories.map(category => (
                                        <option key={category.id} value={category.id}>{category.name}</option>
                                    ))}
                                </Form.Select>
                            </Col>
                            <Col md={2}>
                                <Button type="submit" variant="outline-primary" className="w-100">Add Drug</Button>
                            </Col>
                        </Row>
                    </Form>

                    <div className="table-responsive mt-3">
                        <Table size="sm" striped>
                            <thead>
                                <tr>
                                    <th>Drug ID</th>
                                    <th>Name</th>
                                    <th>Category</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {drugs.map(drug => (
                                    <tr key={drug.primKey}>
                                        <td>{drug.drugId}</td>
                                        <td>{drug.name}</td>
                                        <td>{categoryById.get(drug.categoryId)?.name || "-"}</td>
                                        <td>
                                            <Button size="sm" variant="outline-danger" onClick={() => handleDeleteDrug(drug.primKey)}>
                                                Delete
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                                {drugs.length === 0 && (
                                    <tr><td colSpan={4} className="text-center text-muted">No drugs found.</td></tr>
                                )}
                            </tbody>
                        </Table>
                    </div>
                </Card.Body>
            </Card>

            <Card>
                <Card.Header>
                    <Card.Title className="mb-0">Link Drugs To Test Panels</Card.Title>
                </Card.Header>
                <Card.Body>
                    <Row className="g-2 mb-3">
                        <Col md={6}>
                            <Form.Label>Test Panel</Form.Label>
                            <Form.Select value={selectedTestId} onChange={e => setSelectedTestId(e.target.value)}>
                                <option value="">Select test panel</option>
                                {testPanels.map(panel => (
                                    <option key={panel.testId} value={panel.testId}>
                                        {panel.testId} - {panel.name}{panel.hasDrugs ? "" : " (No Drugs)"}
                                    </option>
                                ))}
                            </Form.Select>
                        </Col>
                        <Col md={6}>
                            <Form.Label>Search Drugs</Form.Label>
                            <Form.Control
                                type="search"
                                placeholder="Search by drug ID, name, category"
                                value={drugSearch}
                                onChange={e => setDrugSearch(e.target.value)}
                            />
                        </Col>
                    </Row>

                    {isLoading ? (
                        <div className="text-center py-4"><Spinner animation="border" /></div>
                    ) : selectedPanel && !selectedPanel.hasDrugs ? (
                        <div className="text-muted py-3">
                            This test panel has <strong>Has Drugs = No</strong>. Enable it in Test Panel Settings to manage linked drugs.
                        </div>
                    ) : (
                        <div className="table-responsive" style={{ maxHeight: 360 }}>
                            <Table size="sm" striped>
                                <thead>
                                    <tr>
                                        <th style={{ width: 64 }}>Link</th>
                                        <th>Drug ID</th>
                                        <th>Name</th>
                                        <th>Category</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredDrugs.map(drug => (
                                        <tr key={drug.primKey}>
                                            <td>
                                                <Form.Check
                                                    type="checkbox"
                                                    checked={selectedDrugIds.includes(drug.drugId)}
                                                    onChange={() => toggleDrugSelection(drug.drugId)}
                                                    disabled={!selectedTestId}
                                                />
                                            </td>
                                            <td>{drug.drugId}</td>
                                            <td>{drug.name}</td>
                                            <td>{categoryById.get(drug.categoryId)?.name || "-"}</td>
                                        </tr>
                                    ))}
                                    {filteredDrugs.length === 0 && (
                                        <tr><td colSpan={4} className="text-center text-muted">No drugs found for this filter.</td></tr>
                                    )}
                                </tbody>
                            </Table>
                        </div>
                    )}

                    <div className="d-flex justify-content-end mt-3">
                        <Button
                            variant="outline-primary"
                            disabled={!selectedTestId || isSavingLinks}
                            onClick={handleSaveLinks}
                        >
                            {isSavingLinks ? "Saving..." : `Save Links (${selectedDrugIds.length})`}
                        </Button>
                    </div>
                </Card.Body>
            </Card>
        </div>
    )
}

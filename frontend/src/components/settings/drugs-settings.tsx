import { useCallback, useEffect, useMemo, useState } from "react"
import { Button, Card, Col, Form, Row, Spinner, Table } from "react-bootstrap"
import { Plus, Save } from "lucide-react"
import { toast } from "sonner"
import { customDelete, customFetch, customPost, customPut } from "@/lib/api"
import styles from "./drugs-settings.module.css"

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
    const [isLoading, setIsLoading] = useState(true)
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

    const loadAll = useCallback(async () => {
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

            setSelectedTestId(current => current || panelsRes[0]?.testId || "")
        } catch {
            toast.error("Failed to load drugs settings")
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadAll()
    }, [loadAll])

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
        <div className={styles.layout}>
            <Card className={`drugsSettingsSection ${styles.section}`}>
                <Card.Header>
                    <Card.Title className="mb-0">Drug Categories</Card.Title>
                    <p className={styles.sectionDescription}>Create groups to organize antimicrobial agents.</p>
                </Card.Header>
                <Card.Body>
                    <Form className="drugsSettingsForm" onSubmit={handleCreateCategory}>
                        <Row className="g-3 align-items-end">
                            <Col md={5}>
                                <Form.Group controlId="drug-category-name">
                                    <Form.Label className={styles.formLabel}>Category Name</Form.Label>
                                    <Form.Control
                                        value={categoryName}
                                        onChange={e => setCategoryName(e.target.value)}
                                        placeholder="e.g. Antibiotics"
                                        required
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={4}>
                                <Form.Group controlId="drug-category-description">
                                    <Form.Label className={styles.formLabel}>Description</Form.Label>
                                    <Form.Control
                                        value={categoryDescription}
                                        onChange={e => setCategoryDescription(e.target.value)}
                                        placeholder="Optional details"
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={3}>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    className={`w-100 ${styles.actionButton}`}
                                    disabled={isLoading || !categoryName.trim()}
                                >
                                    <Plus size={16} aria-hidden="true" />
                                    Add Category
                                </Button>
                            </Col>
                        </Row>
                    </Form>

                    <div className={`table-responsive mt-3 ${styles.tableWrap}`}>
                        <Table size="sm" className={styles.dataTable} aria-label="Drug categories">
                            <thead>
                                <tr>
                                    <th>Category ID</th>
                                    <th>Name</th>
                                    <th>Description</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={4} className={styles.tableMessage}>
                                            <Spinner animation="border" size="sm" className="me-2" />
                                            Loading categories...
                                        </td>
                                    </tr>
                                ) : categories.map(category => (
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
                                {!isLoading && categories.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className={styles.tableMessage}>No categories yet. Add one above to get started.</td>
                                    </tr>
                                )}
                            </tbody>
                        </Table>
                    </div>
                </Card.Body>
            </Card>

            <Card className={`drugsSettingsSection ${styles.section}`}>
                <Card.Header>
                    <Card.Title className="mb-0">Drugs</Card.Title>
                    <p className={styles.sectionDescription}>Add antimicrobial agents and assign each one a category.</p>
                </Card.Header>
                <Card.Body>
                    <Form className="drugsSettingsForm" onSubmit={handleCreateDrug}>
                        <Row className="g-3 align-items-end">
                            <Col md={5}>
                                <Form.Group controlId="drug-name">
                                    <Form.Label className={styles.formLabel}>Drug Name</Form.Label>
                                    <Form.Control
                                        value={drugName}
                                        onChange={e => setDrugName(e.target.value)}
                                        placeholder="Enter a drug name"
                                        required
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={4}>
                                <Form.Group controlId="drug-category">
                                    <Form.Label className={styles.formLabel}>Category</Form.Label>
                                    <Form.Select
                                        value={drugCategoryId}
                                        onChange={e => setDrugCategoryId(e.target.value ? Number(e.target.value) : "")}
                                        disabled={isLoading || categories.length === 0}
                                        required
                                    >
                                        <option value="">Select category</option>
                                        {categories.map(category => (
                                            <option key={category.id} value={category.id}>{category.name}</option>
                                        ))}
                                    </Form.Select>
                                    {categories.length === 0 && !isLoading && (
                                        <Form.Text className={styles.fieldHint}>Add a category before adding drugs.</Form.Text>
                                    )}
                                </Form.Group>
                            </Col>
                            <Col md={3}>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    className={`w-100 ${styles.actionButton}`}
                                    disabled={isLoading || !drugName.trim() || !drugCategoryId}
                                >
                                    <Plus size={16} aria-hidden="true" />
                                    Add Drug
                                </Button>
                            </Col>
                        </Row>
                    </Form>

                    <div className={`table-responsive mt-3 ${styles.tableWrap}`}>
                        <Table size="sm" className={styles.dataTable} aria-label="Drugs">
                            <thead>
                                <tr>
                                    <th>Drug ID</th>
                                    <th>Name</th>
                                    <th>Category</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={4} className={styles.tableMessage}>
                                            <Spinner animation="border" size="sm" className="me-2" />
                                            Loading drugs...
                                        </td>
                                    </tr>
                                ) : drugs.map(drug => (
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
                                {!isLoading && drugs.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className={styles.tableMessage}>No drugs yet. Add one above to get started.</td>
                                    </tr>
                                )}
                            </tbody>
                        </Table>
                    </div>
                </Card.Body>
            </Card>

            <Card className={`drugsSettingsSection ${styles.section} ${styles.linkSection}`}>
                <Card.Header>
                    <Card.Title className="mb-0">Link Drugs to Test Panels</Card.Title>
                    <p className={styles.sectionDescription}>Choose the antimicrobial agents available for a panel’s sensitivity testing.</p>
                </Card.Header>
                <Card.Body>
                    <Row className="g-3 mb-3">
                        <Col md={6}>
                            <Form.Group controlId="drug-link-test-panel">
                                <Form.Label className={styles.formLabel}>Test Panel</Form.Label>
                                <Form.Select value={selectedTestId} onChange={e => setSelectedTestId(e.target.value)} disabled={isLoading}>
                                    <option value="">Select test panel</option>
                                    {testPanels.map(panel => (
                                        <option key={panel.testId} value={panel.testId}>
                                            {panel.testId} - {panel.name}{panel.hasDrugs ? "" : " (No Drugs)"}
                                        </option>
                                    ))}
                                </Form.Select>
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="drug-link-search">
                                <Form.Label className={styles.formLabel}>Search Drugs</Form.Label>
                                <Form.Control
                                    type="search"
                                    placeholder="Search by drug ID, name, or category"
                                    value={drugSearch}
                                    onChange={e => setDrugSearch(e.target.value)}
                                    disabled={isLoading || !selectedPanel?.hasDrugs}
                                />
                            </Form.Group>
                        </Col>
                    </Row>

                    {isLoading ? (
                        <div className={styles.selectionNotice} role="status">
                            <Spinner animation="border" size="sm" className="me-2" />
                            Loading test panels and drugs...
                        </div>
                    ) : !selectedTestId ? (
                        <div className={styles.selectionNotice}>Select a test panel to manage its linked drugs.</div>
                    ) : selectedPanel && !selectedPanel.hasDrugs ? (
                        <div className={styles.selectionNotice}>
                            This panel does not support drugs. Enable Has Drugs in Test Panel Settings to manage its links.
                        </div>
                    ) : (
                        <>
                            <div className={styles.tableMeta} aria-live="polite">
                                <span>Showing {filteredDrugs.length} of {drugs.length} drugs</span>
                                <span>{selectedDrugIds.length} selected</span>
                            </div>
                            <div className={`table-responsive ${styles.tableWrap} ${styles.linkTableWrap}`}>
                                <Table size="sm" className={styles.dataTable} aria-label="Drugs available for selected test panel">
                                    <thead>
                                        <tr>
                                            <th className={styles.checkboxColumn}>Link</th>
                                            <th>Drug ID</th>
                                            <th>Name</th>
                                            <th>Category</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredDrugs.map(drug => (
                                            <tr key={drug.primKey}>
                                                <td className={styles.checkboxColumn}>
                                                    <Form.Check
                                                        type="checkbox"
                                                        checked={selectedDrugIds.includes(drug.drugId)}
                                                        onChange={() => toggleDrugSelection(drug.drugId)}
                                                        aria-label={`Link ${drug.name} to selected test panel`}
                                                    />
                                                </td>
                                                <td>{drug.drugId}</td>
                                                <td>{drug.name}</td>
                                                <td>{categoryById.get(drug.categoryId)?.name || "-"}</td>
                                            </tr>
                                        ))}
                                        {filteredDrugs.length === 0 && (
                                            <tr>
                                                <td colSpan={4} className={styles.tableMessage}>
                                                    {drugSearch ? "No drugs match your search." : "No drugs available. Add a drug above to get started."}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </Table>
                            </div>
                        </>
                    )}

                    <div className="d-flex justify-content-end mt-3">
                        <Button
                            variant="primary"
                            disabled={!selectedPanel?.hasDrugs || isLoading || isSavingLinks}
                            onClick={handleSaveLinks}
                        >
                            {isSavingLinks ? (
                                <>
                                    <Spinner animation="border" size="sm" className="me-2" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Save size={16} className="me-2" aria-hidden="true" />
                                    Save Links ({selectedDrugIds.length})
                                </>
                            )}
                        </Button>
                    </div>
                </Card.Body>
            </Card>
        </div>
    )
}

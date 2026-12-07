import { useCallback, useEffect, useMemo, useState } from "react"
import type { FormEvent } from "react"
import { Button, Form, InputGroup, Modal } from "react-bootstrap"
import { customDelete, customFetch, customPost, customPut } from "@/lib/api"
import { PrimeTable } from "@/components/prime-table/PrimeTable"
import { ColumnDef } from "@tanstack/react-table"
import { Plus, Pencil, Search, Trash, X } from "lucide-react"
import { toast } from "sonner"
import styles from "./test-category-settings.module.css"

interface TestCategory {
  id: number
  category: string
  description: string
}

export default function TestCategorySettings() {
  const [categories, setCategories] = useState<TestCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [deletingCategoryId, setDeletingCategoryId] = useState<number | null>(null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [newCategory, setNewCategory] = useState({ category: "", description: "" })
  const [editingCategory, setEditingCategory] = useState<TestCategory | null>(null)
  const [searchInput, setSearchInput] = useState("")

  const columns: ColumnDef<TestCategory>[] = [
    {
      accessorKey: "category",
      header: "Category Name",
      cell: ({ row }) => <span className={styles.categoryName}>{row.original.category}</span>,
    },
    {
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) => (
        <span className={styles.categoryDescription}>
          {row.original.description || "No description"}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      size: 112,
      minSize: 112,
      cell: ({ row }) => {
        const category = row.original
        return (
          <div className={styles.rowActions}>
            <Button
              variant="light"
              size="sm"
              className={styles.iconButton}
              aria-label={`Edit ${category.category}`}
              title={`Edit ${category.category}`}
              onClick={() => openEditDialog(category)}
            >
              <Pencil size={16} aria-hidden="true" />
            </Button>
            <Button
              variant="light"
              size="sm"
              className={`${styles.iconButton} ${styles.deleteButton}`}
              aria-label={`Delete ${category.category}`}
              title={`Delete ${category.category}`}
              disabled={deletingCategoryId === category.id}
              onClick={() => void handleDeleteCategory(category)}
            >
              <Trash size={16} aria-hidden="true" />
            </Button>
          </div>
        )
      },
    }
  ]

  const filteredCategories = useMemo(() => {
    const term = searchInput.trim().toLowerCase()
    if (!term) return categories
    return categories.filter(category =>
      category.category.toLowerCase().includes(term) ||
      category.description.toLowerCase().includes(term)
    )
  }, [categories, searchInput])

  const fetchCategories = useCallback(async () => {
    try {
      setIsLoading(true)
      const response = await customFetch<TestCategory[]>({
        path: '/categories',
      })
      setCategories(response)
    } catch {
      toast.error('Failed to load test categories')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchCategories()
  }, [fetchCategories])

  function resetDialog() {
    setIsDialogOpen(false)
    setEditingCategory(null)
    setNewCategory({ category: "", description: "" })
  }

  function openAddDialog() {
    setEditingCategory(null)
    setNewCategory({ category: "", description: "" })
    setIsDialogOpen(true)
  }

  function openEditDialog(category: TestCategory) {
    setEditingCategory(category)
    setNewCategory({
      category: category.category,
      description: category.description || "",
    })
    setIsDialogOpen(true)
  }

  async function handleSaveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const categoryName = newCategory.category.trim()
    const description = newCategory.description.trim()

    if (!categoryName) {
      toast.error('Category name is required')
      return
    }

    try {
      setIsSaving(true)
      if (editingCategory) {
        const response = await customPut<TestCategory>({
          path: `/categories/${editingCategory.id}`,
          body: {
            id: editingCategory.id,
            category: categoryName,
            description,
          },
        })
        setCategories(prev => prev.map(category =>
          category.id === editingCategory.id ? response : category
        ))
        toast.success('Test category updated')
      } else {
        const response = await customPost<TestCategory>({
          path: '/categories',
          body: { category: categoryName, description },
        })
        setCategories(prev => [...prev, response])
        toast.success('Test category added')
      }
      resetDialog()
    } catch {
      toast.error(editingCategory ? 'Failed to update category' : 'Failed to add category')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDeleteCategory(category: TestCategory) {
    if (!window.confirm(`Delete the "${category.category}" category?`)) return

    try {
      setDeletingCategoryId(category.id)
      await customDelete({ path: `/categories/${category.id}` })
      setCategories(prev => prev.filter(item => item.id !== category.id))
      toast.success('Test category deleted')
    } catch {
      toast.error('Failed to delete category')
    } finally {
      setDeletingCategoryId(null)
    }
  }

  return (
    <section className={styles.section} aria-labelledby="test-category-settings-title">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="test-category-settings-title" className={styles.sectionTitle}>Manage categories</h2>
          <p className={styles.sectionDescription}>
            Organize investigations by laboratory department.
          </p>
        </div>
        <Button type="button" className={styles.addButton} onClick={openAddDialog}>
          <Plus size={17} aria-hidden="true" />
          Add category
        </Button>
      </div>

      <div className={styles.toolbar}>
        <InputGroup className={styles.search}>
          <InputGroup.Text>
            <Search size={17} aria-hidden="true" />
          </InputGroup.Text>
          <Form.Control
            type="search"
            aria-label="Search categories"
            placeholder="Search category or description"
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
          />
          {searchInput && (
            <Button
              type="button"
              variant="outline-secondary"
              aria-label="Clear category search"
              onClick={() => setSearchInput("")}
            >
              <X size={17} aria-hidden="true" />
            </Button>
          )}
        </InputGroup>
        <div className={styles.resultCount} aria-live="polite">
          <strong>{filteredCategories.length}</strong>
          <span>
            {filteredCategories.length === categories.length
              ? ` ${categories.length === 1 ? 'category' : 'categories'}`
              : ` of ${categories.length} categories`}
          </span>
        </div>
      </div>

      <PrimeTable
        columns={columns}
        data={filteredCategories}
        wrapperClassName={styles.tableWrapper}
        pageCount={1}
        pagination={{ pageIndex: 0, pageSize: Math.max(filteredCategories.length, 1) }}
        onPaginationChange={() => { }}
        isLoading={isLoading}
      />

      <Modal
        show={isDialogOpen}
        onHide={() => {
          if (!isSaving) resetDialog()
        }}
        centered
        dialogClassName={styles.modalDialog}
        aria-labelledby="test-category-modal-title"
      >
        <Form onSubmit={handleSaveCategory}>
          <Modal.Header closeButton>
            <div>
              <Modal.Title id="test-category-modal-title">
                {editingCategory ? 'Edit category' : 'Add a category'}
              </Modal.Title>
              <p className={styles.modalDescription}>
                {editingCategory
                  ? 'Update the name or description for this category.'
                  : 'Add a category to organize laboratory investigations.'}
              </p>
            </div>
          </Modal.Header>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label htmlFor="test-category-name">Category name</Form.Label>
              <Form.Control
                id="test-category-name"
                value={newCategory.category}
                onChange={event => setNewCategory(prev => ({ ...prev, category: event.target.value }))}
                placeholder="e.g. Hematology"
                maxLength={100}
                required
                autoFocus
              />
            </Form.Group>
            <Form.Group>
              <Form.Label htmlFor="test-category-description">
                Description <span className="text-muted">(optional)</span>
              </Form.Label>
              <Form.Control
                id="test-category-description"
                as="textarea"
                rows={3}
                value={newCategory.description}
                onChange={event => setNewCategory(prev => ({ ...prev, description: event.target.value }))}
                placeholder="Briefly describe the investigations in this category"
                maxLength={500}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="button"
              variant="outline-secondary"
              onClick={resetDialog}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Saving...' : editingCategory ? 'Save changes' : 'Add category'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </section>
  )
}
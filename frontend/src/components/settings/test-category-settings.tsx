import { useState, useEffect } from "react"
import { Card, Button, Modal, Form, Table } from "react-bootstrap"
import { customFetch, customPost, customPut } from "@/lib/api"
import { PrimeTable } from "@/components/prime-table/PrimeTable"
import { ColumnDef } from "@tanstack/react-table"
import { Plus, Pencil, Trash } from "lucide-react"
import { toast } from "sonner"

interface TestCategory {
  id: number
  category: string
  description: string
}

export default function TestCategorySettings() {
  const [categories, setCategories] = useState<TestCategory[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [newCategory, setNewCategory] = useState({ category: "", description: "" })
  const [editingCategory, setEditingCategory] = useState<TestCategory | null>(null)

  const columns: ColumnDef<TestCategory>[] = [
    {
      accessorKey: "category",
      header: "Category Name",
    },
    {
      accessorKey: "description",
      header: "Description",
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const category = row.original
        return (
          <div className="d-flex align-items-center gap-2">
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => {
                setEditingCategory(category)
                setIsDialogOpen(true)
              }}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button variant="outline-danger" size="sm">
              <Trash className="h-4 w-4" />
            </Button>
          </div>
        )
      },
    }
  ]

  useEffect(() => {
    fetchCategories()
  }, [])

  useEffect(() => {
    if (editingCategory) {
      setNewCategory({
        category: editingCategory.category,
        description: editingCategory.description
      })
    }
  }, [editingCategory])

  async function fetchCategories() {
    try {
      setIsLoading(true)
      const response = await customFetch<TestCategory[]>({
        path: '/categories',
      })
      setCategories(response)
    } catch {
      console.error('Error fetching categories:')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleAddCategory() {
    try {
      setIsLoading(true)
      const response = await customPost<TestCategory>({
        path: '/categories',
        body: {
          category: newCategory.category,
          description: newCategory.description
        }
      })
      setCategories(prev => [...prev, response])
      setNewCategory({ category: "", description: "" })
      setIsDialogOpen(false)
    } catch {
      toast.error('Failed to add category')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleUpdateCategory() {
    try {
      setIsLoading(true)
      const response = await customPut<TestCategory>({
        path: `/categories/${editingCategory?.id}`,
        body: {
          category: newCategory.category,
          description: newCategory.description,
          id: editingCategory?.id
        }
      })
      setCategories(prev => prev.map(cat =>
        cat.id === editingCategory?.id ? response : cat
      ))
      setNewCategory({ category: "", description: "" })
      setEditingCategory(null)
      setIsDialogOpen(false)
    } catch {
      toast.error('Failed to update category')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <Card>
        <Card.Header>
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <Card.Title>Test Category Settings</Card.Title>
              <div className="text-muted small">Manage test categories and classifications</div>
            </div>
            <Button size="sm" onClick={() => setIsDialogOpen(true)}>
              <Plus className="me-2" size={16} />
              Add Category
            </Button>
          </div>
        </Card.Header>
        <Card.Body>
          <PrimeTable
            columns={columns}
            data={categories}
            pageCount={1}
            pagination={{ pageIndex: 0, pageSize: categories.length }}
            onPaginationChange={() => { }}
            isLoading={isLoading}
          />
        </Card.Body>
      </Card>

      <Modal show={isDialogOpen} onHide={() => {
        setIsDialogOpen(false)
        setEditingCategory(null)
        setNewCategory({ category: "", description: "" })
      }}>
        <Modal.Header closeButton>
          <Modal.Title>{editingCategory ? 'Edit Category' : 'Add New Category'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Category Name</Form.Label>
              <Form.Control
                value={newCategory.category}
                onChange={(e) => setNewCategory(prev => ({ ...prev, category: e.target.value }))}
                placeholder="Enter category name"
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Description</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={newCategory.description}
                onChange={(e) => setNewCategory(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Enter category description"
              />
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setIsDialogOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={editingCategory ? handleUpdateCategory : handleAddCategory}
            disabled={isLoading}
          >
            {isLoading ? "Saving..." : (editingCategory ? "Update" : "Add Category")}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
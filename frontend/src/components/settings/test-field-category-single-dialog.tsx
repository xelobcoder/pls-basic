"use client"
import { useEffect, useState } from "react"
import { customDelete, customPost, customPut } from "@/lib/api"
import { Pencil, Trash } from "lucide-react"
import { Modal, Button, Form } from "react-bootstrap"
import { toast } from "sonner"

interface CategoryFormValues {
  id?: number
  name: string
  testId: string
}

interface Category {
  id: number
  name: string
  testId: string
  createdBy: number
}

export function TestCategoryDialog({
  open,
  onOpenChange,
  selectedCategory,
  testcreationrulecategories,
  fetchCategories,
  testId,
  apiBasePath = "/testcreationrulecategories"
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedCategory?: CategoryFormValues
  testId: string
  testcreationrulecategories: Category[],
  fetchCategories: () => Promise<void>
  apiBasePath?: string
}) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [formData, setFormData] = useState<{
    id?: number
    name: string
    testId: string
    createdBy: number
  }>({
    name: "",
    testId: testId,
    createdBy: 10
  })

  const [categories, setCategories] = useState<Category[]>(testcreationrulecategories)

  useEffect(() => {
    if (selectedCategory) {
      setFormData({
        id: selectedCategory.id,
        name: selectedCategory.name,
        testId: testId,
        createdBy: 10
      })
    } else {
      setFormData({
        name: "",
        testId: testId,
        createdBy: 10
      })
    }
  }, [selectedCategory, testId])



  const handleDelete = async (id: number) => {
    try {
      const { message } = await customDelete<{ message: string }>({
        path: `${apiBasePath}/${id}`,
      })
      setCategories(prev => prev.filter(cat => cat.id !== id))
      toast.success(message)
    } catch {
      toast.error("Failed to delete category")
    }
  }

  const handleEdit = (category: Category) => {
    setFormData({
      id: category.id,
      name: category.name,
      testId: category.testId,
      createdBy: category.createdBy
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (formData.name.length < 2) {
      setError("Category name must be at least 2 characters")
      return
    }

    try {
      setIsLoading(true)
      if (formData.id) {
        await customPut({
          path: `${apiBasePath}/${formData.id}`,
          body: formData,
          headers: {
            'Content-Type': 'application/json'
          }
        })
        toast.success("Category updated successfully")
      } else {
        await customPost({
          path: apiBasePath,
          body: formData,
          headers: {
            'Content-Type': 'application/json'
          }
        })
        toast.success("Category created successfully")
      }
      fetchCategories()
      onOpenChange(false)
      setFormData({ name: "", testId: testId, createdBy: 10 })
    } catch {
      console.error('Error:', error)
      toast.error(formData.id ? "Failed to update category" : "Failed to create category")
    } finally {
      setIsLoading(false)
    }
  }



  return (
    <Modal show={open} onHide={() => onOpenChange(false)} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>
          {selectedCategory ? "Edit Category" : "Add New Category"}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form onSubmit={handleSubmit}>
          <Form.Group className="mb-3">
            <Form.Label>Category Name</Form.Label>
            <Form.Control
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter category name"
              isInvalid={!!error}
            />
            <Form.Control.Feedback type="invalid">
              {error}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Add categories list */}
          <div className="mt-4">
            <h5 className="mb-3">Existing Categories</h5>
            <div className="list-group">
              {categories.map((category) => (
                <div key={category.id} className="list-group-item d-flex justify-content-between align-items-center">
                  <span>{category.name}</span>
                  <div className="d-flex gap-2">
                    <Button
                      variant="outline-primary"
                      size="sm"
                      onClick={() => handleEdit(category)}
                    >
                      <Pencil size={16} />
                    </Button>
                    <Button
                      variant="outline-danger"
                      size="sm"
                      onClick={() => handleDelete(category.id)}
                    >
                      <Trash size={16} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Form>
      </Modal.Body>
      <Modal.Footer>
        <Button
          variant="outline-secondary"
          size="sm"
          onClick={() => onOpenChange(false)}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button type="submit" variant="outline-primary" size="sm" onClick={handleSubmit} disabled={isLoading}>
          {isLoading ? "Saving..." : "Save"}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
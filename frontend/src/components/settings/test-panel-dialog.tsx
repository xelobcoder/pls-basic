import { Modal, Button, Form, Spinner } from "react-bootstrap"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { TestPanel, Category } from "./types"
import { RichTextEditor } from "@/components/editor/RichTextEditor"
import { useEffect } from "react"

const testPanelSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  category: z.number().min(1, "Category is required"),
  hasDrugs: z.boolean(),
  price: z.number().min(0, "Price must be positive"),
  corporatePrice: z.number().min(0, "Corporate price must be positive"),
  nhisPrice: z.number().min(0, "NHIS price must be positive"),
  phisPrice: z.number().min(0, "PHIS price must be positive"),
  staffPrice: z.number().min(0, "Staff price must be positive"),
  insurancePrice: z.number().min(0, "Insurance price must be positive"),
  partnerPrice: z.number().min(0, "Partner price must be positive"),
  reportTitle: z.string().max(300).optional(),
  method: z.string().max(300).optional(),
  instrumentation: z.string().max(300).optional(),
  useLiterature: z.boolean(),
  literature: z.string().optional(),
})

type TestPanelFormValues = z.infer<typeof testPanelSchema>

interface TestPanelDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedPanel: TestPanel | null
  categories: Category[]
  onSubmit: (values: TestPanelFormValues) => Promise<void>
  isLoading: boolean
}

export function TestPanelDialog({
  open,
  onOpenChange,
  selectedPanel,
  categories,
  onSubmit,
  isLoading
}: TestPanelDialogProps) {
  const form = useForm<z.infer<typeof testPanelSchema>>({
    resolver: zodResolver(testPanelSchema),
    defaultValues: {
      name: selectedPanel?.name || "",
      category: selectedPanel?.category || 0,
      hasDrugs: selectedPanel?.hasDrugs || false,
      price: selectedPanel?.price || 0,
      corporatePrice: selectedPanel?.corporatePrice || 0,
      nhisPrice: selectedPanel?.nhisPrice || 0,
      phisPrice: selectedPanel?.phisPrice || 0,
      staffPrice: selectedPanel?.staffPrice || 0,
      insurancePrice: selectedPanel?.insurancePrice || 0,
      partnerPrice: selectedPanel?.partnerPrice || 0,
      reportTitle: selectedPanel?.reportTitle || "",
      method: selectedPanel?.method || "",
      instrumentation: selectedPanel?.instrumentation || "",
      useLiterature: selectedPanel?.useLiterature || false,
      literature: selectedPanel?.literature || "",
    },
  })

  // Reset form when selectedPanel changes
  useEffect(() => {
    if (selectedPanel) {
      form.reset({
        name: selectedPanel.name,
        category: selectedPanel.category,
        hasDrugs: selectedPanel.hasDrugs,
        price: selectedPanel.price,
        corporatePrice: selectedPanel.corporatePrice,
        nhisPrice: selectedPanel.nhisPrice,
        phisPrice: selectedPanel.phisPrice,
        staffPrice: selectedPanel.staffPrice,
        insurancePrice: selectedPanel.insurancePrice,
        partnerPrice: selectedPanel.partnerPrice,
        reportTitle: selectedPanel.reportTitle || "",
        method: selectedPanel.method || "",
        instrumentation: selectedPanel.instrumentation || "",
        useLiterature: selectedPanel.useLiterature || false,
        literature: selectedPanel.literature || "",
      })
    } else {
      form.reset({
        name: "",
        category: 0,
        hasDrugs: false,
        price: 0,
        corporatePrice: 0,
        nhisPrice: 0,
        phisPrice: 0,
        staffPrice: 0,
        insurancePrice: 0,
        partnerPrice: 0,
        reportTitle: "",
        method: "",
        instrumentation: "",
        useLiterature: false,
        literature: "",
      })
    }
  }, [selectedPanel, form])

  return (
    <Modal show={open} onHide={() => onOpenChange(false)}>
      <Modal.Header closeButton>
        <Modal.Title>
          {selectedPanel ? "Edit Test Panel" : "Create Test Panel"}
        </Modal.Title>
      </Modal.Header>
      <Form onSubmit={form.handleSubmit(onSubmit)}>
        <Modal.Body>
          <div className="mb-3">
            <Form.Label>Name</Form.Label>
            <Form.Control
              {...form.register("name")}
              isInvalid={!!form.formState.errors.name}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.name?.message}
            </Form.Control.Feedback>
          </div>

          <div className="mb-3">
            <Form.Label>Category</Form.Label>
            <Form.Select
              {...form.register("category", { valueAsNumber: true })}
              isInvalid={!!form.formState.errors.category}
            >
              <option value={0}>Select Category</option>
              {categories.map(category => (
                <option key={category.id} value={category.id}>
                  {category.category}
                </option>
              ))}
            </Form.Select>
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.category?.message}
            </Form.Control.Feedback>
          </div>

          <div className="mb-3">
            <Form.Check
              type="checkbox"
              id="hasDrugs"
              label="This test has drug sensitivity/reactivity options"
              checked={form.watch("hasDrugs")}
              onChange={e => form.setValue("hasDrugs", e.target.checked)}
            />
          </div>

          <div className="border rounded p-3 mb-3 bg-light">
            <div className="fw-semibold small text-uppercase text-muted mb-2">Report Content</div>
            <div className="mb-3">
              <Form.Label>Report Title</Form.Label>
              <Form.Control
                {...form.register("reportTitle")}
                placeholder={form.watch("name") || "Defaults to the test name"}
              />
            </div>
            <div className="mb-3">
              <Form.Label>Method</Form.Label>
              <Form.Control {...form.register("method")} placeholder="Automated analyser" />
            </div>
            <div className="mb-3">
              <Form.Label>Instrumentation</Form.Label>
              <Form.Control {...form.register("instrumentation")} placeholder="Instrument name and model" />
            </div>
            <Form.Check
              type="checkbox"
              id="useLiterature"
              label="Include clinical literature on the report"
              checked={form.watch("useLiterature")}
              onChange={e => form.setValue("useLiterature", e.target.checked)}
              className="mb-2"
            />
            <Form.Label className="small fw-semibold">Clinical Notes / Literature</Form.Label>
            <RichTextEditor
              value={form.watch("literature") || ""}
              onChange={html => form.setValue("literature", html, { shouldDirty: true })}
              placeholder="Clinical literature or interpretation guidance"
              minHeight={150}
            />
          </div>

          <div className="mb-3">
            <Form.Label>Price</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              {...form.register("price", { valueAsNumber: true })}
              isInvalid={!!form.formState.errors.price}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.price?.message}
            </Form.Control.Feedback>
          </div>

          <div className="mb-3">
            <Form.Label>Corporate Price</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              {...form.register("corporatePrice", { valueAsNumber: true })}
              isInvalid={!!form.formState.errors.corporatePrice}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.corporatePrice?.message}
            </Form.Control.Feedback>
          </div>

          <div className="mb-3">
            <Form.Label>NHIS Price</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              {...form.register("nhisPrice", { valueAsNumber: true })}
              isInvalid={!!form.formState.errors.nhisPrice}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.nhisPrice?.message}
            </Form.Control.Feedback>
          </div>

          <div className="mb-3">
            <Form.Label>PHIS Price</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              {...form.register("phisPrice", { valueAsNumber: true })}
              isInvalid={!!form.formState.errors.phisPrice}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.phisPrice?.message}
            </Form.Control.Feedback>
          </div>

          <div className="mb-3">
            <Form.Label>Staff Price</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              {...form.register("staffPrice", { valueAsNumber: true })}
              isInvalid={!!form.formState.errors.staffPrice}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.staffPrice?.message}
            </Form.Control.Feedback>
          </div>

          <div className="mb-3">
            <Form.Label>Insurance Price</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              {...form.register("insurancePrice", { valueAsNumber: true })}
              isInvalid={!!form.formState.errors.insurancePrice}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.insurancePrice?.message}
            </Form.Control.Feedback>
          </div>

          <div className="mb-3">
            <Form.Label>Partner Price</Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              {...form.register("partnerPrice", { valueAsNumber: true })}
              isInvalid={!!form.formState.errors.partnerPrice}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.partnerPrice?.message}
            </Form.Control.Feedback>
          </div>

        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="outline-primary" size="sm" disabled={isLoading}>
            {isLoading && <Spinner animation="border" size="sm" className="me-2" />}
            {isLoading ? "Saving..." : (selectedPanel ? "Update" : "Create")}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}
import { useEffect } from "react"
import { Button, Form, Spinner } from "react-bootstrap"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { ArrowLeft, DollarSign, FileText, FlaskConical, Save } from "lucide-react"
import { RichTextEditor } from "@/components/editor/RichTextEditor"
import { Category, TestPanel } from "./types"

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  category: z.number().min(1, "Category is required"),
  hasDrugs: z.boolean(),
  isService: z.boolean(),
  price: z.number().min(0, "Price must be 0 or greater"),
  corporatePrice: z.number().min(0, "Corporate price must be 0 or greater"),
  nhisPrice: z.number().min(0, "NHIS price must be 0 or greater"),
  phisPrice: z.number().min(0, "PHIS price must be 0 or greater"),
  staffPrice: z.number().min(0, "Staff price must be 0 or greater"),
  insurancePrice: z.number().min(0, "Insurance price must be 0 or greater"),
  partnerPrice: z.number().min(0, "Partner price must be 0 or greater"),
  reportTitle: z.string().max(300).optional(),
  method: z.string().max(300).optional(),
  instrumentation: z.string().max(300).optional(),
  useLiterature: z.boolean(),
  literature: z.string().optional(),
})

export type TestPanelFormValues = z.infer<typeof formSchema>

interface TestPanelFormProps {
  initialPanel?: TestPanel | null
  categories: Category[]
  isSubmitting: boolean
  onCancel: () => void
  onSubmit: (values: TestPanelFormValues) => Promise<void>
  submitLabel: string
}

const PRICE_INPUTS: Array<{ name: keyof TestPanelFormValues; label: string }> = [
  { name: "price", label: "Standard Price (GHS)" },
  { name: "corporatePrice", label: "Corporate Price (GHS)" },
  { name: "nhisPrice", label: "NHIS Price (GHS)" },
  { name: "phisPrice", label: "PHIS Price (GHS)" },
  { name: "staffPrice", label: "Staff Price (GHS)" },
  { name: "insurancePrice", label: "Insurance Price (GHS)" },
  { name: "partnerPrice", label: "Partner Price (GHS)" },
]

export function TestPanelForm({
  initialPanel,
  categories,
  isSubmitting,
  onCancel,
  onSubmit,
  submitLabel,
}: TestPanelFormProps) {
  const form = useForm<TestPanelFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: initialPanel?.name || "",
      category: initialPanel?.category || 0,
      hasDrugs: initialPanel?.hasDrugs || false,
      isService: initialPanel?.isService || false,
      price: initialPanel?.price || 0,
      corporatePrice: initialPanel?.corporatePrice || 0,
      nhisPrice: initialPanel?.nhisPrice || 0,
      phisPrice: initialPanel?.phisPrice || 0,
      staffPrice: initialPanel?.staffPrice || 0,
      insurancePrice: initialPanel?.insurancePrice || 0,
      partnerPrice: initialPanel?.partnerPrice || 0,
      reportTitle: initialPanel?.reportTitle || "",
      method: initialPanel?.method || "",
      instrumentation: initialPanel?.instrumentation || "",
      useLiterature: initialPanel?.useLiterature || false,
      literature: initialPanel?.literature || "",
    },
  })

  useEffect(() => {
    if (!initialPanel) return
    form.reset({
      name: initialPanel.name,
      category: initialPanel.category,
      hasDrugs: initialPanel.hasDrugs,
      isService: initialPanel.isService || false,
      price: initialPanel.price,
      corporatePrice: initialPanel.corporatePrice,
      nhisPrice: initialPanel.nhisPrice,
      phisPrice: initialPanel.phisPrice,
      staffPrice: initialPanel.staffPrice,
      insurancePrice: initialPanel.insurancePrice,
      partnerPrice: initialPanel.partnerPrice,
      reportTitle: initialPanel.reportTitle || "",
      method: initialPanel.method || "",
      instrumentation: initialPanel.instrumentation || "",
      useLiterature: initialPanel.useLiterature || false,
      literature: initialPanel.literature || "",
    })
  }, [initialPanel, form])

  return (
    <Form onSubmit={form.handleSubmit(onSubmit)} className="d-flex flex-column gap-4">
      {/* Basic Information */}
      <div className="pls-card">
        <div className="px-4 py-3 border-bottom d-flex align-items-center gap-2">
          <FlaskConical size={16} style={{ color: "var(--theme-accent)" }} />
          <h2 className="mb-0" style={{ fontSize: 15, fontWeight: 700 }}>
            Panel Identity &amp; Category
          </h2>
        </div>
        <div className="p-4">
          <div className="row g-3">
            <div className="col-md-7">
              <Form.Group controlId="panel-name">
                <Form.Label>Test Panel Name <span className="text-danger">*</span></Form.Label>
                <Form.Control
                  placeholder="e.g. Full Blood Count, Liver Function Test"
                  {...form.register("name")}
                  isInvalid={!!form.formState.errors.name}
                />
                <Form.Control.Feedback type="invalid">
                  {form.formState.errors.name?.message}
                </Form.Control.Feedback>
              </Form.Group>
            </div>
            <div className="col-md-5">
              <Form.Group controlId="panel-category">
                <Form.Label>Category <span className="text-danger">*</span></Form.Label>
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
              </Form.Group>
            </div>
            <div className="col-12 d-flex flex-column gap-2">
              <Form.Check
                type="checkbox"
                id="isService"
                label="Non-lab service (consultation, procedure, or fee — billed without laboratory testing)"
                checked={form.watch("isService")}
                onChange={e => form.setValue("isService", e.target.checked)}
              />
              {!form.watch("isService") && (
                <Form.Check
                  type="checkbox"
                  id="hasDrugs"
                  label="This test includes antimicrobial susceptibility / drug sensitivity options"
                  checked={form.watch("hasDrugs")}
                  onChange={e => form.setValue("hasDrugs", e.target.checked)}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Report Content */}
      <div className="pls-card">
        <div className="px-4 py-3 border-bottom d-flex align-items-center gap-2">
          <FileText size={16} style={{ color: "var(--theme-accent)" }} />
          <h2 className="mb-0" style={{ fontSize: 15, fontWeight: 700 }}>
            Report Presentation &amp; Clinical Notes
          </h2>
        </div>
        <div className="p-4">
          <div className="row g-3">
            <div className="col-md-4">
              <Form.Group controlId="panel-report-title">
                <Form.Label>Report Title</Form.Label>
                <Form.Control
                  {...form.register("reportTitle")}
                  placeholder={form.watch("name") || "Defaults to the test name"}
                />
              </Form.Group>
            </div>
            <div className="col-md-4">
              <Form.Group controlId="panel-method">
                <Form.Label>Method</Form.Label>
                <Form.Control {...form.register("method")} placeholder="e.g. Automated analyser" />
              </Form.Group>
            </div>
            <div className="col-md-4">
              <Form.Group controlId="panel-instrumentation">
                <Form.Label>Instrumentation</Form.Label>
                <Form.Control {...form.register("instrumentation")} placeholder="Instrument name & model" />
              </Form.Group>
            </div>
            <div className="col-12">
              <Form.Check
                type="checkbox"
                id="useLiterature"
                label="Include clinical literature / interpretation guidance on the printed report"
                checked={form.watch("useLiterature")}
                onChange={e => form.setValue("useLiterature", e.target.checked)}
                className="mb-2"
              />
              <Form.Label className="small fw-semibold">Clinical Notes / Literature</Form.Label>
              <RichTextEditor
                value={form.watch("literature") || ""}
                onChange={html => form.setValue("literature", html, { shouldDirty: true })}
                placeholder="Enter clinical literature, tables, or interpretation notes..."
                minHeight={180}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Pricing Tiers */}
      <div className="pls-card">
        <div className="px-4 py-3 border-bottom d-flex align-items-center gap-2">
          <DollarSign size={16} style={{ color: "var(--theme-accent)" }} />
          <h2 className="mb-0" style={{ fontSize: 15, fontWeight: 700 }}>
            Pricing Tiers
          </h2>
        </div>
        <div className="p-4">
          <div className="row g-3">
            {PRICE_INPUTS.map(field => {
              const error = form.formState.errors[field.name]
              return (
                <div className="col-6 col-md-4 col-lg-3" key={field.name}>
                  <Form.Group controlId={`panel-${field.name}`}>
                    <Form.Label>{field.label}</Form.Label>
                    <Form.Control
                      type="number"
                      min="0"
                      step="0.01"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                      {...form.register(field.name, { valueAsNumber: true })}
                      isInvalid={!!error}
                    />
                    <Form.Control.Feedback type="invalid">
                      {error?.message as string | undefined}
                    </Form.Control.Feedback>
                  </Form.Group>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="d-flex justify-content-end gap-2">
        <Button variant="outline-secondary" size="sm" onClick={onCancel} disabled={isSubmitting} className="d-inline-flex align-items-center gap-1 px-3">
          <ArrowLeft size={14} /> Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={isSubmitting} className="d-inline-flex align-items-center gap-2 px-4">
          {isSubmitting ? <Spinner animation="border" size="sm" /> : <Save size={14} />}
          {isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </div>
    </Form>
  )
}

"use client"
import { useEffect } from "react"
import { Modal, Button, Form, Spinner } from "react-bootstrap"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"

const parameterSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  value: z.string().optional(),
  hasUnits: z.boolean(),
  units: z.string().optional(),
  plan: z.enum(["input", "textReference", "options", "plain", "limits", "fetalBiometry", "greaterLess", "greaterLessEqualTo", "time", "ultrasoundFields", "datetime", "date"], {
    required_error: "Parameter type is required",
    invalid_type_error: "Invalid parameter type",
  }),
  plain: z.string().optional(),
  ordering: z.number().min(0, "Order must be a non-negative number"),
  textReference: z.string().optional(),
  upperLimit: z.string().optional(),
  lowerLimit: z.string().optional(),
  upperLimitMale: z.string().optional(),
  lowerLimitMale: z.string().optional(),
  upperLimitFemale: z.string().optional(),
  lowerLimitFemale: z.string().optional(),
  upperLimitChildren: z.string().optional(),
  lowerLimitChildren: z.string().optional(),
  upperLimitNeonates: z.string().optional(),
  lowerLimitNeonates: z.string().optional(),
  underCategory: z.boolean(),
  categoryId: z.number().optional(),
  options: z.string().optional(),
}).refine((data) => {
  if (data.plan === 'options' && (!data.options || data.options.split(',').length < 2)) {
    return false
  }
  return true
}, {
  message: "At least 2 comma-separated options required",
  path: ["options"]
}).refine((data) => {
  if ((data.plan === 'greaterLess' || data.plan === 'greaterLessEqualTo') && !data.textReference) {
    return false
  }
  return true
}, {
  message: "Reference value is required for compare type",
  path: ["textReference"]
}).refine((data) => {
  if (data.underCategory && !data.categoryId) {
    return false
  }
  return true
}, {
  message: "Category ID required when under category",
  path: ["categoryId"]
})

type ParameterFormValues = z.infer<typeof parameterSchema>

interface Category {
  id: number
  name: string
  testId: string
}

const EMPTY_DEFAULTS: ParameterFormValues = {
  name: "",
  value: "",
  hasUnits: false,
  units: "",
  plan: "input",
  plain: "",
  ordering: 0,
  textReference: "",
  upperLimit: "",
  lowerLimit: "",
  upperLimitMale: "",
  lowerLimitMale: "",
  upperLimitFemale: "",
  lowerLimitFemale: "",
  upperLimitChildren: "",
  lowerLimitChildren: "",
  upperLimitNeonates: "",
  lowerLimitNeonates: "",
  underCategory: false,
  categoryId: undefined,
  options: "",
}

export function TestParameterDialog({
  open,
  onOpenChange,
  selectedParameter,
  onSubmit,
  testcreationrulecategories,
  isLoading,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedParameter?: z.infer<typeof parameterSchema>
  onSubmit: (values: z.infer<typeof parameterSchema>) => void
  isLoading: boolean
  testId: string
  testcreationrulecategories: Category[]
}) {
  const form = useForm<ParameterFormValues>({
    resolver: zodResolver(parameterSchema),
    defaultValues: EMPTY_DEFAULTS,
  })

  useEffect(() => {
    if (selectedParameter) {
      form.reset({
        ...EMPTY_DEFAULTS,
        ...selectedParameter,
        categoryId: selectedParameter.categoryId || undefined,
        underCategory: selectedParameter.categoryId ? true : false,
      })
    } else {
      form.reset(EMPTY_DEFAULTS)
    }
  }, [selectedParameter])

  const plan = form.watch("plan")

  return (
    <Modal show={open} onHide={() => onOpenChange(false)} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>
          {selectedParameter ? "Edit Parameter" : "Add New Parameter"}
        </Modal.Title>
      </Modal.Header>
      <Form onSubmit={form.handleSubmit(onSubmit)}>
        <Modal.Body>
          <div className="mb-3">
            <Form.Label>Parameter Name</Form.Label>
            <Form.Control
              {...form.register("name")}
              placeholder="Enter parameter name"
              isInvalid={!!form.formState.errors.name}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.name?.message}
            </Form.Control.Feedback>
          </div>

          <div className="mb-3">
            <Form.Label>Type</Form.Label>
            <Form.Select
              value={plan}
              onChange={(e) => form.setValue("plan", e.target.value as ParameterFormValues["plan"])}
            >
              <option value="input">Input (Single Line)</option>
              <option value="plain">Plain (Text Area)</option>
              <option value="options">Dropdown (Options)</option>
              <option value="textReference">Text Reference</option>
              <option value="limits">Range / Limits</option>
              <option value="greaterLess">Compare (&gt; / &lt;)</option>
              <option value="greaterLessEqualTo">Compare (&gt;= / &lt;=)</option>
              <option value="fetalBiometry">Fetal Biometry (Hadlock)</option>
              <option value="ultrasoundFields">Ultrasound Fields</option>
              <option value="time">Time</option>
              <option value="datetime">Date &amp; Time</option>
              <option value="date">Date</option>
            </Form.Select>
          </div>

          <div className="mb-3">
            <Form.Check
              type="switch"
              id="hasUnits"
              label="Has Units"
              checked={form.watch("hasUnits")}
              onChange={(e) => form.setValue("hasUnits", (e.target as HTMLInputElement).checked)}
            />
          </div>

          {form.watch("hasUnits") && (
            <div className="mb-3">
              <Form.Label>Units</Form.Label>
              <Form.Control
                {...form.register("units")}
                placeholder="Enter units (e.g. mg/dL)"
              />
            </div>
          )}

          <div className="mb-3">
            <Form.Label>Order</Form.Label>
            <Form.Control
              type="number"
              {...form.register("ordering", { valueAsNumber: true })}
              placeholder="Enter order"
              isInvalid={!!form.formState.errors.ordering}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.ordering?.message}
            </Form.Control.Feedback>
          </div>

          {(plan === 'textReference') && (
            <div className="mb-3">
              <Form.Label>Text Reference</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                {...form.register("textReference")}
                placeholder="Male: 388-8882; Female: No mps"
                isInvalid={!!form.formState.errors.textReference}
              />
              <Form.Text className="text-muted">
                Format: Label: Value; Label2: Value2
              </Form.Text>
              <Form.Control.Feedback type="invalid">
                {form.formState.errors.textReference?.message}
              </Form.Control.Feedback>
            </div>
          )}

          {plan === 'plain' && (
            <div className="mb-3">
              <Form.Label>Plain Text</Form.Label>
              <Form.Control
                {...form.register("plain")}
                placeholder="Enter plain text"
              />
            </div>
          )}

          {plan === 'options' && (
            <div className="mb-3">
              <Form.Label>Options (comma separated)</Form.Label>
              <Form.Control
                {...form.register("options")}
                placeholder="Option1, Option2, Option3"
                isInvalid={!!form.formState.errors.options}
              />
              <Form.Text className="text-muted">Separate options with commas</Form.Text>
              <Form.Control.Feedback type="invalid">
                {form.formState.errors.options?.message}
              </Form.Control.Feedback>
            </div>
          )}

          {(plan === 'greaterLess' || plan === 'greaterLessEqualTo') && (
            <div className="mb-3">
              <Form.Label>
                {plan === 'greaterLess' ? 'Reference Value (e.g. >5 or <10)' : 'Reference Value (e.g. >=5 or <=10)'}
              </Form.Label>
              <Form.Control
                {...form.register("textReference")}
                placeholder={plan === 'greaterLess' ? ">5 or <10" : ">=5 or <=10"}
                isInvalid={!!form.formState.errors.textReference}
              />
              <Form.Control.Feedback type="invalid">
                {form.formState.errors.textReference?.message}
              </Form.Control.Feedback>
            </div>
          )}

          {plan === 'limits' && (
            <div>
              <Form.Label className="fw-semibold">Reference Ranges</Form.Label>
              <table className="table table-sm table-bordered mb-2" style={{ fontSize: '0.85rem' }}>
                <thead className="table-light">
                  <tr>
                    <th style={{ width: '90px' }}>Group</th>
                    <th>Min</th>
                    <th>Max</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="text-muted">Male</td>
                    <td><Form.Control size="sm" {...form.register("lowerLimitMale")} placeholder="Min" /></td>
                    <td><Form.Control size="sm" {...form.register("upperLimitMale")} placeholder="Max" /></td>
                  </tr>
                  <tr>
                    <td className="text-muted">Female</td>
                    <td><Form.Control size="sm" {...form.register("lowerLimitFemale")} placeholder="Min" /></td>
                    <td><Form.Control size="sm" {...form.register("upperLimitFemale")} placeholder="Max" /></td>
                  </tr>
                  <tr>
                    <td className="text-muted">Children</td>
                    <td><Form.Control size="sm" {...form.register("lowerLimitChildren")} placeholder="Min" /></td>
                    <td><Form.Control size="sm" {...form.register("upperLimitChildren")} placeholder="Max" /></td>
                  </tr>
                  <tr>
                    <td className="text-muted">Neonate</td>
                    <td><Form.Control size="sm" {...form.register("lowerLimitNeonates")} placeholder="Min" /></td>
                    <td><Form.Control size="sm" {...form.register("upperLimitNeonates")} placeholder="Max" /></td>
                  </tr>
                  <tr className="table-secondary">
                    <td className="text-muted" style={{ fontSize: '0.75rem' }}>General</td>
                    <td><Form.Control size="sm" {...form.register("lowerLimit")} placeholder="Min" /></td>
                    <td><Form.Control size="sm" {...form.register("upperLimit")} placeholder="Max" /></td>
                  </tr>
                </tbody>
              </table>
              <Form.Text className="text-muted">Leave general blank if demographic ranges are set.</Form.Text>
            </div>
          )}

          {plan === 'fetalBiometry' && (
            <div className="mb-3 alert alert-info py-2">
              Uses BPD, FL, HC, AC with Hadlock EFW in result entry.
            </div>
          )}

          <div className="mb-3 mt-3">
            <Form.Check
              type="switch"
              id="underCategory"
              label="Under Category"
              checked={form.watch("underCategory")}
              onChange={(e) => form.setValue("underCategory", (e.target as HTMLInputElement).checked)}
            />
          </div>

          {form.watch("underCategory") && (
            <div className="mb-3">
              <Form.Label>Category</Form.Label>
              <Form.Select
                value={form.watch("categoryId")?.toString() || ""}
                onChange={(e) => form.setValue("categoryId", e.target.value ? parseInt(e.target.value) : undefined)}
                isInvalid={!!form.formState.errors.categoryId}
              >
                <option value="">Select a category</option>
                {testcreationrulecategories.map((category) => (
                  <option key={category.id} value={category.id.toString()}>
                    {category.name}
                  </option>
                ))}
              </Form.Select>
              <Form.Control.Feedback type="invalid">
                {form.formState.errors.categoryId?.message}
              </Form.Control.Feedback>
            </div>
          )}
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
          <Button type="submit" variant="outline-primary" size="sm" disabled={isLoading}>
            {isLoading && <Spinner animation="border" size="sm" className="me-2" />}
            {isLoading ? "Saving..." : "Save"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}


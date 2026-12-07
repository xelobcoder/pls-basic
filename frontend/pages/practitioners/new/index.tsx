"use client"
import { useState } from "react"
import { useRouter } from "next/router"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { customFetch, customPost } from "@/lib/api"
import { toast } from "sonner"
import { Button, Form, Spinner } from "react-bootstrap"
import { useEffect } from "react"

const occupations = [
  "doctor",
  "nurse",
  "technician",
  "pharmacist",
  "therapist",
  "lab_technician",
  "radiologist",
  "administrator",
  "others",
] as const

export type Title = "Dr." | "Prof." | "Mr." | "Mrs." | "Ms." | "Sir";
const titles: Title[] = ["Dr.", "Prof.", "Mr.", "Mrs.", "Ms.", "Sir"];

const formSchema = z.object({
  organizationId: z.number().optional(),
  title: z.enum(["Dr.", "Prof.", "Mr.", "Mrs.", "Ms.", "Sir"]).optional(),
  firstName: z.string().min(2, "First name is required"),
  lastName: z.string().min(2, "Last name is required"),
  occupation: z.enum(occupations),
  phone: z.string().regex(/^\d{10,15}$/, "Invalid phone number").optional().or(z.literal("")),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  commission_rate: z.number().min(0, "Commission must be 0 or greater").optional()
})

type FormValues = z.infer<typeof formSchema>

export default function NewPractitionerPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [organizations, setOrganizations] = useState<{ id: number; name: string }[]>([])

  useEffect(() => {
    async function fetchOrganizations() {
      try {
        const response = await customFetch<{ data: { id: number; name: string }[] }>({
          path: "/organizations",
          params: { pageSize: 100 }
        })
        setOrganizations(response.data)
      } catch {
        toast.error("Failed to load organizations")
      }
    }
    fetchOrganizations()
  }, [])

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      organizationId: undefined,
      title: undefined,
      firstName: "",
      lastName: "",
      occupation: "doctor",
      phone: "",
      email: "",
      commission_rate: 0,
    },
  })

  async function onSubmit(values: FormValues) {
    try {
      setLoading(true)
      const submitData = {
        ...values,
        email: values.email ? values.email : null,
        phone: values.phone ? values.phone : null,
      }
      await customPost({
        path: "/practitioners",
        body: submitData,
      })
      toast.success("Practitioner created successfully")
      router.push("/practitioners")
    } catch {
      toast.error("Failed to create practitioner")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="pls-page-container">
      <div className="pls-form-surface">
        <div className="mb-4 pb-3 border-bottom d-flex justify-content-between align-items-center">
          <div>
            <h1 className="h5 fw-bold mb-1" style={{ color: '#111827' }}>Create New Practitioner</h1>
            <p className="text-muted small mb-0">Register a referring clinician or medical practitioner.</p>
          </div>
          <Button variant="outline-secondary" size="sm" onClick={() => router.push("/practitioners")}>
            Back to Practitioners
          </Button>
        </div>
        <Form onSubmit={form.handleSubmit(onSubmit)}>
            <div className="row g-3">
              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Organization</Form.Label>
                  <Form.Select
                    {...form.register("organizationId", { valueAsNumber: true })}
                    isInvalid={!!form.formState.errors.organizationId}
                  >
                    <option value="">Select organization</option>
                    <option value="0">None</option>
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {form.formState.errors.organizationId?.message as string}
                  </Form.Control.Feedback>
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Title</Form.Label>
                  <Form.Select
                    {...form.register("title")}
                    isInvalid={!!form.formState.errors.title}
                  >
                    <option value="">Select title</option>
                    {titles.map((title) => (
                      <option key={title} value={title}>
                        {title}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {form.formState.errors.title?.message as string}
                  </Form.Control.Feedback>
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>First Name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    {...form.register("firstName")}
                    placeholder="First name"
                    isInvalid={!!form.formState.errors.firstName}
                  />
                  <Form.Control.Feedback type="invalid">
                    {form.formState.errors.firstName?.message as string}
                  </Form.Control.Feedback>
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Last Name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    {...form.register("lastName")}
                    placeholder="Last name"
                    isInvalid={!!form.formState.errors.lastName}
                  />
                  <Form.Control.Feedback type="invalid">
                    {form.formState.errors.lastName?.message as string}
                  </Form.Control.Feedback>
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Occupation <span className="text-danger">*</span></Form.Label>
                  <Form.Select
                    {...form.register("occupation")}
                    isInvalid={!!form.formState.errors.occupation}
                  >
                    <option value="">Select occupation</option>
                    {occupations.map((occupation) => (
                      <option key={occupation} value={occupation}>
                        {occupation.split("_").map(word =>
                          word.charAt(0).toUpperCase() + word.slice(1)
                        ).join(" ")}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {form.formState.errors.occupation?.message as string}
                  </Form.Control.Feedback>
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Phone</Form.Label>
                  <Form.Control
                    {...form.register("phone")}
                    type="tel"
                    placeholder="Phone number"
                    isInvalid={!!form.formState.errors.phone}
                  />
                  <Form.Control.Feedback type="invalid">
                    {form.formState.errors.phone?.message as string}
                  </Form.Control.Feedback>
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Email</Form.Label>
                  <Form.Control
                    {...form.register("email")}
                    type="email"
                    placeholder="Email address"
                    isInvalid={!!form.formState.errors.email}
                  />
                  <Form.Control.Feedback type="invalid">
                    {form.formState.errors.email?.message as string}
                  </Form.Control.Feedback>
                </Form.Group>
              </div>

              <div className="col-md-6">
                <Form.Group>
                  <Form.Label>Commission (%)</Form.Label>
                  <Form.Control
                    {...form.register("commission_rate", { valueAsNumber: true })}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Commission percentage"
                    isInvalid={!!form.formState.errors.commission_rate}
                  />
                  <Form.Control.Feedback type="invalid">
                    {form.formState.errors.commission_rate?.message as string}
                  </Form.Control.Feedback>
                </Form.Group>
              </div>
            </div>

            <div className="mt-4 d-flex justify-content-end gap-2">
              <Button variant="outline-secondary" onClick={() => router.push("/practitioners")}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={loading}>
                {loading && <Spinner animation="border" size="sm" className="me-2" />}
                {loading ? "Creating..." : "Create Practitioner"}
              </Button>
            </div>
          </Form>
      </div>
    </div>
  )
}
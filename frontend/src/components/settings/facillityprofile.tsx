'use client'
import { useApp } from "@/context/AppContext"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button, Form, Spinner } from "react-bootstrap"
import { useRef, useState, useEffect } from "react"
import { toast } from "sonner"
import { customFetch, customPostMultipart } from "@/lib/api"

const formSchema = z.object({
  facilityName: z.string().min(2, "Name must be at least 2 characters"),
  address: z.string().min(5, "Enter a valid address"),
  street: z.string().optional(),
  phone: z.string().min(10, "Enter a valid phone number"),
  alternativeNumber: z.string().optional(),
  email: z.string().email("Invalid email address").or(z.literal('')).optional(),
  website: z.string().url("Invalid website URL").or(z.literal('')).optional(),
  additionalInfo: z.string().optional(),
  image: z.instanceof(File).optional()
})

export default function FacillityProfile() {
  const { setCompany } = useApp()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      facilityName: "",
      address: "",
      street: "",
      phone: "",
      alternativeNumber: "",
      email: "",
      website: "",
      additionalInfo: "",
      image: undefined
    },
  })

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      form.setValue('image', file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  useEffect(() => {
    async function loadFacility() {
      try {
        const response = await customFetch<{
          data: Array<{
            ID: number
            FacilityName: string
            Address: string
            Street: string
            Phone: string
            AlternativeNumber?: string
            Email: string
            Website: string
            AdditionalInfo: string
            Image: string
          }>
          meta: {
            page: number
            pageSize: number
            total: number
          }
        }>({
          path: '/facilities',
        })

        if (response.data && response.data.length > 0) {
          const facility = response.data[0]
          if (facility.FacilityName) {
            setCompany(facility.FacilityName)
          }
          form.reset({
            facilityName: facility.FacilityName,
            address: facility.Address,
            street: facility.Street || "",
            phone: facility.Phone,
            alternativeNumber: facility.AlternativeNumber || "",
            email: facility.Email,
            website: facility.Website,
            additionalInfo: facility.AdditionalInfo || "",
            image: undefined
          })

          if (facility.Image) {
            setPreview(`/api/backend/facilities/images/${encodeURIComponent(facility.Image)}`)
          }
        }
      } catch {
        toast.error('Failed to load facility data')
      }
    }

    loadFacility()
  }, [])

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      const formData = new FormData();
      formData.append('facilityName', values.facilityName);
      formData.append('address', values.address);
      if (values.street) formData.append('street', values.street);
      formData.append('phone', values.phone);
      formData.append('alternativeNumber', values.alternativeNumber || '');
      if (values.email) formData.append('email', values.email);
      if (values.website) formData.append('website', values.website);
      if (values.additionalInfo) formData.append('additionalInfo', values.additionalInfo);
      if (values.image) formData.append('image', values.image);

      const response = await customPostMultipart<{ status: string, data: any }>({
        path: '/facilities',
        body: formData,
        headers: {
          'Accept': 'application/json',
        },
      });

      if (response?.status && response.status == "success") {
        toast.success('Facility profile updated successfully');
        const facility = Array.isArray(response.data) ? response.data[0] : response.data;
        if (facility) {
          if (facility.FacilityName) {
            setCompany(facility.FacilityName);
          }
          form.reset({
            facilityName: facility.FacilityName,
            address: facility.Address,
            street: facility.Street || '',
            phone: facility.Phone,
            alternativeNumber: facility.AlternativeNumber || '',
            email: facility.Email || '',
            website: facility.Website || '',
            additionalInfo: facility.AdditionalInfo || '',
            image: undefined
          });

          if (facility.Image) {
            setPreview(`/api/backend/facilities/images/${encodeURIComponent(facility.Image)}`);
          }
        }
      } else {
        toast.error('Failed to update facility profile');
      }
    } catch {
      toast.error('Failed to update facility profile');
    }
  }

  return (
    <div className="bg-white">
      <div className="mb-4 pb-3 border-bottom">
        <h2 className="h5 fw-bold mb-1" style={{ color: '#111827' }}>Facility Profile</h2>
        <div className="text-muted small">Update your laboratory name, address, contact details, and letterhead logo.</div>
      </div>
      <Form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="row g-3">
            <div className="col-12">
              <Form.Group>
                <Form.Label>Facility Name</Form.Label>
                <Form.Control
                  {...form.register("facilityName")}
                  placeholder="Medical Center"
                  isInvalid={!!form.formState.errors.facilityName}
                />
                <Form.Control.Feedback type="invalid">
                  {form.formState.errors.facilityName?.message as string}
                </Form.Control.Feedback>
              </Form.Group>
            </div>
            <div className="col-12">
              <Form.Group>
                <Form.Label>Address</Form.Label>
                <Form.Control
                  {...form.register("address")}
                  placeholder="123 Main Street"
                  isInvalid={!!form.formState.errors.address}
                />
                <Form.Control.Feedback type="invalid">
                  {form.formState.errors.address?.message as string}
                </Form.Control.Feedback>
              </Form.Group>
            </div>
            <div className="col-12">
              <Form.Group>
                <Form.Label>Street (Optional)</Form.Label>
                <Form.Control
                  {...form.register("street")}
                  placeholder="P.O. Box 123, Accra"
                />
              </Form.Group>
            </div>

            <div className="col-md-6">
              <Form.Group>
                <Form.Label>Phone</Form.Label>
                <Form.Control
                  {...form.register("phone")}
                  placeholder="024 123 4567"
                  isInvalid={!!form.formState.errors.phone}
                />
                <Form.Control.Feedback type="invalid">
                  {form.formState.errors.phone?.message as string}
                </Form.Control.Feedback>
              </Form.Group>
            </div>
            <div className="col-md-6">
              <Form.Group>
                <Form.Label>Alternative / Office Phone (Optional)</Form.Label>
                <Form.Control
                  {...form.register("alternativeNumber")}
                  placeholder="030 123 4567"
                />
              </Form.Group>
            </div>
            <div className="col-md-6">
              <Form.Group>
                <Form.Label>Email (Optional)</Form.Label>
                <Form.Control
                  {...form.register("email")}
                  type="email"
                  placeholder="contact@example.com"
                  isInvalid={!!form.formState.errors.email}
                />
                <Form.Control.Feedback type="invalid">
                  {form.formState.errors.email?.message as string}
                </Form.Control.Feedback>
              </Form.Group>
            </div>

            <div className="col-md-6">
              <Form.Group>
                <Form.Label>Website (Optional)</Form.Label>
                <Form.Control
                  {...form.register("website")}
                  placeholder="https://example.com"
                  isInvalid={!!form.formState.errors.website}
                />
                <Form.Control.Feedback type="invalid">
                  {form.formState.errors.website?.message as string}
                </Form.Control.Feedback>
              </Form.Group>
            </div>

            <div className="col-12">
              <Form.Group>
                <Form.Label>Additional Info (Optional)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  {...form.register("additionalInfo")}
                  placeholder="Licence number, accreditation details, or other report footer notes"
                />
              </Form.Group>
            </div>

            <div className="col-12">
              <Form.Group>
                <Form.Label>Facility Image</Form.Label>
                <div className="d-flex flex-column gap-3">
                  <div className="d-flex align-items-center gap-3">
                    <input
                      type="file"
                      accept="image/*"
                      ref={fileInputRef}
                      onChange={handleImageChange}
                      className="d-none"
                    />
                    <Button
                      type="button"
                      variant="outline-secondary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Upload Image
                    </Button>
                    {form.watch("image")?.name && (
                      <span className="small text-muted">{form.watch("image")?.name}</span>
                    )}
                  </div>
                  {preview && (
                    <div>
                      <img
                        src={preview}
                        alt="Preview"
                        className="img-thumbnail"
                        style={{ width: '128px', height: '128px', objectFit: 'cover' }}
                      />
                    </div>
                  )}
                </div>
              </Form.Group>
            </div>
          </div>

          <div className="mt-4">
            <Button
              type="submit"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting && <Spinner animation="border" size="sm" className="me-2" />}
              Save Changes
            </Button>
          </div>
        </Form>
    </div>
  )
}

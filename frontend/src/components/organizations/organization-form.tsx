"use client"
import { Button, Form, Row, Col, Spinner } from "react-bootstrap"
import { OrganizationType } from "@/lib/organzationalTypes"
import { UseFormReturn } from "react-hook-form"

interface OrganizationFormProps {
  form: UseFormReturn<any>
  loading: boolean
  onSubmit: (values: any) => Promise<void>
}

export function OrganizationFormFields({ form, loading, onSubmit }: OrganizationFormProps) {
  return (
    <Form onSubmit={form.handleSubmit(onSubmit)}>
      <Row className="g-3">
        <Col md={6}>
          <Form.Group>
            <Form.Label>Name <span className="text-danger">*</span></Form.Label>
            <Form.Control
              {...form.register("name")}
              placeholder="Organization name"
              isInvalid={!!form.formState.errors.name}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.name?.message as string}
            </Form.Control.Feedback>
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group>
            <Form.Label>Type <span className="text-danger">*</span></Form.Label>
            <Form.Select
              {...form.register("type")}
              isInvalid={!!form.formState.errors.type}
            >
              <option value="">Select type</option>
              {Object.values(OrganizationType).map((type) => (
                <option key={type} value={type}>
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </option>
              ))}
            </Form.Select>
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.type?.message as string}
            </Form.Control.Feedback>
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group>
            <Form.Label>Address</Form.Label>
            <Form.Control
              {...form.register("address")}
              placeholder="Organization address"
            />
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group>
            <Form.Label>Phone</Form.Label>
            <Form.Control
              {...form.register("phone")}
              type="tel"
              minLength={10}
              maxLength={15}
              placeholder="Phone number"
              isInvalid={!!form.formState.errors.phone}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.phone?.message as string}
            </Form.Control.Feedback>
          </Form.Group>
        </Col>

        <Col md={6}>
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
        </Col>

        <Col md={6}>
          <Form.Group>
            <Form.Label>Contact Person</Form.Label>
            <Form.Control
              {...form.register("contactPerson")}
              placeholder="Contact person name"
              isInvalid={!!form.formState.errors.contactPerson}
            />
            <Form.Control.Feedback type="invalid">
              {form.formState.errors.contactPerson?.message as string}
            </Form.Control.Feedback>
          </Form.Group>
        </Col>

        <Col md={6}>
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
              {form.formState.errors.commission?.message as string}
            </Form.Control.Feedback>
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group>
            <Form.Label>Status <span className="text-danger">*</span></Form.Label>
            <Form.Select
              {...form.register("status")}
              isInvalid={!!form.formState.errors.status}
            >
              <option value="">Select status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Form.Select>
            <Form.Control.Feedback type="invalid">
              {String(form.formState.errors.status?.message)}
            </Form.Control.Feedback>
          </Form.Group>
        </Col>
      </Row>

      <div className="mt-4">
        <Button type="submit" variant="outline-primary" size="sm" disabled={loading}>
          {loading && <Spinner animation="border" size="sm" className="me-2" />}
          {loading ? "Saving..." : "Save Organization"}
        </Button>
      </div>
    </Form>
  )
}
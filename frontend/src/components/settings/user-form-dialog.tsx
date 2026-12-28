import { Button, Modal, Form, Spinner } from "react-bootstrap"
import { Role, RoleType, roleFormSchema } from "./user-settings"
import { UseFormReturn } from "react-hook-form"
import * as z from "zod"

interface UserFormDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  form: UseFormReturn<z.infer<typeof roleFormSchema>>
  onSubmit: (values: z.infer<typeof roleFormSchema>) => Promise<void>
  isLoading: boolean
  selectedRole: Role | null
}

export function UserFormDialog({ isOpen, onOpenChange, form, onSubmit, isLoading, selectedRole }: UserFormDialogProps) {
  return (
    <Modal show={isOpen} onHide={() => onOpenChange(false)}>
      <Modal.Header closeButton>
        <Modal.Title>
          {selectedRole ? "Edit User" : "Create New User"}
        </Modal.Title>
      </Modal.Header>
      <Form onSubmit={form.handleSubmit(onSubmit)}>
        <Modal.Body>
          <div className="mb-3">
            <Form.Label>Username</Form.Label>
            <Form.Control
              {...form.register("username")}
              isInvalid={!!form.formState.errors.username}
            />
            {form.formState.errors.username && (
              <Form.Control.Feedback type="invalid">
                {form.formState.errors.username.message}
              </Form.Control.Feedback>
            )}
          </div>

          <div className="mb-3">
            <Form.Label>Role</Form.Label>
            <Form.Select
              {...form.register("role")}
              isInvalid={!!form.formState.errors.role}
            >
              <option value="">Select Role</option>
              {Object.values(RoleType)
                .filter((role) => role !== RoleType.SuperAdmin)
                .map((role) => (
                <option key={role} value={role}>
                  {role === RoleType.FrontDesk ? "Front Desk" : role.charAt(0).toUpperCase() + role.slice(1)}
                </option>
              ))}
            </Form.Select>
            {form.formState.errors.role && (
              <Form.Control.Feedback type="invalid">
                {form.formState.errors.role.message}
              </Form.Control.Feedback>
            )}
          </div>

          <div className="mb-3">
            <Form.Label>Password</Form.Label>
            <Form.Control
              type="password"
              {...form.register("password")}
              isInvalid={!!form.formState.errors.password}
            />
            {form.formState.errors.password && (
              <Form.Control.Feedback type="invalid">
                {form.formState.errors.password.message}
              </Form.Control.Feedback>
            )}
          </div>

          <div className="mb-3">
            <Form.Label>Mobile</Form.Label>
            <Form.Control
              {...form.register("mobile")}
              isInvalid={!!form.formState.errors.mobile}
            />
            {form.formState.errors.mobile && (
              <Form.Control.Feedback type="invalid">
                {form.formState.errors.mobile.message}
              </Form.Control.Feedback>
            )}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="outline-primary" size="sm" disabled={isLoading}>
            {isLoading && <Spinner animation="border" size="sm" className="me-2" />}
            {isLoading ? "Saving..." : (selectedRole ? "Save Changes" : "Create User")}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}
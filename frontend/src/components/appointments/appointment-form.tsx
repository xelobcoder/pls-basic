"use client"
import { Button, Form } from "react-bootstrap"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"

const formSchema = z.object({
  patientName: z.string().min(2, "Name is required"),
  date: z.string().min(1, "Date is required"),
  time: z.string().min(1, "Time is required"),
  type: z.string().min(1, "Appointment type is required"),
  notes: z.string().optional(),
})

export function AppointmentForm() {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      patientName: "",
      date: "",
      time: "",
      type: "",
      notes: "",
    },
  })

  function onSubmit(values: z.infer<typeof formSchema>) {
    console.log(values)
    // Handle form submission
  }

  return (
    <Form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <Form.Group className="mb-3">
        <Form.Label>Patient Name</Form.Label>
        <Form.Control
          type="text"
          placeholder="Enter patient name"
          {...form.register("patientName")}
          isInvalid={!!form.formState.errors.patientName}
        />
        <Form.Control.Feedback type="invalid">
          {form.formState.errors.patientName?.message}
        </Form.Control.Feedback>
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>Date</Form.Label>
        <Form.Control
          type="date"
          {...form.register("date")}
          isInvalid={!!form.formState.errors.date}
        />
        <Form.Control.Feedback type="invalid">
          {form.formState.errors.date?.message}
        </Form.Control.Feedback>
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>Time</Form.Label>
        <Form.Control
          type="time"
          {...form.register("time")}
          isInvalid={!!form.formState.errors.time}
        />
        <Form.Control.Feedback type="invalid">
          {form.formState.errors.time?.message}
        </Form.Control.Feedback>
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>Appointment Type</Form.Label>
        <Form.Select
          {...form.register("type")}
          isInvalid={!!form.formState.errors.type}
        >
          <option value="">Select appointment type</option>
          <option value="checkup">Check-up</option>
          <option value="followup">Follow-up</option>
          <option value="consultation">Consultation</option>
          <option value="treatment">Treatment</option>
        </Form.Select>
        <Form.Control.Feedback type="invalid">
          {form.formState.errors.type?.message}
        </Form.Control.Feedback>
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>Notes</Form.Label>
        <Form.Control
          as="textarea"
          rows={3}
          placeholder="Additional notes"
          {...form.register("notes")}
          isInvalid={!!form.formState.errors.notes}
        />
        <Form.Control.Feedback type="invalid">
          {form.formState.errors.notes?.message}
        </Form.Control.Feedback>
      </Form.Group>

      <Button type="submit" variant="primary" className="w-100">
        Book Appointment
      </Button>
    </Form>
  )
}
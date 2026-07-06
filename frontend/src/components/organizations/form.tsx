"use client"
import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { customPost, customPut } from "@/lib/api"
import { toast } from "sonner"
import { OrganizationType, Organization } from "@/lib/organzationalTypes"
import { OrganizationFormFields } from "./organization-form"

const formSchema = z.object({
	id: z.number().optional(),
	name: z.string().min(2, "Name must be at least 2 characters"),
	type: z.nativeEnum(OrganizationType),
	address: z.string().optional(),
	phone: z.string().regex(/^\d{10,15}$/, "Invalid phone number"),
	email: z.string().email("Invalid email").optional().nullable(),
	contactPerson: z.string().optional(),
	status: z.enum(["active", "inactive"]),
	commission_rate: z.number().min(0, "Commission must be 0 or greater").optional()
})

type FormValues = z.infer<typeof formSchema>

export function OrganizationForm({
	organization,
}: {
	organization?: Organization
}) {
	const [loading, setLoading] = useState(false)

	const form = useForm<FormValues>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			id: undefined,
			name: "",
			type: OrganizationType.Hospital,
			status: "active",
			address: "",
			phone: "",
			email: null,
			contactPerson: "",
			commission_rate: 0,
		}
	})

	useEffect(() => {
		if (organization) {
			form.reset({
				id: organization.id,
				name: organization.name,
				type: organization.type,
				status: organization.status || "active",
				address: organization.address || "",
				phone: organization.phone || "",
				email: organization.email || "",
				contactPerson: organization.contactPerson || "",
				commission_rate: organization.commission_rate || 0,
			})
		}
	}, [organization, form])

	async function onSubmit(values: FormValues) {
		try {
			setLoading(true)

			if (values.id) {
				await customPut({
					path: `/organizations/${values.id}`,
					body: values
				})
				toast.success("Organization updated successfully")
			} else {
				await customPost({
					path: "/organizations",
					body: values
				})
				toast.success("Organization created successfully")
			}
			form.reset()
		} catch {
			toast.error("Operation failed")
		} finally {
			setLoading(false)
		}
	}

	return <OrganizationFormFields form={form} loading={loading} onSubmit={onSubmit} />
}
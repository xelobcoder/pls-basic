'use client';
import { Button, Form, Card } from 'react-bootstrap';
import { Save } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import type { registrationSchema } from "@/lib/validations/client";

type RegistrationData = z.infer<typeof registrationSchema>;

interface ClientRegistrationFormProps {
	form: UseFormReturn<RegistrationData>;
	onSubmit: (data: RegistrationData) => Promise<void>;
}

export function ClientRegistrationForm({ form, onSubmit }: ClientRegistrationFormProps) {
	const { register, handleSubmit, formState: { errors } } = form;

	// Helper for label/input row
	function Row({ label, children, required }: { label: string, children: React.ReactNode, required?: boolean }) {
		return (
			<Form.Group className="mb-3 d-flex align-items-center">
				<Form.Label className="mb-0 me-3" style={{ minWidth: 140, fontWeight: 500 }}>
					{label} {required && <span className="text-danger">*</span>}
				</Form.Label>
				<div style={{ flex: 1 }}>{children}</div>
			</Form.Group>
		);
	}

	return (
		<Form onSubmit={handleSubmit(onSubmit)}>
			{/* --- Personal Information Section --- */}
			{Row({
				label: 'First name',
				required: true,
				children: <>
					<Form.Control
						type="text"
						placeholder="First name"
						{...register("firstname")}
						isInvalid={!!errors.firstname}
					/>
					<Form.Control.Feedback type="invalid">
						{errors.firstname?.message}
					</Form.Control.Feedback>
				</>
			})}
			{Row({
				label: 'Middle name',
				children: <Form.Control type="text" placeholder="Middle name" {...register("middlename")} />
			})}
			{Row({
				label: 'Last name',
				required: true,
				children: <>
					<Form.Control
						type="text"
						placeholder="Last name"
						{...register("lastname")}
						isInvalid={!!errors.lastname}
					/>
					<Form.Control.Feedback type="invalid">
						{errors.lastname?.message}
					</Form.Control.Feedback>
				</>
			})}
			{Row({
				label: 'Date of Birth',
				required: true,
				children: <div className="d-flex gap-2">
					<Form.Control
						type="number"
						placeholder="DD"
						min="1"
						max="31"
						{...register("days")}
						isInvalid={!!errors.days}
						style={{ maxWidth: 80 }}
					/>
					<Form.Control
						type="number"
						placeholder="MM"
						min="1"
						max="12"
						{...register("months")}
						isInvalid={!!errors.months}
						style={{ maxWidth: 80 }}
					/>
					<Form.Control
						type="number"
						placeholder="YYYY"
						{...register("years")}
						isInvalid={!!errors.years}
						style={{ maxWidth: 100 }}
					/>
					<div className="text-danger small ms-2 align-self-center">
						{errors.days?.message || errors.months?.message || errors.years?.message}
					</div>
				</div>
			})}
			{Row({
				label: 'Age',
				children: (
					<div className="d-flex gap-2 align-items-center">
						<Form.Control
							type="number"
							placeholder="Enter age"
							{...register("age")}
							isInvalid={!!errors.age}
							style={{ maxWidth: 120 }}
						/>
						<Form.Select
							{...register("ageType")}
							isInvalid={!!errors.ageType}
							style={{ maxWidth: 120 }}
						>
							<option value="">Select type</option>
							<option value="years">Years</option>
							<option value="months">Months</option>
							<option value="days">Days</option>
							<option value="hours">Hours</option>
						</Form.Select>
						<Form.Control.Feedback type="invalid">
							{errors.age?.message || errors.ageType?.message}
						</Form.Control.Feedback>
					</div>
				)
			})}
			{Row({
				label: 'Gender',
				required: true,
				children: <>
					<Form.Select {...register("gender")} isInvalid={!!errors.gender}>
						<option value="">Select gender</option>
						<option value="male">Male</option>
						<option value="female">Female</option>
						<option value="other">Other</option>
					</Form.Select>
					<Form.Control.Feedback type="invalid">
						{errors.gender?.message}
					</Form.Control.Feedback>
				</>
			})}
			{Row({
				label: 'Occupation',
				children: <Form.Control type="text" placeholder="Occupation" {...register("occupation")} />
			})}

			{/* --- Contact Information Section --- */}
			{Row({
				label: 'Mobile number',
				children: <>
					<Form.Control
						type="tel"
						placeholder="Mobile number"
						maxLength={10}
						{...register("mobile")}
						isInvalid={!!errors.mobile}
					/>
					<Form.Control.Feedback type="invalid">
						{errors.mobile?.message}
					</Form.Control.Feedback>
					<Form.Text className="text-muted">Primary contact number</Form.Text>
				</>
			})}
			{Row({
				label: 'WhatsApp number',
				children: <>
					<Form.Control type="tel" placeholder="WhatsApp number" {...register("whatAppcontact")} />
					<Form.Text className="text-muted">If different from mobile</Form.Text>
				</>
			})}
			{Row({
				label: 'Email',
				children: <>
					<Form.Control
						type="email"
						placeholder="Email address"
						{...register("email")}
						isInvalid={!!errors.email}
					/>
					<Form.Control.Feedback type="invalid">
						{errors.email?.message}
					</Form.Control.Feedback>
				</>
			})}
			{Row({
				label: 'Contact belongs to',
				children: <>
					<Form.Select {...register("contactBelongsTo")}>
						<option value="self">Self</option>
						<option value="relative">Relative</option>
						<option value="friend">Friend</option>
						<option value="other">Other</option>
					</Form.Select>
					<Form.Text className="text-muted">Who owns this contact?</Form.Text>
				</>
			})}

			{/* Submit Button */}
			<div className="d-flex justify-content-end mt-4">
				<Button
					type="submit"
					variant="primary"
					size="lg"
					className="d-flex align-items-center gap-2 px-4"
				>
					<Save size={18} />
					Register Client
				</Button>
			</div>
		</Form>
	);
}
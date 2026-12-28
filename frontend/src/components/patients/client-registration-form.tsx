'use client';
import { Button, Form } from 'react-bootstrap';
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

	return (
		<Form onSubmit={handleSubmit(onSubmit)}>
			<div className="mb-4">
				<div className="small fw-bold text-uppercase mb-3 pb-2 border-bottom" style={{ color: 'var(--theme-accent)', letterSpacing: '0.06em', fontSize: 11 }}>
					Personal Details
				</div>
				<div className="row g-3">
					<div className="col-md-4">
						<Form.Group>
							<Form.Label>First Name <span className="text-danger">*</span></Form.Label>
							<Form.Control
								type="text"
								placeholder="First name"
								{...register("firstname")}
								isInvalid={!!errors.firstname}
							/>
							<Form.Control.Feedback type="invalid">
								{errors.firstname?.message}
							</Form.Control.Feedback>
						</Form.Group>
					</div>
					<div className="col-md-4">
						<Form.Group>
							<Form.Label>Middle Name</Form.Label>
							<Form.Control type="text" placeholder="Middle name" {...register("middlename")} />
						</Form.Group>
					</div>
					<div className="col-md-4">
						<Form.Group>
							<Form.Label>Last Name <span className="text-danger">*</span></Form.Label>
							<Form.Control
								type="text"
								placeholder="Last name"
								{...register("lastname")}
								isInvalid={!!errors.lastname}
							/>
							<Form.Control.Feedback type="invalid">
								{errors.lastname?.message}
							</Form.Control.Feedback>
						</Form.Group>
					</div>

					<div className="col-md-6">
						<Form.Group>
							<Form.Label>Date of Birth <span className="text-danger">*</span></Form.Label>
							<div className="d-flex gap-2">
								<Form.Control
									type="number"
									placeholder="DD"
									min="1"
									max="31"
									{...register("days")}
									isInvalid={!!errors.days}
								/>
								<Form.Control
									type="number"
									placeholder="MM"
									min="1"
									max="12"
									{...register("months")}
									isInvalid={!!errors.months}
								/>
								<Form.Control
									type="number"
									placeholder="YYYY"
									{...register("years")}
									isInvalid={!!errors.years}
								/>
							</div>
							{(errors.days || errors.months || errors.years) && (
								<div className="text-danger small mt-1">
									{errors.days?.message || errors.months?.message || errors.years?.message}
								</div>
							)}
						</Form.Group>
					</div>

					<div className="col-md-6">
						<Form.Group>
							<Form.Label>Age</Form.Label>
							<div className="d-flex gap-2">
								<Form.Control
									type="number"
									placeholder="Age"
									{...register("age")}
									isInvalid={!!errors.age}
								/>
								<Form.Select {...register("ageType")} isInvalid={!!errors.ageType}>
									<option value="">Unit</option>
									<option value="years">Years</option>
									<option value="months">Months</option>
									<option value="days">Days</option>
									<option value="hours">Hours</option>
								</Form.Select>
							</div>
							{(errors.age || errors.ageType) && (
								<div className="text-danger small mt-1">
									{errors.age?.message || errors.ageType?.message}
								</div>
							)}
						</Form.Group>
					</div>

					<div className="col-md-6">
						<Form.Group>
							<Form.Label>Gender <span className="text-danger">*</span></Form.Label>
							<Form.Select {...register("gender")} isInvalid={!!errors.gender}>
								<option value="">Select gender</option>
								<option value="male">Male</option>
								<option value="female">Female</option>
								<option value="other">Other</option>
							</Form.Select>
							<Form.Control.Feedback type="invalid">
								{errors.gender?.message}
							</Form.Control.Feedback>
						</Form.Group>
					</div>

					<div className="col-md-6">
						<Form.Group>
							<Form.Label>Occupation</Form.Label>
							<Form.Control type="text" placeholder="Occupation" {...register("occupation")} />
						</Form.Group>
					</div>
				</div>
			</div>

			<div className="mb-3">
				<div className="small fw-bold text-uppercase mb-3 pb-2 border-bottom" style={{ color: 'var(--theme-accent)', letterSpacing: '0.06em', fontSize: 11 }}>
					Contact Information
				</div>
				<div className="row g-3">
					<div className="col-md-6">
						<Form.Group>
							<Form.Label>Mobile Number</Form.Label>
							<Form.Control
								type="tel"
								placeholder="Primary contact number"
								maxLength={10}
								{...register("mobile")}
								isInvalid={!!errors.mobile}
							/>
							<Form.Control.Feedback type="invalid">
								{errors.mobile?.message}
							</Form.Control.Feedback>
						</Form.Group>
					</div>
					<div className="col-md-6">
						<Form.Group>
							<Form.Label>WhatsApp Number</Form.Label>
							<Form.Control type="tel" placeholder="If different from mobile" {...register("whatAppcontact")} />
						</Form.Group>
					</div>
					<div className="col-md-6">
						<Form.Group>
							<Form.Label>Email</Form.Label>
							<Form.Control
								type="email"
								placeholder="Email address"
								{...register("email")}
								isInvalid={!!errors.email}
							/>
							<Form.Control.Feedback type="invalid">
								{errors.email?.message}
							</Form.Control.Feedback>
						</Form.Group>
					</div>
					<div className="col-md-6">
						<Form.Group>
							<Form.Label>Contact Belongs To</Form.Label>
							<Form.Select {...register("contactBelongsTo")}>
								<option value="self">Self</option>
								<option value="relative">Relative</option>
								<option value="friend">Friend</option>
								<option value="other">Other</option>
							</Form.Select>
						</Form.Group>
					</div>
				</div>
			</div>

			<div className="d-flex justify-content-end pt-3 border-top mt-4">
				<Button
					type="submit"
					variant="primary"
					className="d-flex align-items-center gap-2 px-4 py-2 fw-semibold"
				>
					<Save size={17} />
					Register Client &amp; Proceed to Billing
				</Button>
			</div>
		</Form>
	);
}
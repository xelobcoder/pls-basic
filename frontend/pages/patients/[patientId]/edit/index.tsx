'use client';
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { customFetch, customPut } from "@/lib/api";
import { toast } from 'sonner';
import { registrationSchema, type RegistrationData } from "@/lib/validations/client";
import { ClientRegistrationForm } from "@/components/patients/client-registration-form";
import { useRouter } from "next/router";

export default function EditPatientInformation() {
	const router = useRouter();
	const [loading, setLoading] = useState(true);

	const form = useForm<RegistrationData>({
		resolver: zodResolver(registrationSchema),
		defaultValues: {
			firstname: '',
			lastname: '',
			middlename: '',
			days: '',
			months: '',
			years: '',
			age: '',
			ageType: 'years',
			gender: '',
			occupation: '',
			mobile: '',
			whatAppcontact: '',
			email: '',
			contactBelongsTo: 'self',
		}
	});

	type AgeType = 'years' | 'months' | 'days' | 'hours';

	interface PatientResponse {
		firstname: string;
		lastname: string;
		middlename: string;
		dateOfBirth: string;
		age: number;
		ageType: AgeType;
		gender: string;
		mobile: string;
		whatAppcontact: string;
		email: string;
		occupation: string;
		patientOrganization: string;
		maritalstatus: string;
		refered: string;
	}

	useEffect(() => {
		async function fetchPatientData() {
			try {
				const response = await customFetch<PatientResponse>({
					path: `/clients/${router.query.patientId}`
				});

				if (response) {
					const [year, month, day] = response.dateOfBirth.split('-');
					const allowedAgeTypes: AgeType[] = ['years', 'months', 'days', 'hours'];
					const ageType = allowedAgeTypes.includes(response.ageType) ? response.ageType : 'years';

					form.reset({
						firstname: response.firstname,
						lastname: response.lastname,
						middlename: response.middlename,
						days: day,
						months: month,
						years: year,
						age: response.age.toString(),
						ageType,
						gender: response.gender,
						occupation: response.occupation,
						whatAppcontact: response.whatAppcontact,
						contactBelongsTo: 'self',
						mobile: response.mobile || '',
						email: response.email || '',
					});
				}
			} catch {
				toast.error("Failed to load patient information");
			} finally {
				setLoading(false);
			}
		}

		fetchPatientData();
	}, [router.query.patientId, form]);

	const onSubmit = async (data: RegistrationData) => {
		try {
			const dateOfBirth = `${data.years || ''}-${(data.months || '').padStart(2, '0')}-${(data.days || '').padStart(2, '0')}`;

			const postData = {
				firstname: data.firstname,
				lastname: data.lastname,
				middlename: data.middlename,
				dateOfBirth,
				age: parseInt(data.age || '0'),
				ageType: data.ageType,
				contactBelongsTo: data.contactBelongsTo,
				gender: data.gender,
				mobile: data.mobile || "",
				whatAppcontact: data.whatAppcontact,
				email: data.email || "",
			};

			const response = await customPut<PatientResponse>({
				path: `/clients/${router.query.patientId}`,
				body: postData
			});

			if (response) {
				toast.success('Patient information updated successfully');
			} else {
				throw new Error('Update failed');
			}
		} catch {
			toast.error('Failed to update patient information');
		}
	};

	if (loading) {
		return (
			<div className="d-flex justify-content-center align-items-center min-vh-50">
				<div className="spinner-border text-primary" role="status">
					<span className="visually-hidden">Loading...</span>
				</div>
			</div>
		);
	}

	return (
		<div className="pls-page-container">
			<div className="pls-form-surface">
				<div className="mb-4 pb-3 border-bottom d-flex justify-content-between align-items-center">
					<div>
						<h1 className="h5 fw-bold mb-1" style={{ color: '#111827' }}>Edit Patient Information</h1>
						<p className="text-muted small mb-0">Update demographic and contact records for this client.</p>
					</div>
				</div>
				<ClientRegistrationForm form={form} onSubmit={onSubmit} />
			</div>
		</div>
	);
}
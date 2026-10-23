'use client';
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { customFetch, customPost } from "@/lib/api";
import { toast } from 'sonner';
import { calculateAgeDetails } from "@/lib/age-calculator";
import { registrationSchema, type RegistrationData } from "@/lib/validations/client";
import { ClientRegistrationForm } from "@/components/patients/client-registration-form";
import { Button, Form } from "react-bootstrap";
import { useRouter } from "next/router";
import { UserPlus, Search, ArrowRight, Users } from "lucide-react";

type contactBelongsTo = 'self' | 'relative' | 'friend' | 'other';
export interface PatientInformation {
  id: number;
  patientId: string;
  firstname: string;
  lastname: string;
  middlename: string;
  days: string;
  months: string;
  years: string;
  age: string;
  ageType: string;
  gender: string;
  mobile: string;
  whatAppcontact: string;
  email: string;
  contactBelongsTo: contactBelongsTo;
}

export default function PersonalInformationRegistration() {

  const router = useRouter();
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [matches, setMatches] = useState<PatientInformation[]>([]);

  const form = useForm<RegistrationData, unknown, RegistrationData>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      firstname: '',
      lastname: '',
      middlename: '',
      days: '',
      months: '',
      years: '',
      age: '',
      ageType: undefined,
      gender: '',
      mobile: '',
      whatAppcontact: '',
      email: '',
      contactBelongsTo: 'self' as contactBelongsTo,
    }
  });

  const days = form.watch("days") ?? "";
  const months = form.watch("months") ?? "";
  const years = form.watch("years") ?? "";

  useEffect(() => {
    const { age, type } = calculateAgeDetails(days, months, years);
    if (age && type) {
      form.setValue("age", age);
      if (type === "days" || type === "months" || type === "years" || type === "hours") {
        form.setValue("ageType", type);
      }
    }
  }, [days, months, years, form]);

  useEffect(() => {
    const query = lookupQuery.trim();
    if (query.length < 3) {
      setMatches([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setLookupLoading(true);
        const response = await customFetch<{ data: PatientInformation[] }>({
          path: '/clients',
          params: {
            page: 1,
            limit: 5,
            filter: query,
          },
        });
        setMatches(response.data || []);
      } catch {
        setMatches([]);
      } finally {
        setLookupLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [lookupQuery]);

  const onSubmit = async (data: RegistrationData) => {
    try {
      const hasDob = !!data.years && !!data.months && !!data.days;
      const dateOfBirth = hasDob
        ? `${data.years}-${data.months!.padStart(2, '0')}-${data.days!.padStart(2, '0')}`
        : '';
      const ageValue = data.age ? parseInt(data.age, 10) : 0;

      const postData = {
        firstname: data.firstname,
        lastname: data.lastname,
        middlename: data.middlename,
        dateOfBirth,
        age: ageValue,
        ageType: data.ageType || '',
        gender: data.gender,
        mobile: data.mobile || "",
        whatAppcontact: data.whatAppcontact,
        email: data.email || "",
        contactBelongsTo: data.contactBelongsTo
      };

      const response = await customPost<PatientInformation>({
        path: '/clients/register',
        body: postData
      });

      if (response) {
        toast.success('Registration successful');
        form.reset();
        router.push(`/patients/${encodeURIComponent(response.patientId)}/billing/new-transaction`);
      } else {
        throw new Error('Registration failed');
      }
    } catch {
      toast.error('Failed to register client');
    }
  };

  return (
    <div className="pls-page-container">
      <div className="pls-page-header">
        <div className="pls-page-title-group">
          <h1 className="pls-page-title">
            <UserPlus className="pls-page-title-icon" size={24} />
            Patient Intake & Registration
          </h1>
          <p className="pls-page-subtitle">
            Register a new client or look up returning patients for rapid billing and test order entry.
          </p>
        </div>
        <div className="pls-page-actions">
          <Button variant="outline-secondary" size="sm" onClick={() => router.push('/patients')} className="d-flex align-items-center gap-1">
            <Users size={16} />
            View Patient Directory
          </Button>
        </div>
      </div>

      <div className="row g-4 align-items-start">
        {/* Left: Registration Form Card */}
        <div className="col-lg-7 col-xl-8">
          <div className="pls-card p-4">
            <div className="d-flex align-items-center gap-2 mb-3 pb-2 border-bottom">
              <UserPlus size={18} className="text-success" />
              <h2 className="h6 fw-bold mb-0 text-dark">Personal Information</h2>
            </div>
            <ClientRegistrationForm form={form} onSubmit={onSubmit} />
          </div>
        </div>

        {/* Right: Returning Patient Lookup Card */}
        <div className="col-lg-5 col-xl-4">
          <div className="pls-card p-4">
            <div className="d-flex align-items-center gap-2 mb-3 pb-2 border-bottom">
              <Search size={18} className="text-primary" />
              <h2 className="h6 fw-bold mb-0 text-dark">Returning Patient Lookup</h2>
            </div>
            <p className="small text-muted mb-3">
              Search by name, patient ID, or phone number to load existing details.
            </p>

            <div className="position-relative mb-3">
              <Form.Control
                type="text"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="Type name, ID or mobile..."
                className="py-2"
              />
            </div>

            {lookupLoading && (
              <div className="d-flex align-items-center justify-content-center gap-2 py-3 text-muted small">
                <span className="spinner-border spinner-border-sm" role="status" />
                Searching patient records...
              </div>
            )}

            {!lookupLoading && lookupQuery.trim().length >= 3 && matches.length === 0 && (
              <div className="text-center py-3 text-muted small">
                No matching patients found. Complete the new registration form on the left.
              </div>
            )}

            {!lookupLoading && matches.length > 0 && (
              <div className="d-flex flex-column gap-2 mt-2">
                {matches.map((patient) => (
                  <div
                    key={patient.id}
                    className="p-3 rounded border bg-light d-flex justify-content-between align-items-center gap-2 transition-all hover-shadow"
                  >
                    <div className="small">
                      <div className="fw-bold text-dark">
                        {patient.firstname} {patient.middlename} {patient.lastname}
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                        ID: <span className="fw-medium text-dark">{patient.patientId}</span> • {patient.mobile || 'No phone'}
                      </div>
                    </div>
                    <Button
                      variant="outline-primary"
                      size="sm"
                      onClick={() => router.push(`/patients/${patient.patientId}/billing/new-transaction`)}
                      className="d-flex align-items-center gap-1 flex-shrink-0"
                    >
                      Use
                      <ArrowRight size={14} />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
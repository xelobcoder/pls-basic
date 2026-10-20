'use client';
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { customFetch, customPost } from "@/lib/api";
import { toast } from 'sonner';
import { calculateAgeDetails } from "@/lib/age-calculator";
import { registrationSchema, type RegistrationData } from "@/lib/validations/client";
import { ClientRegistrationForm } from "@/components/patients/client-registration-form";
import { Button, Form, Modal } from "react-bootstrap";
import { useRouter } from "next/router";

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
  const [showPostRegModal, setShowPostRegModal] = useState(false);
  const [lastRegisteredPatient, setLastRegisteredPatient] = useState<PatientInformation | null>(null);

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
    <div>
      <div
        style={{
          minHeight: '100vh',
          backgroundColor: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          justifyContent: 'flex-start',
          overflow: 'hidden',
        }}
      >
        {/* Two-column layout: left = form, right = filter input/results */}
        <div style={{ width: '100%', display: 'flex', flexDirection: 'row', alignItems: 'flex-start', gap: 24, marginTop: 0, marginBottom: '1.5rem', padding: '0 2.5rem' }}>
          {/* Left: Registration Form */}
          <div style={{ flex: 1, maxWidth: 700 }}>
            <div
              style={{
                background: 'white',
                borderRadius: 16,
                /* Removed boxShadow for flat look */
                padding: '1rem 1rem 1.5rem 1rem',
                margin: 0,
                width: '100%',
              }}
            >
              <div className="d-flex justify-content-center">
                <div style={{ width: '100%', maxWidth: 600 }}>
                  <ClientRegistrationForm form={form} onSubmit={onSubmit} />
                </div>
              </div>
            </div>
          </div>
          {/* Right: Filter input and results */}
          <div style={{ flex: 1, maxWidth: 500, minWidth: 320 }}>
            <div style={{ background: 'white', borderRadius: 16, padding: '1rem 1rem 1.5rem 1rem', margin: 0, width: '100%' }}>
              <h6 className="mb-2 text-center">Returning Patient Lookup</h6>
              <Form.Control
                type="text"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="Search patient..."
                size="lg"
                style={{ fontSize: '1.2rem', padding: '0.75rem 1rem' }}
              />
              {lookupLoading && <div className="small text-muted mt-1 text-center">Searching...</div>}
              {!lookupLoading && matches.length > 0 && (
                <div className="d-flex flex-column gap-2 w-100 align-items-center mt-2">
                  {matches.map((patient) => (
                    <div key={patient.id} className="d-flex justify-content-between align-items-center border rounded p-2 bg-white w-100" style={{ maxWidth: 400 }}>
                      <div className="small text-start">
                        <div className="fw-semibold">{patient.firstname} {patient.middlename} {patient.lastname}</div>
                        <div className="text-muted">{patient.patientId} | {patient.mobile || 'No contact'}</div>
                      </div>
                      <Button
                        variant="outline-primary"
                        size="sm"
                        onClick={() => router.push(`/patients/${patient.patientId}/billing/new-transaction`)}
                      >
                        Use Patient
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {/* Post-registration modal */}
      <Modal show={showPostRegModal} onHide={() => setShowPostRegModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Registration Successful</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>Do you want to stay on this page or go straight to billing for this client?</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowPostRegModal(false)}>
            Stay on this page
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setShowPostRegModal(false);
              if (lastRegisteredPatient) {
                router.push(`/patients/${lastRegisteredPatient.patientId}/billing/new-transaction`);
              }
            }}
          >
            Go to Billing
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
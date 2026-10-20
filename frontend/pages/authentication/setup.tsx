import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { ShieldCheck } from 'lucide-react';

export default function SetupPage() {
     const [username, setUsername] = useState('');
     const [laboratoryName, setLaboratoryName] = useState('');
     const [password, setPassword] = useState('');
     const [confirmation, setConfirmation] = useState('');
     const [required, setRequired] = useState<boolean | null>(null);
     const [error, setError] = useState('');
     const [saving, setSaving] = useState(false);

     useEffect(() => {
          fetch('/api/backend/setup').then(async response => {
               const data = await response.json();
               if (!response.ok) throw new Error(data.error || 'Unable to inspect setup status');
               setRequired(data.setupRequired);
          }).catch(cause => setError(cause.message));
     }, []);

     async function submit(event: FormEvent) {
          event.preventDefault();
          if (password !== confirmation) { setError('Passwords do not match'); return; }
          setSaving(true);
          setError('');
          try {
               const response = await fetch('/api/backend/setup', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                     body: JSON.stringify({ username, password, laboratoryName }),
               });
               const data = await response.json();
               if (!response.ok) throw new Error(data.error || 'Setup failed');
               setPassword('');
               setConfirmation('');
               setRequired(false);
          } catch (cause) { setError(cause instanceof Error ? cause.message : 'Setup failed'); }
          finally { setSaving(false); }
     }

     return <main className="container py-5" style={{ maxWidth: 520 }}>
          <h1 className="h4 mb-4"><ShieldCheck size={24} className="me-2" />Prime Laboratory Basic</h1>
          {error && <Alert variant="danger">{error}</Alert>}
          {required === null && !error && <Spinner animation="border" role="status"><span className="visually-hidden">Loading setup</span></Spinner>}
          {required === false && <><Alert variant="success">Administrator setup is complete.</Alert><Link href="/authentication/login" className="btn btn-primary">Sign In</Link></>}
          {required && <Form onSubmit={submit}>
               <h2 className="h5 mb-4">Create Administrator</h2>
                 <Form.Group className="mb-3" controlId="setup-laboratory"><Form.Label>Laboratory Name</Form.Label><Form.Control required maxLength={255} value={laboratoryName} onChange={event => setLaboratoryName(event.target.value)} /></Form.Group>
               <Form.Group className="mb-3" controlId="setup-username"><Form.Label>Username</Form.Label><Form.Control autoComplete="username" minLength={3} maxLength={100} required value={username} onChange={event => setUsername(event.target.value)} /></Form.Group>
               <Form.Group className="mb-3" controlId="setup-password"><Form.Label>Password</Form.Label><Form.Control type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={password} onChange={event => setPassword(event.target.value)} /></Form.Group>
               <Form.Group className="mb-4" controlId="setup-confirmation"><Form.Label>Confirm Password</Form.Label><Form.Control type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={confirmation} onChange={event => setConfirmation(event.target.value)} /></Form.Group>
               <Button type="submit" disabled={saving}>{saving ? 'Creating Administrator...' : 'Create Administrator'}</Button>
          </Form>}
     </main>;
}
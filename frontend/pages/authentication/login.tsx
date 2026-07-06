import { FormEvent, useState } from 'react';
import { useRouter } from 'next/router';
import { Alert, Spinner } from 'react-bootstrap';
import { useApp } from '@/context/AppContext';
import { Shield, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { loginUser } from '@/lib/auth-cookies';
import styles from './login.module.css';

export default function LoginPage() {
    const router = useRouter();
    const { setCompany } = useApp();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [loginStatus, setLoginStatus] = useState<'idle' | 'error' | 'success'>('idle');
    const [message, setMessage] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!username.trim() || !password.trim()) {
            return;
        }

        setIsSubmitting(true);
        setLoginStatus('idle');
        setMessage('');

        try {
            // Authenticate via Next.js API route (which calls backend and sets HTTP-only cookie)
            const loginResponse = await loginUser({
                username: username.trim(),
                password: password.trim(),
            });

            // Check if login was successful
            if (!loginResponse.success) {
                setLoginStatus('error');
                setMessage(loginResponse.error || 'Invalid credentials. Please try again.');
                setIsSubmitting(false);
                return; // Don't continue, app won't break
            }

            // Fetch facility data to get lab name (optional)
            try {
                const facilityResponse = await fetch('/api/v1/facilities', {
                    method: 'GET',
                    credentials: 'include',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                });

                if (facilityResponse.ok) {
                    const facilities = await facilityResponse.json();
                    if (Array.isArray(facilities) && facilities.length > 0) {
                        setCompany(facilities[0].FacilityName);
                    } else if (facilities && facilities.FacilityName) {
                        setCompany(facilities.FacilityName);
                    }
                }
            } catch (facilityError) {
                console.warn('Failed to fetch facility data:', facilityError);
                // Continue anyway, facility data is optional
            }

            setLoginStatus('success');
            setMessage('Login successful. Redirecting...');

            // Redirect after a short delay
            setTimeout(() => {
                router.push('/');
            }, 1000);
        } catch (error) {
            console.error('Login error:', error);
            setLoginStatus('error');
            setMessage('An unexpected error occurred. Please try again.');
            setIsSubmitting(false);
        }
    }

    return (
        <div className={styles.splitLayout}>
            {/* Left side - Branding */}
            <div className={styles.brandingSide}>
                <div className={styles.brandOverlay}>
                    <div className={styles.brandContent}>
                        <div className={styles.brandLogo}>
                            <Shield size={48} className={styles.logoIcon} />
                            <span className={styles.brandTitle}>Prime Lab System (PLS)</span>
                        </div>
                        <div className={styles.brandText}>
                            <h1 className={styles.heroTitle}>BASIC Laboratory Management System</h1>
                            <p className={styles.heroSubtitle}>
                                Streamline your laboratory operations, enhance patient care, and drive efficiency with our comprehensive LIMS solution.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right side - Login Form */}
            <div className={styles.formSide}>
                <div className={styles.formContainer}>
                    <div className={styles.loginHeader}>
                        <h2 className={styles.welcomeTitle}>Welcome Back</h2>
                        <p className={styles.welcomeSubtitle}>Sign in to your account to continue</p>
                    </div>

                    {loginStatus !== 'idle' && (
                        <Alert variant={loginStatus === 'error' ? 'danger' : 'success'} className="mb-4 border-0 shadow-sm">
                            <div className="text-sm font-medium">{message}</div>
                        </Alert>
                    )}

                    <form className={styles.loginForm} onSubmit={handleSubmit}>
                        <div className={styles.formGroup}>
                            <label htmlFor="username" className={styles.formLabel}>
                                Username
                            </label>
                            <div className={styles.inputWrapper}>
                                <Mail size={20} className={styles.inputIcon} />
                                <input
                                    id="username"
                                    name="username"
                                    type="text"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className={styles.formInput}
                                    placeholder="Enter your username"
                                    required
                                    autoComplete="username"
                                />
                            </div>
                        </div>

                        <div className={styles.formGroup}>
                            <label htmlFor="password" className={styles.formLabel}>
                                Password
                            </label>
                            <div className={styles.inputWrapper}>
                                <Lock size={20} className={styles.inputIcon} />
                                <input
                                    id="password"
                                    name="password"
                                    type={showPassword ? 'text' : 'password'}
                                    className={styles.formInput}
                                    placeholder="Enter your password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    autoComplete="current-password"
                                />
                                <button
                                    type="button"
                                    className={styles.passwordToggle}
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>
                        </div>

                        <button type="submit" className={styles.signInButton} disabled={isSubmitting || !username.trim() || !password.trim()}>
                            {isSubmitting && <Spinner size="sm" animation="border" role="status" aria-hidden="true" className="me-2" />}
                            <span>{isSubmitting ? (loginStatus === 'success' ? 'Redirecting...' : 'Signing in...') : 'Sign In'}</span>
                        </button>
                    </form>

                    <div className={styles.footer}>
                        <p>© {new Date().getFullYear()} Prime Laboratory System. All rights reserved.</p>
                    </div>
                </div>
            </div>
        </div>
    );
}

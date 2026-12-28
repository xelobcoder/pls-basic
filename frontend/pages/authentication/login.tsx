import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { Alert, Spinner } from 'react-bootstrap';
import {
    Activity,
    ArrowRight,
    BarChart2,
    ClipboardList,
    Eye,
    EyeOff,
    FileCheck2,
    FlaskConical,
    Lock,
    Server,
    ShieldCheck,
    User,
} from 'lucide-react';
import { loginUser } from '@/lib/auth-cookies';
import styles from './login.module.css';

export default function LoginPage() {
    const router = useRouter();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [loginStatus, setLoginStatus] = useState<'idle' | 'error' | 'success'>('idle');
    const [message, setMessage] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [primaryColor, setPrimaryColor] = useState<'ghana-blue' | 'prime-green'>('ghana-blue');

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const cached = window.localStorage.getItem('primebasic-primary-color');
            if (cached === 'prime-green' || cached === 'ghana-blue') {
                setPrimaryColor(cached);
                document.documentElement.dataset.primaryColor = cached;
            }
        }
        fetch('/api/backend/appearance/theme')
            .then(r => (r.ok ? r.json() : null))
            .then(data => {
                if (data?.primaryColor === 'prime-green' || data?.primaryColor === 'ghana-blue') {
                    setPrimaryColor(data.primaryColor);
                    document.documentElement.dataset.primaryColor = data.primaryColor;
                    window.localStorage.setItem('primebasic-primary-color', data.primaryColor);
                }
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
        fetch('/api/backend/setup')
            .then(response => response.json())
            .then(data => {
                if (data.setupRequired) {
                    void router.replace('/authentication/setup');
                }
            })
            .catch(() => {
                setLoginStatus('error');
                setMessage('The local laboratory service is unavailable. Restart the application.');
            });
    }, [router]);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!username.trim() || !password) {
            setLoginStatus('error');
            setMessage('Enter your username and password to sign in.');
            return;
        }

        setIsSubmitting(true);
        setLoginStatus('idle');
        setMessage('');

        try {
            const loginResponse = await loginUser({
                username: username.trim(),
                password,
            });

            if (!loginResponse.success) {
                setLoginStatus('error');
                setMessage(loginResponse.error || 'Invalid username or password. Please try again.');
                setIsSubmitting(false);
                return;
            }

            setLoginStatus('success');
            setMessage('Authenticated. Opening workspace...');
            window.location.replace('/');
        } catch (error) {
            console.error('Login error:', error);
            setLoginStatus('error');
            setMessage('Unable to reach the authentication service. Please try again.');
            setIsSubmitting(false);
        }
    }

    return (
        <div className={`${styles.loginWrap} ${primaryColor === 'prime-green' ? styles.primeGreenTheme : styles.ghanaBlueTheme}`}>
            {/* Left side - PPS Enterprise + MTN Ghana Branding */}
            <div className={styles.brandingSide}>
                <div className={styles.brandInner}>
                    <div className={styles.brandHeader}>
                        <div className={styles.brandMark}>
                            <FlaskConical size={23} strokeWidth={2.3} />
                        </div>
                        <div>
                            <div className={styles.brandTitle}>Prime Lab System · PLS Basic</div>
                            <div className={styles.brandTagline}>Laboratory Management &amp; Reporting Suite</div>
                        </div>
                    </div>

                    <h1 className={styles.heroTitle}>
                        Built for Precision{' '}
                        <span className={styles.heroHighlight}>Laboratory Operations.</span>
                    </h1>
                    <p className={styles.heroSubtitle}>
                        Rapid patient intake, structured diagnostic result entry, multi-test PDF reporting,
                        and real-time laboratory analytics engineered for reliable daily workflows.
                    </p>

                    <div className={styles.featureGrid}>
                        {[
                            {
                                icon: <ClipboardList size={18} />,
                                title: 'Daily Request Queue',
                                desc: 'End-to-end sample tracking',
                            },
                            {
                                icon: <Activity size={18} />,
                                title: 'Visit Result Entry',
                                desc: 'Live reference flags & checks',
                            },
                            {
                                icon: <FileCheck2 size={18} />,
                                title: 'Combined Reports',
                                desc: 'Print-ready multi-test PDFs',
                            },
                            {
                                icon: <BarChart2 size={18} />,
                                title: 'Live Lab Analytics',
                                desc: 'Revenue & turnaround insights',
                            },
                        ].map(item => (
                            <div key={item.title} className={styles.featureCard}>
                                <span className={styles.featureIcon}>{item.icon}</span>
                                <div>
                                    <div className={styles.featureTitle}>{item.title}</div>
                                    <div className={styles.featureDesc}>{item.desc}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Right side - Workstation Login */}
            <div className={styles.formSide}>
                <div className={styles.formInner}>
                    <div className={styles.workstationBadge}>
                        <ShieldCheck size={13} />
                        <span>Laboratory Workstation</span>
                    </div>

                    <h2 className={styles.welcomeTitle}>Welcome back</h2>
                    <p className={styles.welcomeSubtitle}>
                        Sign in with your staff credentials to start your shift
                    </p>

                    {loginStatus !== 'idle' && (
                        <Alert
                            variant={loginStatus === 'error' ? 'danger' : 'success'}
                            className="mb-3 py-2 px-3 small fw-semibold"
                        >
                            {message}
                        </Alert>
                    )}

                    <form className={styles.loginForm} onSubmit={handleSubmit}>
                        <div className={styles.field}>
                            <label htmlFor="username" className={styles.formLabel}>
                                Username
                            </label>
                            <div className={styles.inputWrap}>
                                <span className={styles.inputIcon}>
                                    <User size={16} />
                                </span>
                                <input
                                    id="username"
                                    name="username"
                                    type="text"
                                    autoFocus
                                    value={username}
                                    onChange={e => setUsername(e.target.value)}
                                    className={styles.formInput}
                                    placeholder="Enter your username"
                                    required
                                    autoComplete="username"
                                />
                            </div>
                        </div>

                        <div className={styles.field}>
                            <label htmlFor="password" className={styles.formLabel}>
                                Password
                            </label>
                            <div className={styles.inputWrap}>
                                <span className={styles.inputIcon}>
                                    <Lock size={16} />
                                </span>
                                <input
                                    id="password"
                                    name="password"
                                    type={showPassword ? 'text' : 'password'}
                                    className={styles.formInput}
                                    style={{ paddingRight: '2.5rem' }}
                                    placeholder="Enter your password"
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    required
                                    autoComplete="current-password"
                                />
                                <button
                                    type="button"
                                    className={styles.passwordToggle}
                                    onClick={() => setShowPassword(prev => !prev)}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            className={styles.signInButton}
                            disabled={isSubmitting || !username.trim() || !password}
                        >
                            {isSubmitting ? (
                                <>
                                    <Spinner size="sm" animation="border" role="status" aria-hidden="true" />
                                    <span>{loginStatus === 'success' ? 'Opening Workspace...' : 'Authenticating...'}</span>
                                </>
                            ) : (
                                <>
                                    <span>Sign In to Workstation</span>
                                    <ArrowRight size={17} />
                                </>
                            )}
                        </button>
                    </form>

                    <div className={styles.footerMeta}>
                        <span className="d-inline-flex align-items-center gap-1">
                            <Server size={13} />
                            <span className={styles.statusDot} />
                            <span>Local LIMS Node</span>
                        </span>
                        <span>© {new Date().getFullYear()} Prime Laboratory System</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

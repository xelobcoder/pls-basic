'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useApp } from '@/context/AppContext';
import { logoutUser } from '@/lib/auth-cookies';
import styles from './logout.module.css';

export default function LogoutPage() {
    const router = useRouter();
    const { logout } = useApp();
    const [logoutStatus, setLogoutStatus] = useState<'logging-out' | 'logged-out' | 'error'>('logging-out');
    const [errorMessage, setErrorMessage] = useState('');

    useEffect(() => {
        async function performLogout() {
            try {
                // Clear cookie via Next.js API route
                const result = await logoutUser();

                if (result.success) {
                    // Clear app context
                    logout();

                    setLogoutStatus('logged-out');

                    // Redirect after a delay
                    setTimeout(() => {
                        router.push('/authentication/login');
                    }, 2000);
                } else {
                    setLogoutStatus('error');
                    setErrorMessage('Failed to logout. Please try again.');
                }
            } catch (error) {
                console.error('Logout error:', error);
                setLogoutStatus('error');
                setErrorMessage('An error occurred during logout.');
            }
        }

        performLogout();
    }, [logout, router]);

    return (
        <div className={styles.logoutContainer}>
            <div className={styles.logoutCard}>
                <div className={styles.logoutContent}>
                    {logoutStatus === 'logging-out' && (
                        <>
                            <div className={styles.spinner}></div>
                            <h2 className={styles.logoutTitle}>Logging out...</h2>
                            <p className={styles.logoutMessage}>Please wait while we secure your session.</p>
                        </>
                    )}

                    {logoutStatus === 'logged-out' && (
                        <>
                            <div className={styles.successIcon}>✓</div>
                            <h2 className={styles.logoutTitle}>Logged out successfully</h2>
                            <p className={styles.logoutMessage}>You will be redirected to the login page shortly.</p>
                        </>
                    )}

                    {logoutStatus === 'error' && (
                        <>
                            <div className={styles.errorIcon}>!</div>
                            <h2 className={styles.logoutTitle}>Logout failed</h2>
                            <p className={styles.logoutMessage}>{errorMessage}</p>
                            <button
                                className={styles.retryButton}
                                onClick={() => {
                                    router.push('/authentication/login');
                                }}
                            >
                                Return to Login
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

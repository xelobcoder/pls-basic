import type { AppProps } from 'next/app';
import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { ThemeProvider } from 'next-themes';
import { AppProvider } from '@/context/AppContext';
import { useApp } from '@/context/AppContext';
import { SidebarProvider } from '@/context/SidebarContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import './globals.css';

interface AuthenticatedShellProps {
    Component: AppProps['Component'];
    pageProps: AppProps['pageProps'];
}

function AuthenticatedShell({ Component, pageProps }: AuthenticatedShellProps) {
    const router = useRouter();
    const { isAuthenticated, isHydrated } = useApp();
    const isAuthenticationPage = router.pathname.startsWith('/authentication');

    useEffect(() => {
        // Wait for hydration before running auth checks
        if (!isHydrated) {
            return;
        }

        if (!isAuthenticated && !isAuthenticationPage) {
            router.replace('/authentication/login');
        }

        if (isAuthenticated && isAuthenticationPage && router.pathname.endsWith('/login')) {
            router.replace('/');
        }
    }, [isAuthenticated, isAuthenticationPage, router, isHydrated]);

    // Show nothing while hydrating
    if (!isHydrated) {
        return null;
    }

    if (isAuthenticationPage) {
        return <Component {...pageProps} />;
    }

    if (!isAuthenticated) {
        return null;
    }

    return (
        <SidebarProvider>
            <DashboardLayout>
                <Component {...pageProps} />
            </DashboardLayout>
        </SidebarProvider>
    );
}

export default function App({ Component, pageProps }: AppProps) {
    return (
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
            <AppProvider>
                <AuthenticatedShell Component={Component} pageProps={pageProps} />
            </AppProvider>
        </ThemeProvider>
    );
}
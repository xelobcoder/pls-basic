import type { AppProps } from 'next/app';
import Head from 'next/head';
import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { Ubuntu } from 'next/font/google';
import { ThemeProvider, useTheme } from 'next-themes';
import { AppProvider } from '@/context/AppContext';
import { useApp } from '@/context/AppContext';
import { SidebarProvider } from '@/context/SidebarContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PwaOfflineManager } from '@/components/PwaOfflineManager';
import './globals.css';

const ubuntu = Ubuntu({
    subsets: ['latin'],
    weight: ['400', '500', '700'],
    variable: '--gr-font-ubuntu',
    display: 'swap',
});
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/lato/400.css';
import '@fontsource/lato/700.css';
import '@fontsource/lato/900.css';
import '@fontsource/raleway/400.css';
import '@fontsource/raleway/500.css';
import '@fontsource/raleway/600.css';
import '@fontsource/raleway/700.css';
import '@fontsource/open-sans/400.css';
import '@fontsource/open-sans/300.css';
import '@fontsource/open-sans/500.css';
import '@fontsource/open-sans/600.css';
import '@fontsource/open-sans/700.css';
import '@fontsource/open-sans/800.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import '@fontsource/nunito-sans/400.css';
import '@fontsource/nunito-sans/600.css';
import '@fontsource/nunito-sans/700.css';
import '@fontsource/source-sans-3/400.css';
import '@fontsource/source-sans-3/600.css';
import '@fontsource/source-sans-3/700.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import '@fontsource/noto-sans/400.css';
import '@fontsource/noto-sans/500.css';
import '@fontsource/noto-sans/600.css';
import '@fontsource/noto-sans/700.css';
import '@fontsource/work-sans/400.css';
import '@fontsource/work-sans/600.css';
import '@fontsource/work-sans/700.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/public-sans/400.css';
import '@fontsource/public-sans/600.css';
import '@fontsource/public-sans/700.css';
import '@fontsource/fira-sans/400.css';
import '@fontsource/fira-sans/500.css';
import '@fontsource/fira-sans/600.css';
import '@fontsource/fira-sans/700.css';
import '@fontsource/lexend-deca/400.css';
import '@fontsource/lexend-deca/600.css';
import '@fontsource/lexend-deca/700.css';

function ThemeSync() {
    const { resolvedTheme, theme } = useTheme();

    useEffect(() => {
        if (typeof document === 'undefined') return;
        const activeTheme = (resolvedTheme || theme) === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-bs-theme', activeTheme);
    }, [resolvedTheme, theme]);

    return null;
}

interface AuthenticatedShellProps {
    Component: AppProps['Component'];
    pageProps: AppProps['pageProps'];
}

function AuthenticatedShell({ Component, pageProps }: AuthenticatedShellProps) {
    const router = useRouter();
    const { isAuthenticated, isHydrated } = useApp();
    const currentPath = router.pathname;
    const isAuthenticationPage = currentPath.startsWith('/authentication');

    useEffect(() => {
        // Wait for hydration before running auth checks
        if (!isHydrated) {
            return;
        }

        if (!isAuthenticated && !isAuthenticationPage) {
            void router.replace('/authentication/login');
            return;
        }

        if (isAuthenticated && isAuthenticationPage && currentPath.endsWith('/login')) {
            void router.replace('/');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated, isAuthenticationPage, currentPath, isHydrated]);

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

    const isStandaloneReport = currentPath.startsWith('/reports/service/');

    if (isStandaloneReport) {
        return <Component {...pageProps} />;
    }

    const hideSidebar =
        router.pathname === '/operations/visit' ||
        router.pathname === '/imaging/result/[serviceid]';

    return (
        <SidebarProvider>
            <DashboardLayout showSidebar={!hideSidebar}>
                <Component {...pageProps} />
            </DashboardLayout>
        </SidebarProvider>
    );
}

export default function App({ Component, pageProps }: AppProps) {
    useEffect(() => {
        if (typeof document === 'undefined') return;
        document.documentElement.classList.add(ubuntu.variable);
        return () => {
            document.documentElement.classList.remove(ubuntu.variable);
        };
    }, []);

    return (
        <div className={ubuntu.variable}>
            <Head>
                <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
            </Head>
            <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
                <ThemeSync />
                <AppProvider>
                    <AuthenticatedShell Component={Component} pageProps={pageProps} />
                    <PwaOfflineManager />
                </AppProvider>
            </ThemeProvider>
        </div>
    );
}
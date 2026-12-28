'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Dropdown } from 'react-bootstrap';
import { useTheme } from 'next-themes';
import { useApp } from '@/context/AppContext';
import { useSidebar } from '@/context/SidebarContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { resolveFontFamily, useLayoutPreference } from '@/hooks/useLayoutPreference';
import { Toaster } from 'sonner';
import {
    Menu,
    House,
    Users,
    Settings,
    Sun,
    Moon,
    LogOut,
    Building2,
    Receipt,
    Stethoscope,
    ArrowLeft,
    ArrowRight,
    LayoutGrid,
    ClipboardList,
    BarChart3,
} from 'lucide-react';
import styles from './DashboardLayout.module.css';

interface DashboardLayoutProps {
    children: ReactNode;
    showSidebar?: boolean;
    title?: string;
    showActionButtons?: boolean;
    customActions?: ReactNode;
    showSearch?: boolean;
    onSearch?: (query: string) => void;
}

export function DashboardLayout({
    children,
    showSidebar = true,
    customActions,
    showActionButtons = true,
}: DashboardLayoutProps) {
    const { user, company } = useApp();
    const { isOpen, toggleSidebar } = useSidebar();
    const { layout, fontFamily, primaryColor } = useLayoutPreference(user?.employeeid);
    const { theme, resolvedTheme, setTheme } = useTheme();

    const [mounted, setMounted] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (typeof document === 'undefined') return;
        const activeTheme = (resolvedTheme || theme) === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-bs-theme', activeTheme);
    }, [resolvedTheme, theme]);

    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }

        const family = resolveFontFamily(fontFamily);
        document.documentElement.style.setProperty('--theme-font-family', family);
        document.documentElement.style.setProperty('--font-sans', family);
        document.documentElement.style.setProperty('--bs-body-font-family', family);
        document.documentElement.style.setProperty('--bs-font-sans-serif', family);
        document.documentElement.dataset.primaryColor = primaryColor === 'prime-green' ? 'prime-green' : 'ghana-blue';
    }, [fontFamily, primaryColor]);

    const quickApps = useMemo(() => [
        { icon: House, label: 'Dashboard', href: '/' },
        { icon: ClipboardList, label: 'Requests', href: '/operations' },
        { icon: Users, label: 'Patients', href: '/patients' },
        { icon: Stethoscope, label: 'Practitioners', href: '/practitioners' },
        { icon: Building2, label: 'Organizations', href: '/organizations' },
        { icon: BarChart3, label: 'Reports', href: '/reports' },
    ], []);

    const labName = (company || '').trim() || 'Prime Laboratory Basic';

    return (
        <div
            className={`${styles.container} ${layout === 'slack' ? styles.workspace : layout === 'classical' ? styles.classical : styles.portal} ${!showSidebar ? styles.noSidebar : ''}`}
            data-layout={layout}
            onKeyDown={event => { if (event.key === 'Escape') setMobileOpen(false); }}
        >
            {showSidebar && mobileOpen && (
                <button
                    type="button"
                    aria-label="Close navigation"
                    className={`${styles.mobileOverlay} d-print-none`}
                    onClick={() => setMobileOpen(false)}
                />
            )}
            {showSidebar && (
                <div
                    id="staff-section-navigation"
                    className={`${styles.leftColumn} ${mobileOpen ? styles.mobileOpen : ''} d-print-none`}
                >
                    <Sidebar layout={layout} onNavigate={() => setMobileOpen(false)} />
                </div>
            )}

            <header className={`${styles.darkHeader} d-print-none`}>
                <div className={styles.headerContent}>
                    <div className={styles.headerCompany}>
                        {showSidebar && (
                            <>
                                <button
                                    type="button"
                                    className={`${styles.sidebarToggleHeader} d-none d-md-inline-flex`}
                                    onClick={toggleSidebar}
                                    title={isOpen ? 'Collapse navigation' : 'Expand navigation'}
                                    aria-label={isOpen ? 'Collapse navigation' : 'Expand navigation'}
                                    aria-expanded={isOpen}
                                >
                                    {isOpen ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
                                </button>
                                <button
                                    type="button"
                                    className={styles.mobileMenuButton}
                                    onClick={() => setMobileOpen(open => !open)}
                                    aria-label="Toggle navigation menu"
                                    aria-expanded={mobileOpen}
                                    aria-controls="staff-section-navigation"
                                >
                                    <Menu size={18} />
                                </button>
                            </>
                        )}
                        {layout === 'slack' && <Image src="/pls-logo.png" alt="Prime Laboratory System" width={32} height={32} />}
                        <h2 className={styles.companyName} title={labName}>{labName}</h2>
                    </div>

                    <div className={styles.headerActions}>
                        {customActions}

                        <div className={styles.userInfoBlock}>
                            <div className={styles.userBadge}>
                                <span className={styles.userAvatar}>
                                    {(user?.username || 'U').charAt(0).toUpperCase()}
                                </span>
                                <div className={styles.userText}>
                                    <span className={styles.userPrimary}>{user?.username || 'User'}</span>
                                    <span className={styles.userRoleBadge}>{user?.role || 'Staff'}</span>
                                </div>
                            </div>
                        </div>

                        {showActionButtons && (
                            <button
                                type="button"
                                className={styles.themeToggle}
                                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                                title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
                                aria-label="Toggle theme"
                            >
                                {mounted && theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
                            </button>
                        )}

                        <Dropdown align="end">
                            <Dropdown.Toggle id="role-links-dropdown" variant="outline-light" className={styles.roleDropdownToggle} aria-label="Quick apps and account menu">
                                <LayoutGrid size={17} />
                            </Dropdown.Toggle>
                            <Dropdown.Menu className={styles.roleDropdownMenu}>
                                <div className={styles.dropdownProfileHead}>
                                    <span className={styles.dropdownAvatar}>
                                        {(user?.username || 'U').charAt(0).toUpperCase()}
                                    </span>
                                    <div className={styles.dropdownProfileCopy}>
                                        <strong className={styles.dropdownProfileName}>{user?.username || 'User'}</strong>
                                        <span className={styles.dropdownProfileRole}>{user?.role || 'Staff'}</span>
                                    </div>
                                </div>

                                <div className={styles.dropdownSection}>
                                    <div className={styles.dropdownSectionTitle}>Quick Apps</div>
                                    <div className={styles.dropdownGrid}>
                                        {quickApps.map((link) => (
                                            <Link
                                                key={link.href}
                                                href={link.href}
                                                className={styles.dropdownGridItem}
                                            >
                                                <span className={styles.dropdownGridIcon}><link.icon size={17} strokeWidth={1.9} /></span>
                                                <span className={styles.dropdownGridLabel}>{link.label}</span>
                                            </Link>
                                        ))}
                                    </div>
                                </div>

                                <div className={styles.dropdownDivider} />

                                <div className={styles.dropdownSection}>
                                    <div className={styles.dropdownSectionTitle}>Account</div>
                                    <Link href="/patients/transactions" className={styles.roleDropdownItem}>
                                        <span className={styles.dropdownIcon}><Receipt size={16} /></span>
                                        <span className={styles.dropdownItemCopy}>
                                            <span className={styles.dropdownItemTitle}>Transactions</span>
                                            <span className={styles.dropdownItemSubtitle}>Billing &amp; payment history</span>
                                        </span>
                                    </Link>
                                    <Link href="/settings" className={styles.roleDropdownItem}>
                                        <span className={styles.dropdownIcon}><Settings size={16} /></span>
                                        <span className={styles.dropdownItemCopy}>
                                            <span className={styles.dropdownItemTitle}>Settings</span>
                                            <span className={styles.dropdownItemSubtitle}>Appearance, backup &amp; config</span>
                                        </span>
                                    </Link>
                                </div>

                                <div className={styles.dropdownDivider} />

                                <div className={styles.dropdownLogoutWrap}>
                                    <Link href="/authentication/logout" className={`${styles.roleDropdownItem} ${styles.logoutItem}`}>
                                        <span className={styles.dropdownIcon}><LogOut size={16} /></span>
                                        <span className={styles.dropdownItemTitle}>Sign out</span>
                                    </Link>
                                </div>
                            </Dropdown.Menu>
                        </Dropdown>
                    </div>
                </div>
            </header>

            <main className={styles.mainContent}>
                <div className={styles.contentWrapper} data-pls-tables>
                    {children}
                </div>
                <Toaster position="top-center" />
            </main>
        </div>
    );
}

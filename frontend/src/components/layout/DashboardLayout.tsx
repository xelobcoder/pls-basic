'use client';

import Link from 'next/link';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Dropdown, Modal, Button } from 'react-bootstrap';
import { useTheme } from 'next-themes';
import { useSidebar } from '@/context/SidebarContext';
import { useApp } from '@/context/AppContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Toaster } from 'sonner';
import { Menu } from 'lucide-react';
import styles from './DashboardLayout.module.css';

interface DashboardLayoutProps {
    children: ReactNode;
    title?: string;
    showActionButtons?: boolean;
    customActions?: ReactNode;
    showSearch?: boolean;
    onSearch?: (query: string) => void;
}

export function DashboardLayout({
    children,
    customActions,
    showActionButtons = true,
}: DashboardLayoutProps) {
    const { toggleSidebar } = useSidebar();
    const { user, company, daysToExpiration } = useApp();
    const { theme, setTheme } = useTheme();

    const [mounted, setMounted] = useState(false);
    const [isFontSelectorOpen, setIsFontSelectorOpen] = useState(false);
    const [selectedFont, setSelectedFont] = useState('inter');

    const fontOptions = useMemo(() => [
        { key: 'inter', label: 'Inter', value: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
        { key: 'candara', label: 'Candara', value: "Candara, Calibri, 'Segoe UI', sans-serif" },
        { key: 'poppins', label: 'Poppins', value: "'Poppins', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
        { key: 'roboto', label: 'Roboto', value: "'Roboto', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
        { key: 'lato', label: 'Lato', value: "'Lato', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
        { key: 'calibri', label: 'Calibri', value: "Calibri, Candara, 'Segoe UI', sans-serif" },
        { key: 'segoe-ui', label: 'Segoe UI', value: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif" },
        { key: 'arial', label: 'Arial', value: "Arial, Helvetica, sans-serif" },
        { key: 'verdana', label: 'Verdana', value: "Verdana, Geneva, sans-serif" },
        { key: 'tahoma', label: 'Tahoma', value: "Tahoma, Verdana, sans-serif" },
        { key: 'trebuchet', label: 'Trebuchet MS', value: "'Trebuchet MS', Helvetica, sans-serif" },
        { key: 'georgia', label: 'Georgia', value: "Georgia, 'Times New Roman', serif" },
        { key: 'times-new-roman', label: 'Times New Roman', value: "'Times New Roman', Times, serif" },
        { key: 'cambria', label: 'Cambria', value: "Cambria, Georgia, serif" },
        { key: 'garamond', label: 'Garamond', value: "Garamond, 'Times New Roman', serif" },
        { key: 'palatino', label: 'Palatino Linotype', value: "'Palatino Linotype', Palatino, serif" },
    ], []);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }

        const savedFont = window.localStorage.getItem('primebasic-font') || 'inter';
        applyFontPreference(savedFont);
        setSelectedFont(savedFont);
    }, []);

    const quickApps = useMemo(() => [
        { icon: '🏠', label: 'Dashboard', href: '/' },
        { icon: '👥', label: 'Patients', href: '/patients' },
        { icon: '👨‍⚕️', label: 'Practitioners', href: '/practitioners' },
        { icon: '🏥', label: 'Organizations', href: '/organizations' },
        { icon: '💳', label: 'Transactions', href: '/patients/transactions' },
        { icon: '⚙️', label: 'Settings', href: '/settings' },
    ], []);

    function applyFontPreference(fontKey: string) {
        if (typeof window === 'undefined') {
            return;
        }

        const root = document.documentElement;
        const selected = fontOptions.find((font) => font.key === fontKey)?.value || fontOptions[0].value;
        root.style.setProperty('--theme-font-family', selected);
        root.style.setProperty('--font-sans', selected);
        window.localStorage.setItem('primebasic-font', fontKey);
        setSelectedFont(fontKey);
    }

    function getLicenseColor() {
        if (daysToExpiration <= 7) {
            return '#dc3545';
        }

        if (daysToExpiration <= 30) {
            return '#ffc107';
        }

        return '#28a745';
    }

    const labName = (company || '').trim();

    return (
        <div className={styles.container}>
            <div className={`${styles.leftColumn} d-print-none`}>
                <Sidebar />
            </div>

            <header className={`${styles.darkHeader} d-print-none`}>
                <div className={styles.headerContent}>
                    <div className={styles.headerCompany}>
                        <h2 className={styles.companyName} title={labName}>{labName}</h2>
                    </div>

                    <div className={styles.headerActions}>
                        {customActions}

                        <div className={styles.userInfoBlock}>
                            <span className={styles.userPrimary}>{user?.username || 'User'}({user?.role || 'Role'})</span>
                            <span className={styles.userSecondary} style={{ color: getLicenseColor() }}>
                                {daysToExpiration > 0
                                    ? `${daysToExpiration} days to expiration of license`
                                    : daysToExpiration === 0
                                        ? 'Expires today'
                                        : 'Expired'}
                            </span>
                        </div>

                        {showActionButtons && (
                            <button
                                className={styles.themeToggle}
                                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                                title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
                                aria-label="Toggle theme"
                            >
                                {mounted && theme === 'light' ? '🌙' : '☀️'}
                            </button>
                        )}

                        {showActionButtons && (
                            <button
                                className={styles.fontSelectorButton}
                                onClick={() => setIsFontSelectorOpen(true)}
                                title="Change Font"
                                aria-label="Change application font"
                            >
                                <span>🔤</span>
                            </button>
                        )}

                        <button
                            className={styles.mobileMenuButton}
                            onClick={toggleSidebar}
                            aria-label="Toggle navigation menu"
                        >
                            <Menu size={18} />
                        </button>

                        <Dropdown>
                            <Dropdown.Toggle id="role-links-dropdown" variant="outline-light" className={styles.roleDropdownToggle}>
                                <Menu size={18} />
                            </Dropdown.Toggle>
                            <Dropdown.Menu className={styles.roleDropdownMenu}>
                                <div className={styles.dropdownSection}>
                                    <div className={styles.dropdownSectionTitle}>Quick Apps</div>
                                    <div className={styles.dropdownGrid}>
                                        {quickApps.map((link) => (
                                            <Link
                                                key={link.href}
                                                href={link.href}
                                                className={styles.dropdownGridItem}
                                            >
                                                <span className={styles.dropdownGridIcon}>{link.icon}</span>
                                                <span className={styles.dropdownGridLabel}>{link.label}</span>
                                            </Link>
                                        ))}
                                    </div>
                                </div>

                                <Dropdown.Divider />

                                <div className={styles.dropdownSection}>
                                    <div className={styles.dropdownSectionTitle}>Account</div>
                                    <Dropdown.Item
                                        onClick={() => setIsFontSelectorOpen(true)}
                                        className={styles.roleDropdownItem}
                                    >
                                        <span className={styles.dropdownIcon}>🔤</span>
                                        <span>
                                            <div className={styles.dropdownItemTitle}>Font</div>
                                            <div className={styles.dropdownItemSubtitle}>Change application font</div>
                                        </span>
                                    </Dropdown.Item>
                                    <Dropdown.Item href="/settings" className={styles.roleDropdownItem}>
                                        <span className={styles.dropdownIcon}>⚙️</span>
                                        <span>
                                            <div className={styles.dropdownItemTitle}>Settings</div>
                                            <div className={styles.dropdownItemSubtitle}>Preferences and configuration</div>
                                        </span>
                                    </Dropdown.Item>
                                </div>

                                <Dropdown.Divider />

                                <Dropdown.Item href="/authentication/logout" className={`${styles.roleDropdownItem} ${styles.logoutItem}`}>
                                    <span className={styles.dropdownIcon}>🚪</span>
                                    Logout
                                </Dropdown.Item>
                            </Dropdown.Menu>
                        </Dropdown>
                    </div>
                </div>
            </header>

            <main className={styles.mainContent}>
                <div className={styles.contentWrapper}>
                    {children}
                </div>
                <Toaster position="top-center" />
            </main>

            <Modal show={isFontSelectorOpen} onHide={() => setIsFontSelectorOpen(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>Choose Font</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <div className="d-flex flex-column gap-2" style={{ maxHeight: '50vh', overflowY: 'auto' }}>
                        {fontOptions.map((font) => (
                            <Button
                                key={font.key}
                                variant={selectedFont === font.key ? 'primary' : 'outline-secondary'}
                                onClick={() => applyFontPreference(font.key)}
                                style={{ fontFamily: font.value }}
                            >
                                {font.label}
                            </Button>
                        ))}
                    </div>
                </Modal.Body>
            </Modal>
        </div>
    );
}
'use client';

import Link from 'next/link';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Dropdown, Modal, Button } from 'react-bootstrap';
import { useTheme } from 'next-themes';
import { useSidebar } from '@/context/SidebarContext';
import { useApp } from '@/context/AppContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Toaster } from 'sonner';
import { Menu, LayoutDashboard, PanelsLeftBottom, House, FlaskConical, Users, Settings, Sun, Moon, Type, LogOut, Building2, Receipt, Stethoscope } from 'lucide-react';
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
    const [layout, setLayout] = useState<'portal' | 'slack'>('portal');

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

        const savedLayout = window.localStorage.getItem('primebasic-layout') === 'slack' ? 'slack' : 'portal';
        setLayout(savedLayout);
        const savedFont = window.localStorage.getItem('primebasic-font') || (savedLayout === 'slack' ? 'lato' : 'inter');
        applyFontPreference(savedFont, false);
        setSelectedFont(savedFont);
    }, []);

    const quickApps = useMemo(() => [
        { icon: House, label: 'Dashboard', href: '/' },
        { icon: Users, label: 'Patients', href: '/patients' },
        { icon: Stethoscope, label: 'Practitioners', href: '/practitioners' },
        { icon: Building2, label: 'Organizations', href: '/organizations' },
        { icon: Receipt, label: 'Transactions', href: '/patients/transactions' },
        { icon: Settings, label: 'Settings', href: '/settings' },
    ], []);

    function applyFontPreference(fontKey: string, persist = true) {
        if (typeof window === 'undefined') {
            return;
        }

        const root = document.documentElement;
        const selected = fontOptions.find((font) => font.key === fontKey)?.value || fontOptions[0].value;
        root.style.setProperty('--theme-font-family', selected);
        root.style.setProperty('--font-sans', selected);
        if (persist) window.localStorage.setItem('primebasic-font', fontKey);
        setSelectedFont(fontKey);
    }

    function changeLayout(value: 'portal' | 'slack') {
        setLayout(value);
        window.localStorage.setItem('primebasic-layout', value);
        if (!window.localStorage.getItem('primebasic-font')) applyFontPreference(value === 'slack' ? 'lato' : 'inter', false);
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

    const labName = (company || '').trim() || 'Prime Laboratory Basic';

    return (
        <div className={`${styles.container} ${layout === 'slack' ? styles.workspace : styles.portal}`} data-layout={layout}>
            {layout === 'slack' && <nav className={`${styles.workspaceRail} d-print-none`} aria-label="Workspace modules">
                <Link href="/" title="Dashboard" aria-label="Dashboard"><House size={20} /></Link>
                <Link href="/operations" title="Daily Requests" aria-label="Daily Requests"><FlaskConical size={20} /></Link>
                <Link href="/patients" title="Patients" aria-label="Patients"><Users size={20} /></Link>
                <Link href="/settings" title="Settings" aria-label="Settings"><Settings size={20} /></Link>
            </nav>}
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
                        <div className={styles.layoutSwitch} role="group" aria-label="Application layout">
                            <button type="button" title="Portal layout" aria-label="Portal layout" aria-pressed={layout === 'portal'} onClick={() => changeLayout('portal')}><LayoutDashboard size={18} /></button>
                            <button type="button" title="Workspace layout" aria-label="Workspace layout" aria-pressed={layout === 'slack'} onClick={() => changeLayout('slack')}><PanelsLeftBottom size={18} /></button>
                        </div>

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
                                {mounted && theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
                            </button>
                        )}

                        {showActionButtons && (
                            <button
                                className={styles.fontSelectorButton}
                                onClick={() => setIsFontSelectorOpen(true)}
                                title="Change Font"
                                aria-label="Change application font"
                            >
                                <Type size={18} />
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
                                                <span className={styles.dropdownGridIcon}><link.icon size={18} /></span>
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
                                        <span className={styles.dropdownIcon}><Type size={18} /></span>
                                        <span>
                                            <div className={styles.dropdownItemTitle}>Font</div>
                                            <div className={styles.dropdownItemSubtitle}>Change application font</div>
                                        </span>
                                    </Dropdown.Item>
                                    <Dropdown.Item href="/settings" className={styles.roleDropdownItem}>
                                        <span className={styles.dropdownIcon}><Settings size={18} /></span>
                                        <span>
                                            <div className={styles.dropdownItemTitle}>Settings</div>
                                            <div className={styles.dropdownItemSubtitle}>Preferences and configuration</div>
                                        </span>
                                    </Dropdown.Item>
                                </div>

                                <Dropdown.Divider />

                                <Dropdown.Item href="/authentication/logout" className={`${styles.roleDropdownItem} ${styles.logoutItem}`}>
                                    <span className={styles.dropdownIcon}><LogOut size={18} /></span>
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

            <Modal show={isFontSelectorOpen} onHide={() => setIsFontSelectorOpen(false)} animation={false} dialogClassName={styles.topDialog}>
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
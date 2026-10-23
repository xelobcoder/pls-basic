'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dayjs from 'dayjs';
import { useApp } from '@/context/AppContext';
import { customFetch } from '@/lib/api';
import {
    Activity,
    ArrowRight,
    Building2,
    Calendar,
    CheckCircle2,
    ClipboardList,
    DollarSign,
    FileText,
    FlaskConical,
    Receipt,
    Settings,
    Sparkles,
    Stethoscope,
    TrendingUp,
    UserPlus,
    Users,
} from 'lucide-react';
import styles from '../styles/Dashboard.module.css';

interface WorkflowItem {
    title: string;
    description: string;
    href: string;
    icon: typeof Activity;
    badge: string;
    accentClass: string;
    badgeClass: string;
}

interface WorkflowSection {
    title: string;
    badge: string;
    icon: typeof Activity;
    items: WorkflowItem[];
}

export default function LaboratoryDashboard() {
    const { user, company } = useApp();
    const [todayRequests, setTodayRequests] = useState<number | null>(null);
    const [totalPatients, setTotalPatients] = useState<number | null>(null);
    const [currentDateFormatted, setCurrentDateFormatted] = useState('');

    useEffect(() => {
        setCurrentDateFormatted(dayjs().format('dddd, MMMM D, YYYY'));

        const todayStr = dayjs().format('YYYY-MM-DD');

        // Fetch Today's Daily Requests Count
        customFetch<{ total?: number }>({
            path: '/billings/daily-requests',
            params: {
                startDate: todayStr,
                endDate: todayStr,
                page: '1',
                count: '1',
            },
        })
            .then(res => {
                if (typeof res?.total === 'number') {
                    setTodayRequests(res.total);
                }
            })
            .catch(() => {
                // Graceful fallback: maintain null or default state
            });

        // Fetch Total Patients Count
        customFetch<{ total?: number; count?: number }>({
            path: '/clients',
            params: {
                page: '1',
                limit: '1',
            },
        })
            .then(res => {
                const count = res?.total ?? res?.count;
                if (typeof count === 'number') {
                    setTotalPatients(count);
                }
            })
            .catch(() => {
                // Graceful fallback
            });
    }, []);

    const greeting = useMemo(() => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        if (hour < 17) return 'Good afternoon';
        return 'Good evening';
    }, []);

    const labName = (company || '').trim() || 'Prime Laboratory Basic';
    const userName = user?.username || 'Team Member';

    const workflowSections: WorkflowSection[] = useMemo(() => [
        {
            title: 'Clinical Operations & Workbench',
            badge: 'Daily Core',
            icon: FlaskConical,
            items: [
                {
                    title: 'Daily Requests & Results',
                    description: 'Track daily sample requests, enter clinical test results, and validate lab reports.',
                    href: '/operations',
                    icon: ClipboardList,
                    badge: 'Workbench',
                    accentClass: styles.accentGreen,
                    badgeClass: styles.badgeGreen,
                },
                {
                    title: 'Patient Intake & Registration',
                    description: 'Register new walk-in clients, record contact details, and link practitioner referrals.',
                    href: '/client-registration',
                    icon: UserPlus,
                    badge: 'Intake',
                    accentClass: styles.accentBlue,
                    badgeClass: styles.badgeBlue,
                },
                {
                    title: 'Patient Directory',
                    description: 'Search medical records, view test order history, and initiate direct billing.',
                    href: '/patients',
                    icon: Users,
                    badge: 'Records',
                    accentClass: styles.accentTeal,
                    badgeClass: styles.badgeTeal,
                },
            ],
        },
        {
            title: 'Financials, Billing & Audits',
            badge: 'Cashier',
            icon: Receipt,
            items: [
                {
                    title: 'Billing & Transactions',
                    description: 'Manage invoices, process partial or full payments, print receipts, and track refunds.',
                    href: '/patients/transactions',
                    icon: Receipt,
                    badge: 'Billing',
                    accentClass: styles.accentAmber,
                    badgeClass: styles.badgeAmber,
                },
                {
                    title: 'Practitioner Commissions',
                    description: 'Review and audit referral commission accruals and payout summaries for practitioners.',
                    href: '/billings/commissions',
                    icon: DollarSign,
                    badge: 'Commissions',
                    accentClass: styles.accentPurple,
                    badgeClass: styles.badgePurple,
                },
                {
                    title: 'Financial & Ledger Reports',
                    description: 'Generate billing summaries, daily cash collections, discount logs, and audit records.',
                    href: '/reports',
                    icon: FileText,
                    badge: 'Reports',
                    accentClass: styles.accentOrange,
                    badgeClass: styles.badgeOrange,
                },
            ],
        },
        {
            title: 'Healthcare Directory & System Setup',
            badge: 'Administration',
            icon: Settings,
            items: [
                {
                    title: 'Practitioners',
                    description: 'Maintain the registry of referring doctors, clinical specialists, and internal medical staff.',
                    href: '/practitioners',
                    icon: Stethoscope,
                    badge: 'Directory',
                    accentClass: styles.accentGreen,
                    badgeClass: styles.badgeGreen,
                },
                {
                    title: 'Partner Organizations',
                    description: 'Manage hospitals, clinics, HMOs, and corporate accounts affiliated with the laboratory.',
                    href: '/organizations',
                    icon: Building2,
                    badge: 'Partners',
                    accentClass: styles.accentBlue,
                    badgeClass: styles.badgeBlue,
                },
                {
                    title: 'Revenue Analytics',
                    description: 'Inspect visual performance charts, income velocity, and test requisition patterns.',
                    href: '/analytics',
                    icon: TrendingUp,
                    badge: 'Insights',
                    accentClass: styles.accentIndigo,
                    badgeClass: styles.badgeIndigo,
                },
                {
                    title: 'Settings & Test Panels',
                    description: 'Configure test parameters, bulk price lists, facility branding, backups, and appearance.',
                    href: '/settings',
                    icon: Settings,
                    badge: 'Configuration',
                    accentClass: styles.accentGray,
                    badgeClass: styles.badgeGray,
                },
            ],
        },
    ], []);

    return (
        <div className={styles.dashboardContainer}>
            {/* Hero Welcome Banner */}
            <div className={styles.heroBanner}>
                <div className={styles.heroContent}>
                    <h1 className={styles.heroGreeting}>
                        <Sparkles size={22} className={styles.heroGreetingIcon} />
                        {greeting}, {userName}
                    </h1>
                    <p className={styles.heroSubtitle}>
                        <span>{labName}</span>
                        <span className={styles.heroMetaDot} />
                        <span className="d-inline-flex align-items-center gap-1">
                            <Calendar size={14} />
                            {currentDateFormatted || 'Today'}
                        </span>
                        <span className={styles.heroMetaDot} />
                        <span className={styles.systemStatusBadge}>
                            <span className={styles.statusIndicatorDot} />
                            Local Database Active
                        </span>
                    </p>
                </div>

                <div className={styles.heroActions}>
                    <Link href="/client-registration" className={styles.primaryCta}>
                        <UserPlus size={16} />
                        New Patient
                    </Link>
                    <Link href="/operations" className={styles.secondaryCta}>
                        <ClipboardList size={16} />
                        Daily Requests
                    </Link>
                    <Link href="/patients/transactions" className={styles.secondaryCta}>
                        <Receipt size={16} />
                        Transactions
                    </Link>
                </div>
            </div>

            {/* KPI Summary Cards */}
            <div className={styles.kpiGrid}>
                <Link href="/operations" className={styles.kpiCard}>
                    <div className={styles.kpiDetails}>
                        <span className={styles.kpiLabel}>Today&apos;s Lab Requests</span>
                        <span className={styles.kpiValue}>
                            {todayRequests !== null ? todayRequests : '—'}
                        </span>
                        <span className={styles.kpiSubtitle}>Requisitions scheduled for today</span>
                    </div>
                    <div className={`${styles.kpiIconWrapper} ${styles.accentGreen}`}>
                        <ClipboardList size={22} />
                    </div>
                </Link>

                <Link href="/patients" className={styles.kpiCard}>
                    <div className={styles.kpiDetails}>
                        <span className={styles.kpiLabel}>Registered Patients</span>
                        <span className={styles.kpiValue}>
                            {totalPatients !== null ? totalPatients : '—'}
                        </span>
                        <span className={styles.kpiSubtitle}>Total client records stored</span>
                    </div>
                    <div className={`${styles.kpiIconWrapper} ${styles.accentBlue}`}>
                        <Users size={22} />
                    </div>
                </Link>

                <Link href="/reports" className={styles.kpiCard}>
                    <div className={styles.kpiDetails}>
                        <span className={styles.kpiLabel}>Financial Ledger</span>
                        <span className={styles.kpiValue}>Daily Ledger</span>
                        <span className={styles.kpiSubtitle}>Payments, receipts & balances</span>
                    </div>
                    <div className={`${styles.kpiIconWrapper} ${styles.accentAmber}`}>
                        <Receipt size={22} />
                    </div>
                </Link>

                <div className={styles.kpiCard} style={{ cursor: 'default' }}>
                    <div className={styles.kpiDetails}>
                        <span className={styles.kpiLabel}>System Integrity</span>
                        <span className={styles.kpiValue} style={{ fontSize: '1.25rem', color: '#16a34a' }}>
                            Ready & Secured
                        </span>
                        <span className={styles.kpiSubtitle}>Isolated SQLite with WAL</span>
                    </div>
                    <div className={`${styles.kpiIconWrapper} ${styles.accentGreen}`}>
                        <CheckCircle2 size={22} />
                    </div>
                </div>
            </div>

            {/* Workflow Sections */}
            {workflowSections.map((section) => {
                const SectionIcon = section.icon;
                return (
                    <section key={section.title} className={styles.section}>
                        <div className={styles.sectionHeader}>
                            <SectionIcon size={20} className={styles.sectionIcon} />
                            <h2 className={styles.sectionTitle}>{section.title}</h2>
                            <span className={styles.sectionBadge}>{section.badge}</span>
                        </div>

                        <div className={styles.workflowGrid}>
                            {section.items.map((item) => {
                                const ItemIcon = item.icon;
                                return (
                                    <Link key={item.href} href={item.href} className={styles.workflowCard}>
                                        <div className={styles.cardTop}>
                                            <div className={`${styles.iconBox} ${item.accentClass}`}>
                                                <ItemIcon size={22} />
                                            </div>
                                            <span className={`${styles.cardBadge} ${item.badgeClass}`}>
                                                {item.badge}
                                            </span>
                                        </div>

                                        <div className={styles.cardBody}>
                                            <h3 className={styles.cardTitle}>{item.title}</h3>
                                            <p className={styles.cardDescription}>{item.description}</p>
                                        </div>

                                        <div className={styles.cardFooter}>
                                            <span>Open module</span>
                                            <span className={styles.cardFooterAction}>
                                                <ArrowRight size={15} />
                                            </span>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}

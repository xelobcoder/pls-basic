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
import { SmoothAreaTrendChart, CleanDonutChart, CHART_PALETTE, formatGhs } from '@/components/analytics/EnterpriseCharts';
import type { LaboratoryOverviewAnalytics } from '@/components/analytics/types';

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
    const [overview, setOverview] = useState<LaboratoryOverviewAnalytics | null>(null);
    const [currentDateFormatted, setCurrentDateFormatted] = useState('');

    useEffect(() => {
        setCurrentDateFormatted(dayjs().format('dddd, MMMM D, YYYY'));

        const todayStr = dayjs().format('YYYY-MM-DD');
        const thirtyDaysAgoStr = dayjs().subtract(29, 'days').format('YYYY-MM-DD');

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

        // Fetch 30-Day Laboratory & Financial Telemetry
        customFetch<LaboratoryOverviewAnalytics>({
            path: '/analytics/overview',
            params: {
                startDate: thirtyDaysAgoStr,
                endDate: todayStr,
            },
        })
            .then(res => {
                if (res) setOverview(res);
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

                <Link href="/analytics" className={styles.kpiCard}>
                    <div className={styles.kpiDetails}>
                        <span className={styles.kpiLabel}>30-Day Collected Revenue</span>
                        <span className={styles.kpiValue} style={{ color: 'var(--pps-primary, #004f71)' }}>
                            {overview ? formatGhs(overview.totalCollected) : '—'}
                        </span>
                        <span className={styles.kpiSubtitle}>
                            {overview ? `${overview.collectionRate.toFixed(0)}% collected · ${overview.transactionCount} bills` : 'Revenue & collections'}
                        </span>
                    </div>
                    <div className={`${styles.kpiIconWrapper} ${styles.accentAmber}`}>
                        <TrendingUp size={22} />
                    </div>
                </Link>

                <Link href="/operations" className={styles.kpiCard}>
                    <div className={styles.kpiDetails}>
                        <span className={styles.kpiLabel}>Result Validation (30d)</span>
                        <span className={styles.kpiValue} style={{ color: '#15803d' }}>
                            {overview ? `${overview.labOperations.validationRate.toFixed(0)}%` : 'Ready'}
                        </span>
                        <span className={styles.kpiSubtitle}>
                            {overview
                                ? `${overview.labOperations.validatedTests} validated · ${overview.labOperations.pendingTests} pending`
                                : 'Isolated SQLite with WAL'}
                        </span>
                    </div>
                    <div className={`${styles.kpiIconWrapper} ${styles.accentGreen}`}>
                        <CheckCircle2 size={22} />
                    </div>
                </Link>
            </div>

            {overview && (overview.dailyTrends.length > 0 || overview.categoryBreakdown.length > 0) ? (
                <div className="row g-3">
                    <div className="col-12 col-lg-8">
                        <div className="pls-card h-100">
                            <div className="pls-toolbar">
                                <div>
                                    <h2 className="h6 fw-bold mb-0">30-Day Revenue &amp; Collections Trend</h2>
                                    <div className="text-muted small">Daily billed vs collected performance</div>
                                </div>
                                <Link href="/analytics" className="btn btn-sm btn-outline-primary">
                                    Full Analytics <ArrowRight size={14} className="ms-1" />
                                </Link>
                            </div>
                            <div className="p-3">
                                <SmoothAreaTrendChart
                                    data={overview.dailyTrends.map(row => ({
                                        ...row,
                                        label: dayjs(row.date).isValid() ? dayjs(row.date).format('DD MMM') : row.date,
                                    }))}
                                    xKey="label"
                                    series={[
                                        { key: 'revenue', name: 'Billed', color: '#004f71' },
                                        { key: 'collected', name: 'Collected', color: '#eab308' },
                                    ]}
                                    height={220}
                                    valueFormatter={v => formatGhs(v)}
                                />
                            </div>
                        </div>
                    </div>
                    <div className="col-12 col-lg-4">
                        <div className="pls-card h-100">
                            <div className="pls-toolbar">
                                <div>
                                    <h2 className="h6 fw-bold mb-0">Department Revenue Share</h2>
                                    <div className="text-muted small">Top laboratory categories (30d)</div>
                                </div>
                            </div>
                            <div className="p-3">
                                {overview.categoryBreakdown.length === 0 ? (
                                    <div className="text-center text-muted py-5">No test orders recorded yet.</div>
                                ) : (
                                    <CleanDonutChart
                                        data={overview.categoryBreakdown.slice(0, 5).map((c, idx) => ({
                                            name: c.categoryName,
                                            value: c.totalAmount,
                                            color: CHART_PALETTE[idx % CHART_PALETTE.length],
                                        }))}
                                        height={220}
                                        valueFormatter={v => formatGhs(v)}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}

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

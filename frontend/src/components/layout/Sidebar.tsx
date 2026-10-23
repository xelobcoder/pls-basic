'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useSidebar } from '@/context/SidebarContext';
import {
	Home, Users, UserPlus, Receipt, Settings,
	BarChart, Stethoscope, Building2, TrendingUp, DollarSign,
	ClipboardList, ChevronLeft, ChevronRight,
} from 'lucide-react';
import styles from './Sidebar.module.css';
import type { LayoutPreference } from '@/hooks/useLayoutPreference';
import { useApp } from '@/context/AppContext';

const sidebarLinks = [
	{ name: 'Dashboard', href: '/', icon: Home },
	{ name: 'Registration', href: '/client-registration', icon: UserPlus },
	{ name: 'Patients', href: '/patients', icon: Users },
	{ name: 'Practitioners', href: '/practitioners', icon: Stethoscope },
	{ name: 'Organizations', href: '/organizations', icon: Building2 },
	{ name: 'Transactions', href: '/patients/transactions', icon: Receipt },
	{ name: 'Commissions', href: '/billings/commissions', icon: DollarSign },
	{ name: 'Daily Requests', href: '/operations', icon: ClipboardList },
	{ name: 'Analytics', href: '/analytics', icon: TrendingUp },
	{ name: 'Reports', href: '/reports', icon: BarChart },
	{ name: 'Settings', href: '/settings', icon: Settings },
];

export function Sidebar({ layout = 'classical', onNavigate }: { layout?: LayoutPreference; onNavigate?: () => void }) {
	const pathname = usePathname();
	const { isOpen, toggleSidebar } = useSidebar();
	const { company } = useApp();

	return (
		<aside
			className={`${styles.quickLinksSidebar} ${styles[layout]} ${isOpen ? '' : styles.quickLinksCollapsed} d-print-none`}
		>
			<div className={styles.sidebarHeader}>
				{layout !== 'classical' && <Image className={styles.brandMark} src="/pls-logo.png" alt="PLS" width={32} height={32} />}
				<h3 className={styles.sidebarTitle}>{layout === 'classical' ? 'Quick Links' : layout === 'portal' ? 'Prime Laboratory Basic' : company || 'Laboratory'}</h3>
				<button
					className={styles.sidebarActionButton}
					onClick={toggleSidebar}
					title={isOpen ? 'Collapse Quick Links' : 'Expand Quick Links'}
					aria-label={isOpen ? 'Collapse navigation' : 'Expand navigation'}
				>
					{isOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
				</button>
			</div>

			<nav className={styles.sidebarNav} aria-label="Quick Links Navigation">
				{sidebarLinks.map((item) => {
					const Icon = item.icon;
					const isActive = item.href === '/'
						? pathname === '/'
						: !!pathname?.startsWith(item.href);

					return (
						<Link
							key={item.href}
							href={item.href}
							className={`${styles.navItem} ${isActive ? styles.navItemActive : ''}`}
							title={!isOpen ? item.name : undefined}
							aria-label={item.name}
							aria-current={isActive ? 'page' : undefined}
							onClick={onNavigate}
						>
							<span className={styles.navIcon}>
								<Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
							</span>
							<span className={styles.navLabel}>{item.name}</span>
						</Link>
					);
				})}
			</nav>
		</aside>
	);
}

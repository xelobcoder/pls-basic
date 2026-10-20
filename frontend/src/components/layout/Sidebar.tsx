'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSidebar } from '@/context/SidebarContext';
import {
	Home, Users, FileText, Settings,
	BarChart, Phone, Folder, TrendingUp, DollarSign,
	ChevronLeft, ChevronRight,
} from 'lucide-react';
import styles from './Sidebar.module.css';

const sidebarLinks = [
	{ name: 'Dashboard', href: '/', icon: Home },
	{ name: 'Registration', href: '/client-registration', icon: Users },
	{ name: 'Patients', href: '/patients', icon: Users },
	{ name: 'Practitioners', href: '/practitioners', icon: Phone },
	{ name: 'Organizations', href: '/organizations', icon: Folder },
	{ name: 'Transactions', href: '/patients/transactions', icon: FileText },
	{ name: 'Commissions', href: '/billings/commissions', icon: DollarSign },
	{ name: 'Daily Requests', href: '/operations', icon: FileText },
	{ name: 'Analytics', href: '/analytics', icon: TrendingUp },
	{ name: 'Reports', href: '/reports', icon: BarChart },
	{ name: 'Settings', href: '/settings', icon: Settings },
];

export function Sidebar() {
	const pathname = usePathname();
	const { isOpen, toggleSidebar } = useSidebar();

	return (
		<aside
			className={`${styles.quickLinksSidebar} ${isOpen ? '' : styles.quickLinksCollapsed} d-print-none`}
		>
			<div className={styles.sidebarHeader}>
				{isOpen && <h3 className={styles.sidebarTitle}>Quick Links</h3>}
				<button
					className={styles.sidebarActionButton}
					onClick={toggleSidebar}
					title={isOpen ? 'Collapse Quick Links' : 'Expand Quick Links'}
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
						>
							<span className={styles.navIcon}>
								<Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
							</span>
							{isOpen && (
								<span className={styles.navLabel}>{item.name}</span>
							)}
						</Link>
					);
				})}
			</nav>
		</aside>
	);
}

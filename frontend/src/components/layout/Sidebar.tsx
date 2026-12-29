'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSidebar } from '@/context/SidebarContext'
import {
  BarChart3,
  Building2,
  ClipboardList,
  Cloud,
  Database,
  DollarSign,
  FileCheck2,
  FileText,
  FlaskConical,
  Home,
  Palette,
  Pill,
  Printer,
  Receipt,
  Scan,
  Settings,
  Stethoscope,
  Tags,
  TrendingUp,
  UserCog,
  UserPlus,
  Users,
  X,
  Activity,
  type LucideIcon,
} from 'lucide-react'
import styles from './Sidebar.module.css'
import type { LayoutPreference } from '@/hooks/useLayoutPreference'
import { useApp } from '@/context/AppContext'

interface NavLinkItem {
  name: string
  href: string
  icon: LucideIcon
  exact?: boolean
  adminOnly?: boolean
  managerOrAdminOnly?: boolean
  superAdminOrDeveloperOnly?: boolean
}

interface NavGroup {
  id: string
  name: string
  items: NavLinkItem[]
}

const navGroups: NavGroup[] = [
  {
    id: 'core',
    name: 'Core',
    items: [
      { name: 'Dashboard', href: '/', icon: Home, exact: true },
      { name: 'Analytics', href: '/analytics', icon: TrendingUp },
      { name: 'Patients', href: '/patients', icon: Users },
      { name: 'Practitioners', href: '/practitioners', icon: Stethoscope },
    ],
  },
  {
    id: 'laboratory',
    name: 'Laboratory',
    items: [
      { name: 'Daily Requests', href: '/operations', icon: ClipboardList },
      { name: 'Registration', href: '/client-registration', icon: UserPlus },
      { name: 'Organizations', href: '/organizations', icon: Building2 },
      { name: 'Reports', href: '/reports', icon: BarChart3 },
    ],
  },
  {
    id: 'imaging',
    name: 'Imaging',
    items: [
      { name: 'Imaging Queue', href: '/imaging', icon: Scan },
      { name: 'Ultrasound Templates', href: '/imaging/templates', icon: FileText },
    ],
  },
  {
    id: 'billing',
    name: 'Billing',
    items: [
      { name: 'Transactions', href: '/patients/transactions', icon: Receipt },
      { name: 'Commissions', href: '/billings/commissions', icon: DollarSign },
    ],
  },
  {
    id: 'platform',
    name: 'Platform',
    items: [
      { name: 'Appearance & Backup', href: '/settings', icon: Palette, exact: true },
      { name: 'Test Panels', href: '/settings/test-panels', icon: FlaskConical },
      { name: 'Master Catalogue', href: '/settings/master-catalogue', icon: Database, superAdminOrDeveloperOnly: true },
      { name: 'Bulk Pricing', href: '/settings/bulk-pricing', icon: DollarSign },
      { name: 'Test Categories', href: '/settings/test-categories', icon: Tags },
      { name: 'Drugs & Antibiotics', href: '/settings/drugs', icon: Pill },
      { name: 'Users & Roles', href: '/settings/users', icon: UserCog, managerOrAdminOnly: true },
      { name: 'Activity Logs', href: '/settings/activity-logs', icon: Activity, managerOrAdminOnly: true },
      { name: 'Facility Profile', href: '/settings/facility-profile', icon: Building2 },
      { name: 'Report Settings', href: '/settings/report-settings', icon: FileCheck2, adminOnly: true },
      { name: 'Printing Preferences', href: '/settings/printing', icon: Printer },
      { name: 'Cloud Sync', href: '/settings/sync', icon: Cloud, managerOrAdminOnly: true },
      { name: 'Settings', href: '/settings', icon: Settings, exact: true },
    ].filter((item, index, arr) => arr.findIndex(other => other.href === item.href) === index),
  },
]

function isItemActive(pathname: string | null, item: NavLinkItem): boolean {
  if (!pathname) return false
  if (item.exact) return pathname === item.href
  if (item.href === '/patients') {
    return (
      pathname === '/patients' ||
      (pathname.startsWith('/patients/') && !pathname.startsWith('/patients/transactions'))
    )
  }
  if (item.href === '/operations') {
    return pathname === '/operations' || pathname.startsWith('/operations/')
  }
  if (item.href === '/imaging') {
    return pathname === '/imaging' || pathname.startsWith('/imaging/result/')
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`)
}

export function Sidebar({
  layout = 'portal',
  onNavigate,
}: {
  layout?: LayoutPreference
  onNavigate?: () => void
}) {
  const pathname = usePathname()
  const { isOpen } = useSidebar()
  const { company, user } = useApp()
  const isAdmin = ['admin', 'superadmin', 'developer'].includes(user?.role || '')
  const isManagerOrAdmin = ['admin', 'manager', 'superadmin', 'developer'].includes(user?.role || '')
  const isSuperAdminOrDeveloper = user?.role === 'superadmin' || user?.role === 'developer'

  const visibleGroups = useMemo(
    () =>
      navGroups
        .map(group => ({
          ...group,
          items: group.items.filter(item => {
            if (item.superAdminOrDeveloperOnly && !isSuperAdminOrDeveloper) return false
            if (item.adminOnly && !isAdmin) return false
            if (item.managerOrAdminOnly && !isManagerOrAdmin) return false
            return true
          }),
        }))
        .filter(group => group.items.length > 0),
    [isAdmin, isManagerOrAdmin, isSuperAdminOrDeveloper]
  )

  const brandName = (company || '').trim() || 'Prime Lab'

  return (
    <aside
      className={`${styles.quickLinksSidebar} ${styles[layout]} ${isOpen ? '' : styles.quickLinksCollapsed} d-print-none`}
      aria-label="Primary navigation"
    >
      <div className={styles.sidebarHeader}>
        <Link href="/" className={styles.brandLeft} onClick={onNavigate}>
          <span className={styles.brandMark} aria-hidden="true">
            <FlaskConical size={19} strokeWidth={2.2} />
          </span>
          <div className={styles.sidebarBrandCopy}>
            <strong className={styles.sidebarTitle} title={brandName}>
              {brandName}
            </strong>
            <small className={styles.sidebarSubtitle}>Central LIMS</small>
          </div>
        </Link>
        {onNavigate ? (
          <button
            type="button"
            className={styles.sidebarClose}
            onClick={onNavigate}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        ) : null}
      </div>

      <nav className={styles.sidebarNav}>
        {visibleGroups.map(group => (
          <section key={group.id} className={styles.navGroup} aria-label={group.name}>
            <h2 className={styles.navGroupHeading}>{group.name}</h2>
            {group.items.map(item => {
              const Icon = item.icon
              const active = isItemActive(pathname, item)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
                  title={!isOpen ? item.name : undefined}
                  aria-label={item.name}
                  aria-current={active ? 'page' : undefined}
                  onClick={onNavigate}
                >
                  <span className={styles.navIcon} aria-hidden="true">
                    <Icon size={15} strokeWidth={active ? 2.3 : 1.9} />
                  </span>
                  <span className={styles.navLabel}>{item.name}</span>
                </Link>
              )
            })}
          </section>
        ))}
      </nav>

      <div className={styles.sidebarFooter}>
        <div className={styles.sidebarFooterContent}>
          <div className={styles.sidebarFooterUser}>{user?.username || 'Prime Lab User'}</div>
          <div className={styles.sidebarFooterRole}>{user?.role || 'Laboratory Operations'}</div>
        </div>
      </div>
    </aside>
  )
}

'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useSidebar } from '@/context/SidebarContext'
import {
  BarChart3,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  DollarSign,
  FileCheck2,
  FlaskConical,
  Home,
  Palette,
  Pill,
  Printer,
  Receipt,
  Settings,
  Stethoscope,
  Tags,
  TrendingUp,
  UserCog,
  UserPlus,
  Users,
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
}

interface NavGroup {
  id: string
  name: string
  icon: LucideIcon
  items: NavLinkItem[]
}

const topLinks: NavLinkItem[] = [
  { name: 'Dashboard', href: '/', icon: Home, exact: true },
]

const navGroups: NavGroup[] = [
  {
    id: 'laboratory',
    name: 'Laboratory',
    icon: FlaskConical,
    items: [
      { name: 'Daily Requests', href: '/operations', icon: ClipboardList },
      { name: 'Reports', href: '/reports', icon: BarChart3 },
    ],
  },
  {
    id: 'patients',
    name: 'Patients & Directory',
    icon: Users,
    items: [
      { name: 'Registration', href: '/client-registration', icon: UserPlus },
      { name: 'Patients', href: '/patients', icon: Users },
      { name: 'Practitioners', href: '/practitioners', icon: Stethoscope },
      { name: 'Organizations', href: '/organizations', icon: Building2 },
    ],
  },
  {
    id: 'billing',
    name: 'Billing & Analytics',
    icon: Receipt,
    items: [
      { name: 'Transactions', href: '/patients/transactions', icon: Receipt },
      { name: 'Commissions', href: '/billings/commissions', icon: DollarSign },
      { name: 'Analytics', href: '/analytics', icon: TrendingUp },
    ],
  },
  {
    id: 'settings',
    name: 'Settings',
    icon: Settings,
    items: [
      { name: 'Appearance & Backup', href: '/settings', icon: Palette, exact: true },
      { name: 'Test Panels', href: '/settings/test-panels', icon: FlaskConical },
      { name: 'Bulk Pricing', href: '/settings/bulk-pricing', icon: DollarSign },
      { name: 'Test Categories', href: '/settings/test-categories', icon: Tags },
      { name: 'Drugs & Antibiotics', href: '/settings/drugs', icon: Pill },
      { name: 'Users & Roles', href: '/settings/users', icon: UserCog },
      { name: 'Facility Profile', href: '/settings/facility-profile', icon: Building2 },
      { name: 'Report Settings', href: '/settings/report-settings', icon: FileCheck2, adminOnly: true },
      { name: 'Printing Preferences', href: '/settings/printing', icon: Printer },
    ],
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
  const { isOpen, setIsOpen } = useSidebar()
  const { company, user } = useApp()
  const isAdmin = user?.role === 'admin'

  const visibleGroups = useMemo(
    () =>
      navGroups.map(group => ({
        ...group,
        items: group.items.filter(item => !item.adminOnly || isAdmin),
      })),
    [isAdmin]
  )

  const activeGroupId = useMemo(() => {
    const match = visibleGroups.find(group => group.items.some(item => isItemActive(pathname, item)))
    return match?.id ?? null
  }, [visibleGroups, pathname])

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    laboratory: true,
    ...(activeGroupId ? { [activeGroupId]: true } : {}),
  }))

  useEffect(() => {
    if (activeGroupId) {
      setOpenGroups(prev => (prev[activeGroupId] ? prev : { ...prev, [activeGroupId]: true }))
    }
  }, [activeGroupId])

  const toggleGroup = (groupId: string) => {
    if (!isOpen) {
      setIsOpen(true)
      setOpenGroups(prev => ({ ...prev, [groupId]: true }))
      return
    }
    setOpenGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }))
  }

  return (
    <aside
      className={`${styles.quickLinksSidebar} ${styles[layout]} ${isOpen ? '' : styles.quickLinksCollapsed} d-print-none`}
    >
      <div className={styles.sidebarHeader}>
        <Image className={styles.brandMark} src="/pls-logo.png" alt="PLS" width={32} height={32} />
        <div className={styles.sidebarBrandCopy}>
          <h3 className={styles.sidebarTitle}>
            {layout === 'classical' ? 'Quick Links' : layout === 'portal' ? 'Prime Lab Basic' : company || 'Laboratory'}
          </h3>
          <span className={styles.sidebarSubtitle}>LIMS Workspace</span>
        </div>
      </div>

      <nav className={styles.sidebarNav} aria-label="Primary Navigation">
        {topLinks.map(item => {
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
              <span className={styles.navIcon}>
                <Icon size={18} strokeWidth={active ? 2.4 : 2} />
              </span>
              <span className={styles.navLabel}>{item.name}</span>
            </Link>
          )
        })}

        {visibleGroups.map(group => {
          const GroupIcon = group.icon
          const containsActive = group.items.some(item => isItemActive(pathname, item))
          const isExpanded = isOpen && Boolean(openGroups[group.id])
          const submenuId = `pls-nav-group-${group.id}`

          return (
            <div key={group.id} className={styles.navGroup}>
              <button
                type="button"
                className={`${styles.navGroupButton} ${containsActive ? styles.navGroupCurrent : ''}`}
                onClick={() => toggleGroup(group.id)}
                title={!isOpen ? group.name : undefined}
                aria-label={group.name}
                aria-expanded={isExpanded}
                aria-controls={submenuId}
              >
                <span className={styles.navIcon}>
                  <GroupIcon size={18} strokeWidth={containsActive ? 2.4 : 2} />
                </span>
                <span className={styles.navLabel}>{group.name}</span>
                <span className={styles.groupChevron} aria-hidden="true">
                  {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                </span>
              </button>

              {isExpanded ? (
                <div id={submenuId} className={styles.submenu} role="group" aria-label={group.name}>
                  {group.items.map(item => {
                    const ItemIcon = item.icon
                    const active = isItemActive(pathname, item)
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`${styles.navItem} ${styles.navChildItem} ${active ? styles.navItemActive : ''}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={onNavigate}
                      >
                        <span className={styles.navIcon}>
                          <ItemIcon size={15} strokeWidth={active ? 2.4 : 2} />
                        </span>
                        <span className={styles.navLabel}>{item.name}</span>
                      </Link>
                    )
                  })}
                </div>
              ) : null}
            </div>
          )
        })}
      </nav>
    </aside>
  )
}

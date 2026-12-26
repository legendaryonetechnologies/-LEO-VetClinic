import React, { useMemo, useState, useEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  PawPrint,
  CalendarClock,
  ClipboardList,
  Syringe,
  Package,
  ReceiptIndianRupee,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ShieldCheck,
  Building2,
  CheckCheck,
} from 'lucide-react';
import { useClinicStore } from '@/store/useClinicStore';
import { ROLES, ROLE_LIST, hasPermission } from '@/config/permissions';
import type { ModuleKey } from '@/types/domain';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { DemoBadge } from '@/components/ui/Badges';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { cn, formatDateTimeDisplay } from '@/lib/utils';

interface NavGroup {
  label: string;
  items: {
    key: ModuleKey;
    label: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Clinic Operations',
    items: [
      { key: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard },
      { key: 'appointments', label: 'Appointments & Queue', path: '/appointments', icon: CalendarClock },
      { key: 'patients', label: 'Owners & Patients', path: '/patients', icon: PawPrint },
    ],
  },
  {
    label: 'Records & Wellness',
    items: [
      { key: 'encounters', label: 'Encounter Records', path: '/encounters', icon: ClipboardList },
      { key: 'vaccinations', label: 'Vaccination Register', path: '/vaccinations', icon: Syringe },
    ],
  },
  {
    label: 'Inventory & Finance',
    items: [
      { key: 'supplies', label: 'Clinic Supplies', path: '/supplies', icon: Package },
      { key: 'billing', label: 'Billing & Follow-ups', path: '/billing', icon: ReceiptIndianRupee },
    ],
  },
  {
    label: 'Insights & System',
    items: [
      { key: 'reports', label: 'Reports & Analytics', path: '/reports', icon: BarChart3 },
      { key: 'settings', label: 'Settings', path: '/settings', icon: Settings },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    db,
    activeBranchFilter,
    setActiveRole,
    setActiveBranchFilter,
    markNotificationRead,
    markAllNotificationsRead,
    updateSettings,
  } = useClinicStore();

  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const activeRole = ROLES[db.activeRoleId];
  const unreadCount = db.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const root = document.documentElement;
    if (db.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [db.settings.theme]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { id: string; group: string; title: string; subtitle: string; path: string }[] = [];

    for (const p of db.patients) {
      if (
        p.petName.toLowerCase().includes(q) ||
        p.animalId.toLowerCase().includes(q) ||
        p.breedLabel.toLowerCase().includes(q)
      ) {
        const owner = db.owners.find((o) => o.id === p.ownerId);
        results.push({
          id: p.id,
          group: 'Animal Patient',
          title: `${p.petName} (${p.animalId})`,
          subtitle: `${p.species} • ${p.breedLabel} • ${owner?.ownerAlias ?? '—'}`,
          path: `/patients?patient=${p.id}`,
        });
      }
    }
    for (const o of db.owners) {
      if (o.ownerAlias.toLowerCase().includes(q) || o.refCode.toLowerCase().includes(q)) {
        results.push({
          id: o.id,
          group: 'Owner',
          title: `${o.ownerAlias} (${o.refCode})`,
          subtitle: `${o.locality} • ${o.contactLabel}`,
          path: `/patients?owner=${o.id}`,
        });
      }
    }
    for (const a of db.appointments) {
      const pet = db.patients.find((p) => p.id === a.animalId);
      if (
        a.refCode.toLowerCase().includes(q) ||
        a.visitCategory.toLowerCase().includes(q) ||
        pet?.petName.toLowerCase().includes(q)
      ) {
        results.push({
          id: a.id,
          group: 'Appointment',
          title: `${a.refCode} — ${pet?.petName ?? 'Unknown'}`,
          subtitle: `${a.visitCategory} • ${a.status}`,
          path: `/appointments?appt=${a.id}`,
        });
      }
    }
    for (const e of db.encounters) {
      if (e.refCode.toLowerCase().includes(q) || e.recordedProcedureLabel.toLowerCase().includes(q)) {
        results.push({
          id: e.id,
          group: 'Encounter',
          title: `${e.refCode} — ${e.recordedProcedureLabel}`,
          subtitle: `Status: ${e.status}`,
          path: `/encounters?enc=${e.id}`,
        });
      }
    }
    for (const v of db.vaccinations) {
      if (v.refCode.toLowerCase().includes(q) || v.vaccineLabel.toLowerCase().includes(q)) {
        results.push({
          id: v.id,
          group: 'Vaccination',
          title: `${v.refCode} — ${v.vaccineLabel}`,
          subtitle: `Next: ${v.manualNextDate ?? 'None'}`,
          path: `/vaccinations?vac=${v.id}`,
        });
      }
    }
    for (const s of db.supplies) {
      if (s.itemCode.toLowerCase().includes(q) || s.itemName.toLowerCase().includes(q) || s.batch.toLowerCase().includes(q)) {
        results.push({
          id: s.id,
          group: 'Supply',
          title: `${s.itemCode} — ${s.itemName}`,
          subtitle: `Qty: ${s.quantity} ${s.unit} • Batch ${s.batch}`,
          path: `/supplies?sup=${s.id}`,
        });
      }
    }
    for (const inv of db.invoices) {
      if (inv.invoiceNo.toLowerCase().includes(q) || inv.status.toLowerCase().includes(q)) {
        results.push({
          id: inv.id,
          group: 'Invoice',
          title: `${inv.invoiceNo} (${inv.status})`,
          subtitle: `Issued ${inv.issuedDate}`,
          path: `/billing?inv=${inv.id}`,
        });
      }
    }
    return results.slice(0, 10);
  }, [db, searchQuery]);

  const toggleTheme = () => {
    updateSettings({ theme: db.settings.theme === 'dark' ? 'light' : 'dark' });
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-16 items-center border-b border-sage-200/80 px-4 dark:border-slate-800', collapsed ? 'justify-center px-2' : 'justify-between')}>
        <NavLink to="/" className="min-w-0">
          <BrandLogo compact={collapsed} />
        </NavLink>
        {!collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden rounded-lg p-1 text-slate-400 hover:bg-sage-100 hover:text-clinicblue-900 lg:inline-flex dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="hidden justify-center pt-2 lg:flex">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-sage-100 hover:text-clinicblue-900 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) =>
            hasPermission(db.activeRoleId, item.key, 'read'),
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              {!collapsed && (
                <div className="mb-1.5 px-2.5 text-[10.5px] font-bold uppercase tracking-wider text-sage-700/80 dark:text-slate-500">
                  {group.label}
                </div>
              )}
              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.key}
                      to={item.path}
                      end={item.path === '/'}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13.5px] font-medium transition-colors',
                          collapsed && 'justify-center px-2',
                          isActive
                            ? 'bg-clinicblue-900 text-white shadow-sm dark:bg-sage-600'
                            : 'text-clinicblue-900/80 hover:bg-sage-100/90 hover:text-clinicblue-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                        )
                      }
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className={cn('border-t border-sage-200/80 p-3 dark:border-slate-800', collapsed && 'px-2 text-center')}>
        {!collapsed ? (
          <div className="rounded-xl bg-sage-50 p-2.5 text-[11px] dark:bg-slate-800/70">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-clinicblue-900 dark:text-white">Synthetic Demo</span>
              <DemoBadge />
            </div>
            <p className="mt-1 leading-snug text-slate-600 dark:text-slate-400">
              Browser-local records only. No real diagnosis or external API.
            </p>
            <div className="mt-1.5 text-[10px] font-medium text-sage-700 dark:text-sage-300">
              Powered by Legendary One
            </div>
          </div>
        ) : (
          <DemoBadge label="DEMO" />
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-warm-50 dark:bg-slate-950">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'no-print sticky top-0 hidden h-screen shrink-0 border-r border-sage-200/80 bg-white transition-all duration-200 lg:block dark:border-slate-800 dark:bg-slate-900',
          collapsed ? 'w-[72px]' : 'w-[252px]',
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-clinicblue-950/45" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex h-full w-[264px] flex-col bg-white shadow-xl dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1 text-slate-500 hover:bg-sage-100 dark:hover:bg-slate-800"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-sage-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-clinicblue-900 hover:bg-sage-100 lg:hidden dark:text-slate-200 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Search */}
            <div ref={searchRef} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search pets, owners, appointments, invoices…"
                className="w-full rounded-xl border border-sage-200 bg-warm-50 py-2 pl-9 pr-3 text-sm text-clinicblue-950 placeholder:text-slate-400 focus:border-clinicblue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-clinicblue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              {searchOpen && searchQuery.trim() && (
                <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-sage-200 bg-white shadow-card dark:border-slate-700 dark:bg-slate-900">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-500">No matching records found.</div>
                  ) : (
                    <div className="max-h-80 divide-y divide-sage-100 overflow-y-auto dark:divide-slate-800">
                      {searchResults.map((res) => (
                        <button
                          key={`${res.group}-${res.id}`}
                          type="button"
                          onClick={() => {
                            navigate(res.path);
                            setSearchOpen(false);
                            setSearchQuery('');
                          }}
                          className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-sage-50 dark:hover:bg-slate-800"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-clinicblue-900 dark:text-white">
                              {res.title}
                            </div>
                            <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {res.subtitle}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-sage-100 px-2 py-0.5 text-[10px] font-semibold text-sage-800 dark:bg-slate-700 dark:text-slate-200">
                            {res.group}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Branch Filter */}
            <div className="hidden items-center gap-1.5 rounded-lg border border-sage-200 bg-warm-50 px-2.5 py-1.5 xl:flex dark:border-slate-700 dark:bg-slate-800">
              <Building2 className="h-3.5 w-3.5 text-sage-700 dark:text-sage-300" />
              <select
                value={activeBranchFilter}
                onChange={(e) => setActiveBranchFilter(e.target.value)}
                aria-label="Filter by branch"
                className="bg-transparent text-xs font-medium text-clinicblue-900 focus:outline-none dark:text-slate-200"
              >
                <option value="all">All Branches</option>
                {db.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.area} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-clinicblue-800 hover:bg-sage-100 dark:text-slate-200 dark:hover:bg-slate-800"
              aria-label="Toggle light/dark mode"
            >
              {db.settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-lg p-2 text-clinicblue-800 hover:bg-sage-100 dark:text-slate-200 dark:hover:bg-slate-800"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full z-40 mt-1.5 w-80 overflow-hidden rounded-xl border border-sage-200 bg-white shadow-card sm:w-96 dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-sage-200 px-4 py-2.5 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wide text-clinicblue-900 dark:text-white">
                      Alerts & Notices ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-sage-700 hover:underline dark:text-sage-300"
                    >
                      <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 divide-y divide-sage-100 overflow-y-auto dark:divide-slate-800">
                    {db.notifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">No alerts yet.</div>
                    ) : (
                      db.notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            navigate(`/${n.module === 'dashboard' ? '' : n.module}`);
                          }}
                          className={cn(
                            'block w-full px-4 py-3 text-left transition-colors hover:bg-sage-50 dark:hover:bg-slate-800',
                            !n.read && 'bg-sage-50/60 dark:bg-slate-800/40',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-clinicblue-900 dark:text-white">{n.title}</span>
                            {!n.read && <span className="h-2 w-2 rounded-full bg-rose-500" />}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{n.description}</p>
                          <div className="mt-1 text-[10px] text-slate-400">{formatDateTimeDisplay(n.timestamp)}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Role Switcher / Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 rounded-xl border border-sage-200 bg-warm-50 px-2.5 py-1.5 text-left transition-colors hover:bg-sage-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-clinicblue-900 text-xs font-bold text-white dark:bg-sage-600">
                  {activeRole.shortLabel.slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden min-w-0 sm:block">
                  <div className="truncate text-xs font-bold leading-tight text-clinicblue-900 dark:text-white">
                    {activeRole.shortLabel}
                  </div>
                  <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    Demo Role Switcher
                  </div>
                </div>
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-full z-40 mt-1.5 w-72 overflow-hidden rounded-xl border border-sage-200 bg-white shadow-card dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-sage-200 bg-sage-50/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-800/60">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-clinicblue-900 dark:text-white">
                      <ShieldCheck className="h-3.5 w-3.5 text-sage-700" />
                      Switch Simulated Role
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                      Frontend-only demo controls — not production authentication.
                    </p>
                  </div>
                  <div className="p-1.5">
                    {ROLE_LIST.map((role) => (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => {
                          setActiveRole(role.id);
                          setProfileOpen(false);
                        }}
                        className={cn(
                          'flex w-full items-start justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors',
                          db.activeRoleId === role.id
                            ? 'bg-clinicblue-900 text-white dark:bg-sage-600'
                            : 'hover:bg-sage-50 dark:hover:bg-slate-800',
                        )}
                      >
                        <div>
                          <div className="text-xs font-bold">{role.label}</div>
                          <div
                            className={cn(
                              'mt-0.5 text-[10.5px] leading-snug',
                              db.activeRoleId === role.id ? 'text-white/80' : 'text-slate-500 dark:text-slate-400',
                            )}
                          >
                            {role.description}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:px-7">
          {children}
        </main>

        <footer className="no-print border-t border-sage-200/70 bg-white/60 px-6 py-3 text-center text-[11px] text-slate-500 sm:flex sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          <span>
            LEO VetClinic — Administrative Demonstration (Fictional Data Only • No Medical Diagnosis or Prescriptions)
          </span>
          <span className="mt-1 block font-medium text-sage-700 sm:mt-0 dark:text-sage-300">
            Powered by Legendary One • Where Innovation Meets Excellence
          </span>
        </footer>
      </div>

      <ToastContainer />
    </div>
  );
}

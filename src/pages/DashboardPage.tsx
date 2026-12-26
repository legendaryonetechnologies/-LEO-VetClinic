import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  ClipboardList,
  Syringe,
  Package,
  ReceiptIndianRupee,
  BellRing,
  ArrowRight,
  Plus,
  AlertTriangle,
  PawPrint,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useClinicStore } from '@/store/useClinicStore';
import {
  computeInvoiceTotals,
  deriveStockStatus,
  deriveVaccinationStatus,
} from '@/lib/businessRules';
import { formatDateDisplay, formatInr, formatTimeDisplay, todayIsoDate } from '@/lib/utils';
import { DemoBadge, StatusBadge } from '@/components/ui/Badges';
import { SpeciesAvatar } from '@/components/ui/SpeciesAvatar';
import { PageHeader } from '@/components/ui/EmptyState';

const CHART_COLORS = ['#16324f', '#5d8666', '#3e6fa3', '#adc6b1', '#d97706', '#64748b'];

export function DashboardPage() {
  const { db, activeBranchFilter, updateAppointmentStatus, pushToast } = useClinicStore();
  const navigate = useNavigate();
  const today = todayIsoDate();

  const branchAppointments = useMemo(
    () =>
      db.appointments.filter(
        (a) => !a.archived && (activeBranchFilter === 'all' || a.branchId === activeBranchFilter),
      ),
    [db.appointments, activeBranchFilter],
  );

  const todayQueue = useMemo(
    () =>
      branchAppointments
        .filter((a) => a.scheduledAt.startsWith(today))
        .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    [branchAppointments, today],
  );

  const upcomingCount = branchAppointments.filter(
    (a) => a.status === 'Scheduled' || a.status === 'Checked-In' || a.status === 'In-Consult' || a.status === 'Rescheduled',
  ).length;

  const openFollowUps = useMemo(
    () => db.followUps.filter((f) => f.status === 'Open' || f.status === 'Reminded (Demo)'),
    [db.followUps],
  );

  const overdueFollowUps = openFollowUps.filter((f) => f.dueDate < today);

  const vacSummary = useMemo(() => {
    const active = db.vaccinations.filter((v) => !v.archived);
    let overdue = 0;
    let dueSoon = 0;
    const alerts: { id: string; refCode: string; label: string; petName: string; date: string; status: string }[] = [];
    for (const v of active) {
      const st = deriveVaccinationStatus(v, db.settings.vaccinationWarningDays, today);
      if (st === 'Overdue') overdue++;
      if (st === 'Due Soon') dueSoon++;
      if (st === 'Overdue' || st === 'Due Soon') {
        const pet = db.patients.find((p) => p.id === v.animalId);
        alerts.push({
          id: v.id,
          refCode: v.refCode,
          label: v.vaccineLabel,
          petName: pet?.petName ?? v.animalId,
          date: v.manualNextDate ?? '',
          status: st,
        });
      }
    }
    return { overdue, dueSoon, total: active.length, alerts: alerts.sort((a, b) => a.date.localeCompare(b.date)) };
  }, [db.vaccinations, db.patients, db.settings.vaccinationWarningDays, today]);

  const encounterSummary = useMemo(() => {
    const active = db.encounters.filter((e) => !e.archived);
    return {
      total: active.length,
      pendingReview: active.filter((e) => e.status === 'Pending Review' || e.status === 'Draft').length,
    };
  }, [db.encounters]);

  const stockSummary = useMemo(() => {
    const active = db.supplies.filter((s) => !s.archived);
    let low = 0;
    let quarantined = 0;
    let expired = 0;
    for (const s of active) {
      const st = deriveStockStatus(s, today);
      if (st === 'Low Stock') low++;
      if (st === 'Quarantined') quarantined++;
      if (st === 'Expired') expired++;
    }
    return { total: active.length, low, quarantined, expired, attention: low + quarantined + expired };
  }, [db.supplies, today]);

  const billingSummary = useMemo(() => {
    let postedTotal = 0;
    let collectedTotal = 0;
    let balanceTotal = 0;
    for (const inv of db.invoices) {
      if (inv.status === 'Voided' || inv.status === 'Reversed') continue;
      const t = computeInvoiceTotals(inv);
      postedTotal += t.netTotal;
      collectedTotal += t.paidTotal;
      if (inv.status !== 'Draft') balanceTotal += t.balanceDue;
    }
    return { postedTotal, collectedTotal, balanceTotal, count: db.invoices.length };
  }, [db.invoices]);

  const apptByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of branchAppointments) {
      counts.set(a.visitCategory, (counts.get(a.visitCategory) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({
      name: name.replace(' / Basic Care', '').replace('General ', ''),
      value,
    }));
  }, [branchAppointments]);

  const speciesChart = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of db.patients.filter((x) => !x.archived)) {
      counts.set(p.species, (counts.get(p.species) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [db.patients]);

  const quickAdvanceQueue = (id: string, next: 'Checked-In' | 'In-Consult' | 'Completed') => {
    const res = updateAppointmentStatus(id, next);
    if (res.ok) {
      pushToast({ type: 'success', title: `Appointment moved to ${next}` });
    } else {
      pushToast({ type: 'error', title: 'Could not update status', description: res.error });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clinic Operations Dashboard"
        subtitle={`Live snapshot calculated from local records • ${formatDateDisplay(today, db.settings.dateFormat)}`}
        badge={<DemoBadge label="Synthetic Demo" />}
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => navigate('/patients?new=patient')}>
              <PawPrint className="h-4 w-4" /> Register Patient
            </button>
            <button type="button" className="btn-primary" onClick={() => navigate('/appointments?new=1')}>
              <Plus className="h-4 w-4" /> Book Appointment
            </button>
          </>
        }
      />

      {/* KPI Strip — all clickable drill-downs */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          label="Appointments"
          value={upcomingCount}
          sub={`${todayQueue.length} scheduled today`}
          icon={CalendarClock}
          accent="blue"
          onClick={() => navigate('/appointments')}
        />
        <KpiCard
          label="Follow-up Tasks"
          value={openFollowUps.length}
          sub={overdueFollowUps.length > 0 ? `${overdueFollowUps.length} overdue` : 'All on track'}
          icon={BellRing}
          accent={overdueFollowUps.length > 0 ? 'rose' : 'sage'}
          onClick={() => navigate('/billing?tab=followups')}
        />
        <KpiCard
          label="Vaccination Dates"
          value={vacSummary.overdue + vacSummary.dueSoon}
          sub={`${vacSummary.overdue} overdue • ${vacSummary.dueSoon} due soon`}
          icon={Syringe}
          accent={vacSummary.overdue > 0 ? 'amber' : 'sage'}
          onClick={() => navigate('/vaccinations')}
        />
        <KpiCard
          label="Encounters"
          value={encounterSummary.total}
          sub={`${encounterSummary.pendingReview} draft / review`}
          icon={ClipboardList}
          accent="blue"
          onClick={() => navigate('/encounters')}
        />
        <KpiCard
          label="Stock Alerts"
          value={stockSummary.attention}
          sub={`${stockSummary.low} low • ${stockSummary.quarantined} quarantine`}
          icon={Package}
          accent={stockSummary.attention > 0 ? 'amber' : 'sage'}
          onClick={() => navigate('/supplies')}
        />
        <KpiCard
          label="Billing Collected"
          value={formatInr(billingSummary.collectedTotal)}
          sub={`Due: ${formatInr(billingSummary.balanceTotal)}`}
          icon={ReceiptIndianRupee}
          accent="sage"
          onClick={() => navigate('/billing')}
        />
      </div>

      {/* Primary Working Area: Today's Queue + Alerts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Today's Clinic Queue */}
        <section className="card-surface flex flex-col xl:col-span-2">
          <div className="flex items-center justify-between border-b border-sage-100 px-5 py-3.5 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-clinicblue-900 dark:text-white">
                Today&apos;s Clinic Queue &amp; Appointments
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Advance check-ins directly or open an appointment to log an encounter.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className="btn-ghost text-xs"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="divide-y divide-sage-100 dark:divide-slate-800">
            {todayQueue.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No appointments scheduled for today in this branch filter.
              </div>
            ) : (
              todayQueue.map((appt) => {
                const pet = db.patients.find((p) => p.id === appt.animalId);
                const owner = db.owners.find((o) => o.id === appt.ownerId);
                const staff = db.staff.find((s) => s.id === appt.assignedStaffId);
                return (
                  <div
                    key={appt.id}
                    className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-sage-50/50 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-slate-800/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <SpeciesAvatar species={pet?.species ?? 'Other'} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/appointments?appt=${appt.id}`)}
                            className="truncate text-sm font-bold text-clinicblue-900 hover:underline dark:text-white"
                          >
                            {pet?.petName ?? 'Unknown'}
                          </button>
                          <span className="text-xs text-slate-400">{appt.refCode}</span>
                          <StatusBadge status={appt.status} />
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 font-medium text-clinicblue-800 dark:text-sage-300">
                            <Clock className="h-3 w-3" /> {formatTimeDisplay(appt.scheduledAt)} ({appt.durationMinutes}m)
                          </span>
                          <span>{appt.visitCategory}</span>
                          <span>{owner?.ownerAlias}</span>
                          <span className="hidden md:inline">{staff?.name}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {appt.status === 'Scheduled' && (
                        <button
                          type="button"
                          onClick={() => quickAdvanceQueue(appt.id, 'Checked-In')}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          Check-In
                        </button>
                      )}
                      {appt.status === 'Checked-In' && (
                        <button
                          type="button"
                          onClick={() => quickAdvanceQueue(appt.id, 'In-Consult')}
                          className="btn-sage px-2.5 py-1.5 text-xs"
                        >
                          Start Consult
                        </button>
                      )}
                      {appt.status === 'In-Consult' && (
                        <>
                          <button
                            type="button"
                            onClick={() => navigate(`/encounters?newFromAppt=${appt.id}`)}
                            className="btn-secondary px-2.5 py-1.5 text-xs"
                          >
                            Log Encounter
                          </button>
                          <button
                            type="button"
                            onClick={() => quickAdvanceQueue(appt.id, 'Completed')}
                            className="btn-primary px-2.5 py-1.5 text-xs"
                          >
                            Complete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Vaccination & Exceptions Panel */}
        <section className="card-surface flex flex-col">
          <div className="flex items-center justify-between border-b border-sage-100 px-5 py-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-bold text-clinicblue-900 dark:text-white">
                Due Reminders &amp; Exceptions
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/vaccinations')}
              className="text-xs font-semibold text-sage-700 hover:underline dark:text-sage-300"
            >
              Register
            </button>
          </div>
          <div className="divide-y divide-sage-100 dark:divide-slate-800">
            {vacSummary.alerts.slice(0, 4).map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => navigate(`/vaccinations?vac=${a.id}`)}
                className="flex w-full items-center justify-between gap-2 px-5 py-3 text-left hover:bg-sage-50/50 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-clinicblue-900 dark:text-white">
                    {a.petName} — {a.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Manual next date: {formatDateDisplay(a.date, db.settings.dateFormat)}
                  </div>
                </div>
                <StatusBadge status={a.status} />
              </button>
            ))}
            {stockSummary.quarantined > 0 && (
              <button
                type="button"
                onClick={() => navigate('/supplies')}
                className="flex w-full items-center justify-between gap-2 bg-rose-50/40 px-5 py-3 text-left hover:bg-rose-50 dark:bg-rose-950/20"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-rose-800 dark:text-rose-200">
                    {stockSummary.quarantined} Quarantined / Expired Stock Batch
                  </div>
                  <div className="mt-0.5 text-[11px] text-rose-600/80 dark:text-rose-300/80">
                    Blocked from clinic issue until replaced.
                  </div>
                </div>
                <StatusBadge status="Quarantined" />
              </button>
            )}
            {vacSummary.alerts.length === 0 && stockSummary.quarantined === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">No urgent reminders or exceptions.</div>
            )}
          </div>
          <div className="mt-auto border-t border-sage-100 bg-sage-50/50 px-5 py-3 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-800/40">
            Reminder dates reflect manually entered fictional records only.
          </div>
        </section>
      </div>

      {/* Charts + Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="card-surface p-5">
          <h3 className="text-sm font-bold text-clinicblue-900 dark:text-white">Appointments by Visit Category</h3>
          <p className="mb-3 text-xs text-slate-500">Click bar to view Appointments module</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={apptByCategory} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8e4" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={45} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="value"
                  fill="#16324f"
                  radius={[6, 6, 0, 0]}
                  cursor="pointer"
                  onClick={() => navigate('/appointments')}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card-surface p-5">
          <h3 className="text-sm font-bold text-clinicblue-900 dark:text-white">Animal Patients by Species</h3>
          <p className="mb-3 text-xs text-slate-500">Active synthetic records ({db.patients.filter((p) => !p.archived).length} total)</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={speciesChart}
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                  onClick={() => navigate('/patients')}
                  cursor="pointer"
                >
                  {speciesChart.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
            {speciesChart.map((entry, idx) => (
              <span key={entry.name} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                />
                {entry.name} ({entry.value})
              </span>
            ))}
          </div>
        </section>

        <section className="card-surface flex flex-col">
          <div className="border-b border-sage-100 px-5 py-3.5 dark:border-slate-800">
            <h3 className="text-sm font-bold text-clinicblue-900 dark:text-white">Recent Activity</h3>
            <p className="text-xs text-slate-500">Persisted audit log across all modules</p>
          </div>
          <div className="divide-y divide-sage-100 overflow-y-auto dark:divide-slate-800">
            {db.activityLog.slice(0, 6).map((act) => (
              <div key={act.id} className="px-5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-clinicblue-900 dark:text-white">{act.action}</span>
                  <span className="text-[10px] text-slate-400">{act.entityRef}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{act.summary}</p>
                <div className="mt-0.5 text-[10px] text-slate-400">{act.actorName}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  accent,
  onClick,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: 'blue' | 'sage' | 'amber' | 'rose';
  onClick: () => void;
}) {
  const accentMap = {
    blue: 'bg-clinicblue-50 text-clinicblue-800 dark:bg-clinicblue-900/40 dark:text-clinicblue-200',
    sage: 'bg-sage-100 text-sage-800 dark:bg-sage-900/40 dark:text-sage-200',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200',
    rose: 'bg-rose-50 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className="card-surface group flex flex-col justify-between p-4 text-left transition-all hover:-translate-y-0.5 hover:border-sage-300 hover:shadow-card"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${accentMap[accent]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2.5 text-2xl font-extrabold tracking-tight text-clinicblue-900 dark:text-white">
        {value}
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span className="truncate">{sub}</span>
        <ArrowRight className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
    </button>
  );
}

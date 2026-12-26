import { useMemo, useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  CalendarClock,
  KanbanSquare,
  Table2,
  Clock,
  AlertCircle,
  ClipboardPlus,
  ReceiptIndianRupee,
} from 'lucide-react';
import { useClinicStore } from '@/store/useClinicStore';
import { hasPermission } from '@/config/permissions';
import type { Appointment, AppointmentStatus, VisitCategory } from '@/types/domain';
import { getAllowedAppointmentTransitions } from '@/lib/businessRules';
import { PageHeader, EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge, DemoBadge } from '@/components/ui/Badges';
import { SpeciesAvatar } from '@/components/ui/SpeciesAvatar';
import { Modal } from '@/components/ui/Modal';
import { formatDateTimeDisplay, formatTimeDisplay, nowIsoLocal } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';

const QUEUE_COLUMNS: AppointmentStatus[] = ['Scheduled', 'Checked-In', 'In-Consult', 'Completed'];

export function AppointmentsPage() {
  const {
    db,
    activeBranchFilter,
    saveAppointment,
    updateAppointmentStatus,
    toggleArchiveAppointment,
    pushToast,
  } = useClinicStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const canCreate = hasPermission(db.activeRoleId, 'appointments', 'create');
  const canUpdate = hasPermission(db.activeRoleId, 'appointments', 'update');
  const canExport = hasPermission(db.activeRoleId, 'appointments', 'export');

  const [viewMode, setViewMode] = useState<'list' | 'queue'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [prefillAnimalId, setPrefillAnimalId] = useState<string | undefined>(undefined);
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    const apptId = params.get('appt');
    const isNew = params.get('new');
    const animalId = params.get('animalId') ?? undefined;
    if (apptId) {
      setDetailId(apptId);
      setParams({}, { replace: true });
    } else if (isNew && canCreate) {
      setEditing(null);
      setPrefillAnimalId(animalId);
      setModalOpen(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams, canCreate]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.appointments
      .filter((a) => {
        if (activeBranchFilter !== 'all' && a.branchId !== activeBranchFilter) return false;
        if (statusFilter === 'all' && a.archived) return false;
        if (statusFilter === 'archived' && !a.archived) return false;
        if (statusFilter !== 'all' && statusFilter !== 'archived' && a.status !== statusFilter) return false;
        if (!q) return true;
        const pet = db.patients.find((p) => p.id === a.animalId);
        const owner = db.owners.find((o) => o.id === a.ownerId);
        const staff = db.staff.find((s) => s.id === a.assignedStaffId);
        return (
          a.refCode.toLowerCase().includes(q) ||
          a.visitCategory.toLowerCase().includes(q) ||
          (pet?.petName.toLowerCase().includes(q) ?? false) ||
          (owner?.ownerAlias.toLowerCase().includes(q) ?? false) ||
          (staff?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
  }, [db.appointments, db.patients, db.owners, db.staff, activeBranchFilter, search, statusFilter]);

  const detail = db.appointments.find((a) => a.id === detailId);

  const handleTransition = (id: string, nextStatus: AppointmentStatus) => {
    const res = updateAppointmentStatus(id, nextStatus);
    if (res.ok) {
      pushToast({ type: 'success', title: `Updated to ${nextStatus}` });
    } else {
      pushToast({ type: 'error', title: 'Update failed', description: res.error });
    }
  };

  const handleExport = () => {
    exportToCsv(
      'leo-vetclinic-appointments-demo.csv',
      filtered.map((a) => ({
        RefCode: a.refCode,
        Animal: db.patients.find((p) => p.id === a.animalId)?.petName ?? '',
        Owner: db.owners.find((o) => o.id === a.ownerId)?.ownerAlias ?? '',
        VisitCategory: a.visitCategory,
        Staff: db.staff.find((s) => s.id === a.assignedStaffId)?.name ?? '',
        ScheduledAt: a.scheduledAt,
        DurationMin: a.durationMinutes,
        CheckIn: a.checkInTime ?? '',
        Status: a.status,
      })),
    );
    pushToast({ type: 'success', title: 'Appointments CSV exported' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Appointments & Clinic Queue"
        subtitle="Schedule overlap detection prevents double-booking the same staff member."
        badge={<DemoBadge label="Overlap Guard Active" />}
        actions={
          <>
            {canExport && (
              <button type="button" className="btn-secondary" onClick={handleExport}>
                <Download className="h-4 w-4" /> Export CSV
              </button>
            )}
            {canCreate && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setEditing(null);
                  setPrefillAnimalId(undefined);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Book Appointment
              </button>
            )}
          </>
        }
      />

      <div className="card-surface flex flex-col gap-3 p-3.5 md:flex-row md:items-center md:justify-between">
        <div className="inline-flex rounded-lg border border-sage-200 bg-warm-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${viewMode === 'list' ? 'bg-clinicblue-900 text-white dark:bg-sage-600' : 'text-slate-600 dark:text-slate-300'}`}
          >
            <Table2 className="h-3.5 w-3.5" /> Appointment List
          </button>
          <button
            type="button"
            onClick={() => setViewMode('queue')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${viewMode === 'queue' ? 'bg-clinicblue-900 text-white dark:bg-sage-600' : 'text-slate-600 dark:text-slate-300'}`}
          >
            <KanbanSquare className="h-3.5 w-3.5" /> Clinic Queue Board
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ref, pet, owner, staff…"
              className="input-field py-1.5 pl-8 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="all">All Active</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Checked-In">Checked-In</option>
            <option value="In-Consult">In-Consult</option>
            <option value="Completed">Completed</option>
            <option value="Rescheduled">Rescheduled</option>
            <option value="Cancelled">Cancelled</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {viewMode === 'list' ? (
        filtered.length === 0 ? (
          <EmptyState icon={CalendarClock} title="No appointments found" description="Try another filter or book a new appointment slot." />
        ) : (
          <div className="card-surface overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase tracking-wide text-clinicblue-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3">Ref ID</th>
                  <th className="px-4 py-3">Animal</th>
                  <th className="px-4 py-3">Visit Category</th>
                  <th className="px-4 py-3">Assigned Staff</th>
                  <th className="px-4 py-3">Date / Time</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Check-In</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
                {filtered.map((a) => {
                  const pet = db.patients.find((p) => p.id === a.animalId);
                  const owner = db.owners.find((o) => o.id === a.ownerId);
                  const staff = db.staff.find((s) => s.id === a.assignedStaffId);
                  return (
                    <tr key={a.id} className="hover:bg-sage-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-semibold text-clinicblue-900 dark:text-sage-300">{a.refCode}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <SpeciesAvatar species={pet?.species ?? 'Other'} size="sm" />
                          <div>
                            <div className="font-bold text-clinicblue-900 dark:text-white">{pet?.petName ?? '—'}</div>
                            <div className="text-[11px] text-slate-400">{owner?.ownerAlias ?? '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">{a.visitCategory}</td>
                      <td className="px-4 py-3">{staff?.name ?? '—'}</td>
                      <td className="px-4 py-3 font-medium">{formatDateTimeDisplay(a.scheduledAt)}</td>
                      <td className="px-4 py-3">{a.durationMinutes} min</td>
                      <td className="px-4 py-3 text-slate-500">{a.checkInTime ? formatTimeDisplay(a.checkInTime) : '—'}</td>
                      <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={() => setDetailId(a.id)} className="btn-ghost px-2 py-1 text-xs">
                          Open
                        </button>
                        {canUpdate && a.status === 'Scheduled' && (
                          <button type="button" onClick={() => handleTransition(a.id, 'Checked-In')} className="btn-secondary ml-1 px-2 py-1 text-[11px]">
                            Check-In
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {QUEUE_COLUMNS.map((colStatus) => {
            const items = filtered.filter((a) => a.status === colStatus);
            return (
              <div key={colStatus} className="card-surface flex flex-col bg-sage-50/40 dark:bg-slate-900/60">
                <div className="flex items-center justify-between border-b border-sage-200 px-3.5 py-2.5 dark:border-slate-800">
                  <StatusBadge status={colStatus} />
                  <span className="text-xs font-bold text-slate-500">{items.length}</span>
                </div>
                <div className="space-y-2.5 p-3">
                  {items.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-sage-200 p-4 text-center text-[11px] text-slate-400">
                      Empty
                    </div>
                  ) : (
                    items.map((a) => {
                      const pet = db.patients.find((p) => p.id === a.animalId);
                      const staff = db.staff.find((s) => s.id === a.assignedStaffId);
                      const nextAllowed = getAllowedAppointmentTransitions(a.status);
                      return (
                        <div key={a.id} className="rounded-xl border border-sage-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                          <div className="flex items-start justify-between gap-2">
                            <button type="button" onClick={() => setDetailId(a.id)} className="text-left">
                              <div className="text-xs font-extrabold text-clinicblue-900 hover:underline dark:text-white">
                                {pet?.petName ?? '—'}
                              </div>
                              <div className="text-[10.5px] text-slate-400">{a.refCode} • {a.visitCategory}</div>
                            </button>
                            <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-sage-700 dark:text-sage-300">
                              <Clock className="h-3 w-3" /> {formatTimeDisplay(a.scheduledAt)}
                            </span>
                          </div>
                          <div className="mt-2 text-[11px] text-slate-500">{staff?.name}</div>
                          {canUpdate && nextAllowed.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1 border-t border-sage-100 pt-2 dark:border-slate-700">
                              {nextAllowed.filter((s) => s !== 'Cancelled' && s !== 'Rescheduled').map((next) => (
                                <button
                                  key={next}
                                  type="button"
                                  onClick={() => handleTransition(a.id, next)}
                                  className="btn-secondary px-2 py-1 text-[10.5px]"
                                >
                                  → {next}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Appointment Detail Modal */}
      {detail && (
        <Modal
          open={true}
          onClose={() => setDetailId(null)}
          title={`Appointment ${detail.refCode}`}
          subtitle={`${detail.visitCategory} • ${formatDateTimeDisplay(detail.scheduledAt)}`}
          size="lg"
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setDetailId(null)}>Close</button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  const id = detail.id;
                  setDetailId(null);
                  navigate(`/encounters?newFromAppt=${id}`);
                }}
              >
                <ClipboardPlus className="h-4 w-4" /> Log Encounter
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const id = detail.id;
                  setDetailId(null);
                  navigate(`/billing?newFromAppt=${id}`);
                }}
              >
                <ReceiptIndianRupee className="h-4 w-4" /> Create Invoice
              </button>
            </>
          }
        >
          {(() => {
            const pet = db.patients.find((p) => p.id === detail.animalId);
            const owner = db.owners.find((o) => o.id === detail.ownerId);
            const staff = db.staff.find((s) => s.id === detail.assignedStaffId);
            const branch = db.branches.find((b) => b.id === detail.branchId);
            const transitions = getAllowedAppointmentTransitions(detail.status);
            return (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-sage-200 bg-white p-4 text-xs sm:grid-cols-3 dark:border-slate-700 dark:bg-slate-800">
                  <div><div className="text-slate-400">Animal Patient</div><div className="font-bold">{pet?.petName} ({pet?.animalId})</div></div>
                  <div><div className="text-slate-400">Owner Alias</div><div className="font-semibold">{owner?.ownerAlias}</div></div>
                  <div><div className="text-slate-400">Status</div><StatusBadge status={detail.status} /></div>
                  <div><div className="text-slate-400">Assigned Staff</div><div className="font-semibold">{staff?.name}</div></div>
                  <div><div className="text-slate-400">Branch</div><div>{branch?.name}</div></div>
                  <div><div className="text-slate-400">Duration</div><div>{detail.durationMinutes} min</div></div>
                  <div className="col-span-2 sm:col-span-3"><div className="text-slate-400">Reason / Intake Note</div><div>{detail.reasonNote || '—'}</div></div>
                  {detail.cancellationReason && (
                    <div className="col-span-2 rounded-lg bg-rose-50 p-2 text-rose-700 sm:col-span-3 dark:bg-rose-950/30 dark:text-rose-200">
                      <strong>Cancellation Note:</strong> {detail.cancellationReason}
                    </div>
                  )}
                </div>

                {canUpdate && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-500">Transitions:</span>
                    {transitions.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={t === 'Cancelled' ? 'btn-danger px-2.5 py-1.5 text-xs' : 'btn-secondary px-2.5 py-1.5 text-xs'}
                        onClick={() => handleTransition(detail.id, t)}
                      >
                        Mark {t}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="btn-ghost px-2.5 py-1.5 text-xs"
                      onClick={() => {
                        setEditing(detail);
                        setDetailId(null);
                        setModalOpen(true);
                      }}
                    >
                      Edit / Reschedule
                    </button>
                    <button
                      type="button"
                      className="btn-ghost px-2.5 py-1.5 text-xs"
                      onClick={() => {
                        toggleArchiveAppointment(detail.id);
                        setDetailId(null);
                        pushToast({ type: 'info', title: detail.archived ? 'Restored' : 'Archived' });
                      }}
                    >
                      {detail.archived ? 'Restore' : 'Archive'}
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </Modal>
      )}

      {/* Create/Edit Modal */}
      <AppointmentFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editing}
        prefillAnimalId={prefillAnimalId}
        onSubmit={(values) => {
          const res = saveAppointment(values);
          if (res.ok) {
            pushToast({ type: 'success', title: editing ? 'Appointment updated' : 'Appointment booked', description: res.data?.refCode });
            setModalOpen(false);
          } else {
            pushToast({ type: 'error', title: 'Scheduling conflict / error', description: res.error });
          }
          return res.error;
        }}
      />
    </div>
  );
}

function AppointmentFormModal({
  open,
  onClose,
  initial,
  prefillAnimalId,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial: Appointment | null;
  prefillAnimalId?: string;
  onSubmit: (values: Omit<Appointment, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'archived'> & { id?: string }) => string | undefined;
}) {
  const { db } = useClinicStore();
  const activePatients = db.patients.filter((p) => !p.archived);
  const activeStaff = db.staff.filter((s) => s.active);

  const [animalId, setAnimalId] = useState('');
  const [visitCategory, setVisitCategory] = useState<VisitCategory>('Wellness Check');
  const [assignedStaffId, setAssignedStaffId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [status, setStatus] = useState<AppointmentStatus>('Scheduled');
  const [reasonNote, setReasonNote] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setInlineError(null);
    setAnimalId(initial?.animalId ?? prefillAnimalId ?? activePatients[0]?.id ?? '');
    setVisitCategory(initial?.visitCategory ?? 'Wellness Check');
    setAssignedStaffId(initial?.assignedStaffId ?? activeStaff.find((s) => s.roleId === 'veterinarian')?.id ?? activeStaff[0]?.id ?? '');
    setBranchId(initial?.branchId ?? db.settings.defaultBranchId);
    setScheduledAt(initial?.scheduledAt ?? nowIsoLocal());
    setDurationMinutes(initial?.durationMinutes ?? db.settings.defaultSlotMinutes);
    setStatus(initial?.status ?? 'Scheduled');
    setReasonNote(initial?.reasonNote ?? '');
  }, [open, initial, prefillAnimalId]);

  const selectedPet = db.patients.find((p) => p.id === animalId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit ${initial.refCode}` : 'Book Clinic Appointment'}
      subtitle="Automatically checks for staff time-slot overlaps before saving."
      size="md"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              const err = onSubmit({
                id: initial?.id,
                animalId,
                ownerId: selectedPet?.ownerId ?? '',
                visitCategory,
                assignedStaffId,
                branchId,
                scheduledAt,
                durationMinutes: Number(durationMinutes),
                status,
                reasonNote,
                checkInTime: initial?.checkInTime,
              });
              if (err) setInlineError(err);
            }}
          >
            {initial ? 'Save Changes' : 'Book Slot'}
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        {inlineError && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{inlineError}</span>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label-text">Animal Patient *</label>
            <select className="input-field" value={animalId} onChange={(e) => setAnimalId(e.target.value)}>
              {activePatients.map((p) => {
                const owner = db.owners.find((o) => o.id === p.ownerId);
                return (
                  <option key={p.id} value={p.id}>
                    {p.petName} ({p.animalId}) — {owner?.ownerAlias ?? ''}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className="label-text">Visit Category</label>
            <select className="input-field" value={visitCategory} onChange={(e) => setVisitCategory(e.target.value as VisitCategory)}>
              {db.dictionaries.visitCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Assigned Staff *</label>
            <select className="input-field" value={assignedStaffId} onChange={(e) => setAssignedStaffId(e.target.value)}>
              {activeStaff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Date &amp; Time *</label>
            <input type="datetime-local" className="input-field" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
          </div>
          <div>
            <label className="label-text">Duration (minutes)</label>
            <input type="number" min={10} max={240} step={5} className="input-field" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} />
          </div>
          <div>
            <label className="label-text">Branch</label>
            <select className="input-field" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              {db.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Status</label>
            <select className="input-field" value={status} onChange={(e) => setStatus(e.target.value as AppointmentStatus)}>
              <option value="Scheduled">Scheduled</option>
              <option value="Checked-In">Checked-In</option>
              <option value="In-Consult">In-Consult</option>
              <option value="Completed">Completed</option>
              <option value="Rescheduled">Rescheduled</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Reason / Intake Note</label>
            <textarea className="input-field" rows={3} value={reasonNote} onChange={(e) => setReasonNote(e.target.value)} />
          </div>
        </div>
      </div>
    </Modal>
  );
}

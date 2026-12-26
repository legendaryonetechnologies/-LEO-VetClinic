import { useMemo, useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  ClipboardList,
  CheckCircle2,
  ShieldAlert,
  History,
  ReceiptIndianRupee,
  Syringe,
} from 'lucide-react';
import { useClinicStore } from '@/store/useClinicStore';
import { hasPermission } from '@/config/permissions';
import type { EncounterRecord, EncounterStatus } from '@/types/domain';
import { PageHeader, EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge, DemoBadge } from '@/components/ui/Badges';
import { Modal } from '@/components/ui/Modal';
import { formatDateDisplay, formatDateTimeDisplay } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';

export function EncountersPage() {
  const { db, saveEncounter, reviewEncounter, toggleArchiveEncounter, pushToast } = useClinicStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const canCreate = hasPermission(db.activeRoleId, 'encounters', 'create');
  const canUpdate = hasPermission(db.activeRoleId, 'encounters', 'update');
  const canApprove = hasPermission(db.activeRoleId, 'encounters', 'approve');
  const canExport = hasPermission(db.activeRoleId, 'encounters', 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EncounterRecord | null>(null);
  const [prefillApptId, setPrefillApptId] = useState<string | undefined>(undefined);
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    const encId = params.get('enc');
    const newFromAppt = params.get('newFromAppt');
    if (encId) {
      setDetailId(encId);
      setParams({}, { replace: true });
    } else if (newFromAppt && canCreate) {
      setEditing(null);
      setPrefillApptId(newFromAppt);
      setModalOpen(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams, canCreate]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.encounters
      .filter((e) => {
        if (statusFilter === 'all' && e.archived) return false;
        if (statusFilter === 'archived' && !e.archived) return false;
        if (statusFilter !== 'all' && statusFilter !== 'archived' && e.status !== statusFilter) return false;
        if (!q) return true;
        const pet = db.patients.find((p) => p.id === e.animalId);
        const appt = db.appointments.find((a) => a.id === e.appointmentId);
        return (
          e.refCode.toLowerCase().includes(q) ||
          e.recordedProcedureLabel.toLowerCase().includes(q) ||
          e.observationNote.toLowerCase().includes(q) ||
          (pet?.petName.toLowerCase().includes(q) ?? false) ||
          (appt?.refCode.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [db.encounters, db.patients, db.appointments, search, statusFilter]);

  const detail = db.encounters.find((e) => e.id === detailId);

  const handleExport = () => {
    exportToCsv(
      'leo-vetclinic-encounters-demo.csv',
      filtered.map((e) => ({
        RefCode: e.refCode,
        Appointment: db.appointments.find((a) => a.id === e.appointmentId)?.refCode ?? '',
        Animal: db.patients.find((p) => p.id === e.animalId)?.petName ?? '',
        ProcedureLabel: e.recordedProcedureLabel,
        FollowUpDate: e.followUpDate ?? '',
        Staff: db.staff.find((s) => s.id === e.staffId)?.name ?? '',
        Status: e.status,
      })),
    );
    pushToast({ type: 'success', title: 'Encounters CSV exported' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Encounter Records"
        subtitle="Record-only fictional observations and staff-entered notes. No automated diagnosis, dosing, or prescriptions."
        badge={<DemoBadge label="Record-Only" />}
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
                  setPrefillApptId(undefined);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> New Encounter Record
              </button>
            )}
          </>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Administrative Notice:</strong> All entries below are synthetic demonstration observations. Setting a follow-up date automatically queues a reminder task in Billing &amp; Follow-ups.
        </span>
      </div>

      <div className="card-surface flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ref, animal, visit, procedure…"
            className="input-field py-1.5 pl-8 text-xs"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
          <option value="all">All Active</option>
          <option value="Draft">Draft</option>
          <option value="Pending Review">Pending Review</option>
          <option value="Reviewed">Reviewed</option>
          <option value="Finalized">Finalized</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No encounter records found" description="Create a record-only encounter from any booked appointment." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase tracking-wide text-clinicblue-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3">Ref ID</th>
                <th className="px-4 py-3">Visit / Animal</th>
                <th className="px-4 py-3">Observation (Excerpt)</th>
                <th className="px-4 py-3">Procedure Label</th>
                <th className="px-4 py-3">Follow-up Date</th>
                <th className="px-4 py-3">Staff</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
              {filtered.map((e) => {
                const pet = db.patients.find((p) => p.id === e.animalId);
                const appt = db.appointments.find((a) => a.id === e.appointmentId);
                const staff = db.staff.find((s) => s.id === e.staffId);
                return (
                  <tr key={e.id} className="hover:bg-sage-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold text-clinicblue-900 dark:text-sage-300">{e.refCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-clinicblue-900 dark:text-white">{pet?.petName ?? '—'}</div>
                      <div className="text-[11px] text-slate-400">{appt?.refCode ?? '—'}</div>
                    </td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-slate-600 dark:text-slate-300">{e.observationNote}</td>
                    <td className="px-4 py-3">{e.recordedProcedureLabel}</td>
                    <td className="px-4 py-3">{formatDateDisplay(e.followUpDate, db.settings.dateFormat)}</td>
                    <td className="px-4 py-3">{staff?.name ?? '—'}</td>
                    <td className="px-4 py-3"><StatusBadge status={e.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => setDetailId(e.id)} className="btn-ghost px-2 py-1 text-xs">
                        Details
                      </button>
                      {canUpdate && e.status !== 'Finalized' && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(e);
                            setModalOpen(true);
                          }}
                          className="btn-ghost px-2 py-1 text-xs"
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Modal */}
      {detail && (
        <Modal
          open={true}
          onClose={() => setDetailId(null)}
          title={`Encounter ${detail.refCode}`}
          subtitle={`${detail.recordedProcedureLabel} • Revision ${detail.revisions.length}`}
          size="lg"
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setDetailId(null)}>Close</button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  const id = detail.id;
                  const animalId = detail.animalId;
                  setDetailId(null);
                  navigate(`/vaccinations?new=1&animalId=${animalId}&encounterId=${id}`);
                }}
              >
                <Syringe className="h-4 w-4" /> Log Vaccination
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const id = detail.id;
                  setDetailId(null);
                  navigate(`/billing?newFromEnc=${id}`);
                }}
              >
                <ReceiptIndianRupee className="h-4 w-4" /> Issue Demo Invoice
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-sage-200 bg-white p-4 text-xs sm:grid-cols-3 dark:border-slate-700 dark:bg-slate-800">
              <div><div className="text-slate-400">Animal</div><div className="font-bold">{db.patients.find((p) => p.id === detail.animalId)?.petName}</div></div>
              <div><div className="text-slate-400">Linked Visit</div><div className="font-semibold">{db.appointments.find((a) => a.id === detail.appointmentId)?.refCode}</div></div>
              <div><div className="text-slate-400">Status</div><StatusBadge status={detail.status} /></div>
              <div><div className="text-slate-400">Follow-up Date</div><div>{formatDateDisplay(detail.followUpDate, db.settings.dateFormat)}</div></div>
              <div><div className="text-slate-400">Entered By</div><div>{db.staff.find((s) => s.id === detail.staffId)?.name}</div></div>
              <div><div className="text-slate-400">Reviewed By</div><div>{detail.reviewedBy ?? 'Pending'}</div></div>
            </div>

            <div className="space-y-3 rounded-xl border border-sage-200 bg-white p-4 text-xs dark:border-slate-700 dark:bg-slate-800">
              <div>
                <div className="label-text">Fictional Observation</div>
                <p className="leading-relaxed text-slate-700 dark:text-slate-200">{detail.observationNote}</p>
              </div>
              <div>
                <div className="label-text">Veterinarian-Entered Assessment Note</div>
                <p className="leading-relaxed text-slate-700 dark:text-slate-200">{detail.assessmentNote || '—'}</p>
              </div>
              <div>
                <div className="label-text">Record-Only Plan</div>
                <p className="leading-relaxed text-slate-700 dark:text-slate-200">{detail.recordOnlyPlan || '—'}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canApprove && detail.status !== 'Reviewed' && detail.status !== 'Finalized' && (
                <button
                  type="button"
                  className="btn-sage px-3 py-1.5 text-xs"
                  onClick={() => {
                    reviewEncounter(detail.id, 'Reviewed');
                    pushToast({ type: 'success', title: 'Encounter marked Reviewed' });
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Reviewed
                </button>
              )}
              {canApprove && detail.status !== 'Finalized' && (
                <button
                  type="button"
                  className="btn-primary px-3 py-1.5 text-xs"
                  onClick={() => {
                    reviewEncounter(detail.id, 'Finalized');
                    pushToast({ type: 'success', title: 'Encounter Finalized' });
                  }}
                >
                  Finalize Record
                </button>
              )}
              {canUpdate && (
                <button
                  type="button"
                  className="btn-ghost px-3 py-1.5 text-xs"
                  onClick={() => {
                    toggleArchiveEncounter(detail.id);
                    setDetailId(null);
                    pushToast({ type: 'info', title: detail.archived ? 'Restored' : 'Archived' });
                  }}
                >
                  {detail.archived ? 'Restore' : 'Archive'}
                </button>
              )}
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-clinicblue-800 dark:text-slate-300">
                <History className="h-3.5 w-3.5" /> Revision History
              </h4>
              <div className="space-y-1.5">
                {detail.revisions.map((r) => (
                  <div key={r.revision} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sage-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                    <span><strong>Rev {r.revision}:</strong> {r.summary}</span>
                    <span className="text-[11px] text-slate-400">{r.savedBy} • {formatDateTimeDisplay(r.savedAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Create/Edit Modal */}
      <EncounterFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editing}
        prefillApptId={prefillApptId}
        onSubmit={(vals) => {
          const res = saveEncounter(vals);
          if (res.ok) {
            pushToast({ type: 'success', title: editing ? 'Encounter revision saved' : 'Encounter logged', description: res.data?.refCode });
            setModalOpen(false);
          } else {
            pushToast({ type: 'error', title: 'Validation error', description: res.error });
          }
        }}
      />
    </div>
  );
}

function EncounterFormModal({
  open,
  onClose,
  initial,
  prefillApptId,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial: EncounterRecord | null;
  prefillApptId?: string;
  onSubmit: (values: Omit<EncounterRecord, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'archived' | 'revisions'> & { id?: string; revisionSummary?: string }) => void;
}) {
  const { db } = useClinicStore();
  const [appointmentId, setAppointmentId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [observationNote, setObservationNote] = useState('');
  const [assessmentNote, setAssessmentNote] = useState('');
  const [recordedProcedureLabel, setRecordedProcedureLabel] = useState('');
  const [recordOnlyPlan, setRecordOnlyPlan] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [status, setStatus] = useState<EncounterStatus>('Pending Review');

  useEffect(() => {
    if (!open) return;
    const apptId = initial?.appointmentId ?? prefillApptId ?? db.appointments[0]?.id ?? '';
    setAppointmentId(apptId);
    setStaffId(initial?.staffId ?? db.staff.find((s) => s.roleId === 'veterinarian')?.id ?? db.staff[0]?.id ?? '');
    setObservationNote(initial?.observationNote ?? '');
    setAssessmentNote(initial?.assessmentNote ?? '');
    setRecordedProcedureLabel(initial?.recordedProcedureLabel ?? db.dictionaries.procedureLabels[0] ?? 'General Wellness Check');
    setRecordOnlyPlan(initial?.recordOnlyPlan ?? '');
    setFollowUpDate(initial?.followUpDate ?? '');
    setStatus(initial?.status ?? 'Pending Review');
  }, [open, initial, prefillApptId]);

  const linkedAppt = db.appointments.find((a) => a.id === appointmentId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit ${initial.refCode}` : 'New Encounter Record (Record-Only)'}
      subtitle="Fictional observations only. No diagnosis, prescriptions, or medication dosing."
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              onSubmit({
                id: initial?.id,
                appointmentId,
                animalId: linkedAppt?.animalId ?? initial?.animalId ?? '',
                staffId,
                observationNote,
                assessmentNote,
                recordedProcedureLabel,
                recordOnlyPlan,
                followUpDate: followUpDate || undefined,
                status,
                reviewedBy: initial?.reviewedBy,
                reviewedAt: initial?.reviewedAt,
              })
            }
          >
            {initial ? 'Save Revision' : 'Save Encounter'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label-text">Linked Appointment / Visit *</label>
          <select className="input-field" value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}>
            {db.appointments.map((a) => {
              const pet = db.patients.find((p) => p.id === a.animalId);
              return (
                <option key={a.id} value={a.id}>
                  {a.refCode} — {pet?.petName ?? 'Unknown'} ({a.visitCategory} • {a.status})
                </option>
              );
            })}
          </select>
        </div>
        <div>
          <label className="label-text">Recorded Procedure Label</label>
          <select className="input-field" value={recordedProcedureLabel} onChange={(e) => setRecordedProcedureLabel(e.target.value)}>
            {db.dictionaries.procedureLabels.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label-text">Staff Member</label>
          <select className="input-field" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            {db.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label-text">Fictional Observation Note *</label>
          <textarea className="input-field" rows={3} value={observationNote} onChange={(e) => setObservationNote(e.target.value)} placeholder="Staff-entered fictional observation…" />
        </div>
        <div className="sm:col-span-2">
          <label className="label-text">Veterinarian-Entered Assessment Note</label>
          <textarea className="input-field" rows={2} value={assessmentNote} onChange={(e) => setAssessmentNote(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label-text">Record-Only Plan</label>
          <textarea className="input-field" rows={2} value={recordOnlyPlan} onChange={(e) => setRecordOnlyPlan(e.target.value)} placeholder="Manual administrative note only (no prescriptions or dosing)…" />
        </div>
        <div>
          <label className="label-text">Follow-up Date (auto-queues task)</label>
          <input type="date" className="input-field" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
        </div>
        <div>
          <label className="label-text">Status</label>
          <select className="input-field" value={status} onChange={(e) => setStatus(e.target.value as EncounterStatus)}>
            <option value="Draft">Draft</option>
            <option value="Pending Review">Pending Review</option>
            <option value="Reviewed">Reviewed</option>
          </select>
        </div>
      </div>
    </Modal>
  );
}

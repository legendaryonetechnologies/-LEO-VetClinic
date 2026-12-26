import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Download, Syringe, BellRing } from 'lucide-react';
import { useClinicStore } from '@/store/useClinicStore';
import { hasPermission } from '@/config/permissions';
import { deriveVaccinationStatus } from '@/lib/businessRules';
import type { VaccinationRecord } from '@/types/domain';
import { PageHeader, EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge, DemoBadge } from '@/components/ui/Badges';
import { Modal } from '@/components/ui/Modal';
import { formatDateDisplay, todayIsoDate } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';

export function VaccinationsPage() {
  const { db, saveVaccination, simulateVaccinationReminder, toggleArchiveVaccination, pushToast } = useClinicStore();
  const [params, setParams] = useSearchParams();

  const canCreate = hasPermission(db.activeRoleId, 'vaccinations', 'create');
  const canUpdate = hasPermission(db.activeRoleId, 'vaccinations', 'update');
  const canExport = hasPermission(db.activeRoleId, 'vaccinations', 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VaccinationRecord | null>(null);
  const [prefillAnimalId, setPrefillAnimalId] = useState<string | undefined>(undefined);
  const [prefillEncounterId, setPrefillEncounterId] = useState<string | undefined>(undefined);

  useEffect(() => {
    const isNew = params.get('new');
    if (isNew && canCreate) {
      setEditing(null);
      setPrefillAnimalId(params.get('animalId') ?? undefined);
      setPrefillEncounterId(params.get('encounterId') ?? undefined);
      setModalOpen(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams, canCreate]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.vaccinations
      .map((v) => ({
        rec: v,
        derivedStatus: deriveVaccinationStatus(v, db.settings.vaccinationWarningDays),
        pet: db.patients.find((p) => p.id === v.animalId),
        recorder: db.staff.find((s) => s.id === v.recorderStaffId),
      }))
      .filter(({ rec, derivedStatus, pet }) => {
        if (statusFilter === 'all' && rec.archived) return false;
        if (statusFilter === 'archived' && !rec.archived) return false;
        if (statusFilter !== 'all' && statusFilter !== 'archived' && derivedStatus !== statusFilter) return false;
        if (!q) return true;
        return (
          rec.refCode.toLowerCase().includes(q) ||
          rec.vaccineLabel.toLowerCase().includes(q) ||
          (rec.lotReference?.toLowerCase().includes(q) ?? false) ||
          (pet?.petName.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => (a.rec.manualNextDate ?? '9999').localeCompare(b.rec.manualNextDate ?? '9999'));
  }, [db.vaccinations, db.patients, db.staff, db.settings.vaccinationWarningDays, search, statusFilter]);

  const handleExport = () => {
    exportToCsv(
      'leo-vetclinic-vaccinations-demo.csv',
      rows.map(({ rec, derivedStatus, pet, recorder }) => ({
        RefCode: rec.refCode,
        Animal: pet?.petName ?? '',
        Label: rec.vaccineLabel,
        RecordDate: rec.administeredDate,
        LotRef: rec.lotReference ?? '',
        ManualNextDate: rec.manualNextDate ?? '',
        Recorder: recorder?.name ?? '',
        Status: derivedStatus,
        Note: rec.note,
      })),
    );
    pushToast({ type: 'success', title: 'Vaccination register CSV exported' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vaccination & Procedure Register"
        subtitle="Reminders derive solely from explicitly entered fictional next dates — no automated clinical schedule recommendations."
        badge={<DemoBadge label="Manual Dates Only" />}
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
                  setPrefillEncounterId(undefined);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Log Entry
              </button>
            )}
          </>
        }
      />

      <div className="card-surface flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input className="input-field py-1.5 pl-8 text-xs" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref, animal, label, lot…" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
          <option value="all">All Active</option>
          <option value="Overdue">Overdue</option>
          <option value="Due Soon">Due Soon</option>
          <option value="Scheduled">Scheduled</option>
          <option value="Completed">Completed (No Next Date)</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={Syringe} title="No register entries found" description="Add a fictional vaccination or procedure record entry." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase tracking-wide text-clinicblue-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3">Ref ID</th>
                <th className="px-4 py-3">Animal</th>
                <th className="px-4 py-3">Vaccine / Procedure Label</th>
                <th className="px-4 py-3">Record Date</th>
                <th className="px-4 py-3">Lot Ref</th>
                <th className="px-4 py-3">Manual Next Date</th>
                <th className="px-4 py-3">Recorder</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
              {rows.map(({ rec, derivedStatus, pet, recorder }) => (
                <tr key={rec.id} className="hover:bg-sage-50/50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-semibold text-clinicblue-900 dark:text-sage-300">{rec.refCode}</td>
                  <td className="px-4 py-3 font-bold text-clinicblue-900 dark:text-white">{pet?.petName ?? '—'}</td>
                  <td className="px-4 py-3">{rec.vaccineLabel}</td>
                  <td className="px-4 py-3">{formatDateDisplay(rec.administeredDate, db.settings.dateFormat)}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{rec.lotReference || '—'}</td>
                  <td className="px-4 py-3 font-medium">{formatDateDisplay(rec.manualNextDate, db.settings.dateFormat)}</td>
                  <td className="px-4 py-3">{recorder?.name ?? '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={derivedStatus} /></td>
                  <td className="px-4 py-3 text-right">
                    {(derivedStatus === 'Overdue' || derivedStatus === 'Due Soon') && (
                      <button
                        type="button"
                        onClick={() => {
                          simulateVaccinationReminder(rec.id);
                          pushToast({
                            type: 'info',
                            title: 'DEMO Reminder Simulated',
                            description: `Logged local reminder event for ${pet?.petName}. No real message was sent.`,
                          });
                        }}
                        className="btn-secondary mr-1 px-2 py-1 text-[11px]"
                        title="Simulate reminder (no external message sent)"
                      >
                        <BellRing className="h-3 w-3" /> Remind (Demo)
                      </button>
                    )}
                    {canUpdate && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(rec);
                          setModalOpen(true);
                        }}
                        className="btn-ghost px-2 py-1 text-xs"
                      >
                        Edit
                      </button>
                    )}
                    {canUpdate && (
                      <button
                        type="button"
                        onClick={() => {
                          toggleArchiveVaccination(rec.id);
                          pushToast({ type: 'info', title: rec.archived ? 'Restored' : 'Archived' });
                        }}
                        className="btn-ghost px-2 py-1 text-xs"
                      >
                        {rec.archived ? 'Restore' : 'Archive'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <VaccinationFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editing}
        prefillAnimalId={prefillAnimalId}
        prefillEncounterId={prefillEncounterId}
        onSubmit={(vals) => {
          const res = saveVaccination(vals);
          if (res.ok) {
            pushToast({ type: 'success', title: editing ? 'Entry updated' : 'Entry recorded', description: res.data?.refCode });
            setModalOpen(false);
          } else {
            pushToast({ type: 'error', title: 'Validation error', description: res.error });
          }
        }}
      />
    </div>
  );
}

function VaccinationFormModal({
  open,
  onClose,
  initial,
  prefillAnimalId,
  prefillEncounterId,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial: VaccinationRecord | null;
  prefillAnimalId?: string;
  prefillEncounterId?: string;
  onSubmit: (values: Omit<VaccinationRecord, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'archived'> & { id?: string }) => void;
}) {
  const { db } = useClinicStore();
  const [animalId, setAnimalId] = useState('');
  const [vaccineLabel, setVaccineLabel] = useState('');
  const [administeredDate, setAdministeredDate] = useState(todayIsoDate());
  const [lotReference, setLotReference] = useState('');
  const [manualNextDate, setManualNextDate] = useState('');
  const [recorderStaffId, setRecorderStaffId] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setAnimalId(initial?.animalId ?? prefillAnimalId ?? db.patients[0]?.id ?? '');
    setVaccineLabel(initial?.vaccineLabel ?? db.dictionaries.vaccineLabels[0] ?? 'Anti-Rabies Entry (Demo)');
    setAdministeredDate(initial?.administeredDate ?? todayIsoDate());
    setLotReference(initial?.lotReference ?? '');
    setManualNextDate(initial?.manualNextDate ?? '');
    setRecorderStaffId(initial?.recorderStaffId ?? db.staff[0]?.id ?? '');
    setNote(initial?.note ?? '');
  }, [open, initial, prefillAnimalId]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit ${initial.refCode}` : 'Log Vaccination / Procedure Entry'}
      subtitle="Manual entry only. The app does not recommend clinical schedules."
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              onSubmit({
                id: initial?.id,
                animalId,
                encounterId: initial?.encounterId ?? prefillEncounterId,
                vaccineLabel,
                administeredDate,
                lotReference: lotReference || undefined,
                manualNextDate: manualNextDate || undefined,
                recorderStaffId,
                note,
                reminderSentDemoAt: initial?.reminderSentDemoAt,
              })
            }
          >
            Save Record
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label className="label-text">Animal Patient *</label>
          <select className="input-field" value={animalId} onChange={(e) => setAnimalId(e.target.value)}>
            {db.patients.map((p) => <option key={p.id} value={p.id}>{p.petName} ({p.animalId})</option>)}
          </select>
        </div>
        <div>
          <label className="label-text">Label as Entered *</label>
          <select className="input-field" value={vaccineLabel} onChange={(e) => setVaccineLabel(e.target.value)}>
            {db.dictionaries.vaccineLabels.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label-text">Record Date *</label>
          <input type="date" className="input-field" value={administeredDate} onChange={(e) => setAdministeredDate(e.target.value)} />
        </div>
        <div>
          <label className="label-text">Manually Entered Next Date</label>
          <input type="date" className="input-field" value={manualNextDate} onChange={(e) => setManualNextDate(e.target.value)} />
        </div>
        <div>
          <label className="label-text">Lot Reference (Optional)</label>
          <input className="input-field" value={lotReference} onChange={(e) => setLotReference(e.target.value)} placeholder="LOT-DEMO-XXX" />
        </div>
        <div>
          <label className="label-text">Recorder Staff</label>
          <select className="input-field" value={recorderStaffId} onChange={(e) => setRecorderStaffId(e.target.value)}>
            {db.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label-text">Note</label>
          <textarea className="input-field" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

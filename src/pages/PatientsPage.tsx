import { useMemo, useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  LayoutGrid,
  Table2,
  Users,
  Search,
  Download,
  Archive,
  RotateCcw,
  Edit3,
  Eye,
  CalendarPlus,
  PawPrint,
} from 'lucide-react';
import { useClinicStore } from '@/store/useClinicStore';
import { hasPermission } from '@/config/permissions';
import type { AnimalPatient, OwnerProfile, SpeciesType } from '@/types/domain';
import { PageHeader, EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge, DemoBadge } from '@/components/ui/Badges';
import { SpeciesAvatar } from '@/components/ui/SpeciesAvatar';
import { Modal } from '@/components/ui/Modal';
import { formatDateDisplay, formatInr } from '@/lib/utils';
import { computeInvoiceTotals } from '@/lib/businessRules';
import { exportToCsv } from '@/lib/exportUtils';

export function PatientsPage() {
  const { db, saveOwner, toggleArchiveOwner, savePatient, toggleArchivePatient, pushToast } = useClinicStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const canCreate = hasPermission(db.activeRoleId, 'patients', 'create');
  const canUpdate = hasPermission(db.activeRoleId, 'patients', 'update');
  const canArchive = hasPermission(db.activeRoleId, 'patients', 'archive');
  const canExport = hasPermission(db.activeRoleId, 'patients', 'export');

  const [tab, setTab] = useState<'patients' | 'owners'>('patients');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [search, setSearch] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('active_only');

  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [editingOwner, setEditingOwner] = useState<OwnerProfile | null>(null);
  const [patientModalOpen, setPatientModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<AnimalPatient | null>(null);
  const [detailPatientId, setDetailPatientId] = useState<string | null>(null);
  const [detailOwnerId, setDetailOwnerId] = useState<string | null>(null);

  useEffect(() => {
    const pId = params.get('patient');
    const oId = params.get('owner');
    const isNew = params.get('new');
    if (pId) {
      setDetailPatientId(pId);
      setParams({}, { replace: true });
    } else if (oId) {
      setTab('owners');
      setDetailOwnerId(oId);
      setParams({}, { replace: true });
    } else if (isNew === 'patient' && canCreate) {
      setEditingPatient(null);
      setPatientModalOpen(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams, canCreate]);

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.patients.filter((p) => {
      if (statusFilter === 'active_only' && p.archived) return false;
      if (statusFilter === 'archived' && !p.archived) return false;
      if (statusFilter !== 'all' && statusFilter !== 'active_only' && statusFilter !== 'archived' && p.status !== statusFilter) return false;
      if (speciesFilter !== 'all' && p.species !== speciesFilter) return false;
      if (!q) return true;
      const owner = db.owners.find((o) => o.id === p.ownerId);
      return (
        p.petName.toLowerCase().includes(q) ||
        p.animalId.toLowerCase().includes(q) ||
        p.breedLabel.toLowerCase().includes(q) ||
        (owner?.ownerAlias.toLowerCase().includes(q) ?? false)
      );
    });
  }, [db.patients, db.owners, search, speciesFilter, statusFilter]);

  const filteredOwners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.owners.filter((o) => {
      if (statusFilter === 'active_only' && o.archived) return false;
      if (statusFilter === 'archived' && !o.archived) return false;
      if (!q) return true;
      return (
        o.ownerAlias.toLowerCase().includes(q) ||
        o.refCode.toLowerCase().includes(q) ||
        o.locality.toLowerCase().includes(q)
      );
    });
  }, [db.owners, search, statusFilter]);

  const detailPatient = db.patients.find((p) => p.id === detailPatientId);
  const detailOwner = db.owners.find((o) => o.id === detailOwnerId);

  const handleExport = () => {
    exportToCsv(
      'leo-vetclinic-patients-demo.csv',
      filteredPatients.map((p) => {
        const owner = db.owners.find((o) => o.id === p.ownerId);
        return {
          AnimalID: p.animalId,
          PetName: p.petName,
          OwnerAlias: owner?.ownerAlias ?? '',
          Species: p.species,
          Breed: p.breedLabel,
          AgeBand: p.ageBand,
          Sex: p.sex,
          ContactLabel: p.contactLabel,
          Status: p.status,
          UpdatedAt: p.updatedAt,
        };
      }),
    );
    pushToast({ type: 'success', title: 'Exported CSV', description: `${filteredPatients.length} patient records exported.` });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Owners & Animal Patients"
        subtitle="Link multiple animals per owner alias. Fictional records only — no real diagnosis or medical advice."
        badge={<DemoBadge label="Synthetic Profiles" />}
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
                className="btn-secondary"
                onClick={() => {
                  setEditingOwner(null);
                  setOwnerModalOpen(true);
                }}
              >
                <Users className="h-4 w-4" /> New Owner
              </button>
            )}
            {canCreate && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setEditingPatient(null);
                  setPatientModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> New Animal Patient
              </button>
            )}
          </>
        }
      />

      {/* Controls Bar */}
      <div className="card-surface flex flex-col gap-3 p-3.5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-sage-200 bg-warm-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab('patients')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${tab === 'patients' ? 'bg-clinicblue-900 text-white dark:bg-sage-600' : 'text-slate-600 hover:text-clinicblue-900 dark:text-slate-300'}`}
            >
              Animals ({db.patients.filter((p) => !p.archived).length})
            </button>
            <button
              type="button"
              onClick={() => setTab('owners')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${tab === 'owners' ? 'bg-clinicblue-900 text-white dark:bg-sage-600' : 'text-slate-600 hover:text-clinicblue-900 dark:text-slate-300'}`}
            >
              Owners ({db.owners.filter((o) => !o.archived).length})
            </button>
          </div>

          {tab === 'patients' && (
            <div className="inline-flex rounded-lg border border-sage-200 bg-warm-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`rounded-md p-1.5 ${viewMode === 'cards' ? 'bg-white text-clinicblue-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-400'}`}
                title="Animal Profile Cards"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`rounded-md p-1.5 ${viewMode === 'table' ? 'bg-white text-clinicblue-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-400'}`}
                title="Table View"
              >
                <Table2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, breed, owner…"
              className="input-field py-1.5 pl-8 text-xs"
            />
          </div>
          {tab === 'patients' && (
            <select
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value)}
              className="input-field w-auto py-1.5 text-xs"
            >
              <option value="all">All Species</option>
              <option value="Canine">Canine</option>
              <option value="Feline">Feline</option>
              <option value="Avian">Avian</option>
              <option value="Lagomorph">Lagomorph</option>
              <option value="Other">Other</option>
            </select>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="active_only">Active (Unarchived)</option>
            <option value="Active">Status: Active</option>
            <option value="Monitoring">Status: Monitoring</option>
            <option value="Inactive">Status: Inactive</option>
            <option value="archived">Archived</option>
            <option value="all">All Records</option>
          </select>
        </div>
      </div>

      {/* Patient Cards View */}
      {tab === 'patients' && viewMode === 'cards' && (
        filteredPatients.length === 0 ? (
          <EmptyState
            icon={PawPrint}
            title="No animal patients match"
            description="Try adjusting your search or filters, or register a new fictional animal profile."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredPatients.map((p) => {
              const owner = db.owners.find((o) => o.id === p.ownerId);
              const apptCount = db.appointments.filter((a) => a.animalId === p.id && !a.archived).length;
              return (
                <div
                  key={p.id}
                  className="card-surface flex flex-col justify-between p-4 transition-all hover:border-sage-300 hover:shadow-card"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <SpeciesAvatar species={p.species} size="md" />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setDetailPatientId(p.id)}
                            className="truncate text-sm font-extrabold text-clinicblue-900 hover:underline dark:text-white"
                          >
                            {p.petName}
                          </button>
                          <div className="text-[11px] font-medium text-slate-400">{p.animalId}</div>
                        </div>
                      </div>
                      <StatusBadge status={p.archived ? 'Archived' : p.status} />
                    </div>

                    <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">Breed</span>
                        <span className="truncate font-medium">{p.breedLabel}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">Age / Sex</span>
                        <span className="truncate">{p.ageBand}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">Owner</span>
                        <button
                          type="button"
                          onClick={() => setDetailOwnerId(p.ownerId)}
                          className="truncate font-semibold text-sage-700 hover:underline dark:text-sage-300"
                        >
                          {owner?.ownerAlias ?? '—'}
                        </button>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">Visits logged</span>
                        <span className="font-semibold">{apptCount}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-sage-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setDetailPatientId(p.id)}
                      className="btn-ghost px-2 py-1 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" /> Details
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => navigate(`/appointments?new=1&animalId=${p.id}`)}
                        className="rounded-lg p-1.5 text-sage-700 hover:bg-sage-100 dark:text-sage-300 dark:hover:bg-slate-800"
                        title="Book appointment"
                      >
                        <CalendarPlus className="h-4 w-4" />
                      </button>
                      {canUpdate && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPatient(p);
                            setPatientModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-clinicblue-800 hover:bg-sage-100 dark:text-slate-300 dark:hover:bg-slate-800"
                          title="Edit patient"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      )}
                      {canArchive && (
                        <button
                          type="button"
                          onClick={() => {
                            toggleArchivePatient(p.id);
                            pushToast({ type: 'info', title: p.archived ? 'Restored patient' : 'Archived patient' });
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-sage-100 dark:hover:bg-slate-800"
                          title={p.archived ? 'Restore' : 'Archive'}
                        >
                          {p.archived ? <RotateCcw className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Patient Table View */}
      {tab === 'patients' && viewMode === 'table' && (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase tracking-wide text-clinicblue-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3">Animal ID</th>
                <th className="px-4 py-3">Pet Name</th>
                <th className="px-4 py-3">Owner Alias</th>
                <th className="px-4 py-3">Species</th>
                <th className="px-4 py-3">Breed Label</th>
                <th className="px-4 py-3">Age Band</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
              {filteredPatients.map((p) => {
                const owner = db.owners.find((o) => o.id === p.ownerId);
                return (
                  <tr key={p.id} className="hover:bg-sage-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold text-clinicblue-900 dark:text-sage-300">{p.animalId}</td>
                    <td className="px-4 py-3 font-bold text-clinicblue-900 dark:text-white">{p.petName}</td>
                    <td className="px-4 py-3">{owner?.ownerAlias ?? '—'}</td>
                    <td className="px-4 py-3">{p.species}</td>
                    <td className="px-4 py-3">{p.breedLabel}</td>
                    <td className="px-4 py-3">{p.ageBand}</td>
                    <td className="px-4 py-3"><StatusBadge status={p.archived ? 'Archived' : p.status} /></td>
                    <td className="px-4 py-3 text-slate-500">{formatDateDisplay(p.updatedAt, db.settings.dateFormat)}</td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => setDetailPatientId(p.id)} className="btn-ghost px-2 py-1 text-xs">
                        View
                      </button>
                      {canUpdate && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPatient(p);
                            setPatientModalOpen(true);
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

      {/* Owners Table View */}
      {tab === 'owners' && (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase tracking-wide text-clinicblue-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3">Ref ID</th>
                <th className="px-4 py-3">Owner Alias</th>
                <th className="px-4 py-3">Contact Label</th>
                <th className="px-4 py-3">Locality</th>
                <th className="px-4 py-3">Linked Animals</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
              {filteredOwners.map((o) => {
                const pets = db.patients.filter((p) => p.ownerId === o.id && !p.archived);
                return (
                  <tr key={o.id} className="hover:bg-sage-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold text-clinicblue-900 dark:text-sage-300">{o.refCode}</td>
                    <td className="px-4 py-3 font-bold text-clinicblue-900 dark:text-white">{o.ownerAlias}</td>
                    <td className="px-4 py-3">{o.contactLabel}</td>
                    <td className="px-4 py-3">{o.locality}</td>
                    <td className="px-4 py-3">{pets.map((p) => p.petName).join(', ') || 'None yet'}</td>
                    <td className="px-4 py-3"><StatusBadge status={o.archived ? 'Archived' : 'Active'} /></td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => setDetailOwnerId(o.id)} className="btn-ghost px-2 py-1 text-xs">
                        Details
                      </button>
                      {canUpdate && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingOwner(o);
                            setOwnerModalOpen(true);
                          }}
                          className="btn-ghost px-2 py-1 text-xs"
                        >
                          Edit
                        </button>
                      )}
                      {canArchive && (
                        <button
                          type="button"
                          onClick={() => {
                            toggleArchiveOwner(o.id);
                            pushToast({ type: 'info', title: o.archived ? 'Restored owner' : 'Archived owner' });
                          }}
                          className="btn-ghost px-2 py-1 text-xs"
                        >
                          {o.archived ? 'Restore' : 'Archive'}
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

      {/* Owner Detail Modal */}
      {detailOwner && (
        <Modal
          open={true}
          onClose={() => setDetailOwnerId(null)}
          title={detailOwner.ownerAlias}
          subtitle={`${detailOwner.refCode} • ${detailOwner.locality}`}
          size="lg"
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setDetailOwnerId(null)}>
                Close
              </button>
              {canCreate && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setEditingPatient({
                      id: '',
                      animalId: '',
                      ownerId: detailOwner.id,
                      petName: '',
                      species: 'Canine',
                      breedLabel: db.dictionaries.breeds.Canine[0],
                      ageBand: 'Young (1–3y)',
                      sex: 'Unknown',
                      colorMarkings: '',
                      contactLabel: detailOwner.contactLabel,
                      historyNote: '',
                      status: 'Active',
                      archived: false,
                      createdAt: '',
                      updatedAt: '',
                    });
                    setDetailOwnerId(null);
                    setPatientModalOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" /> Add Animal for Owner
                </button>
              )}
            </>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-sage-200 bg-white p-4 text-xs sm:grid-cols-3 dark:border-slate-700 dark:bg-slate-800">
              <div><div className="text-slate-400">Contact Label</div><div className="font-semibold">{detailOwner.contactLabel}</div></div>
              <div><div className="text-slate-400">Demo Contact</div><div className="font-semibold">{detailOwner.contactDisplay}</div></div>
              <div><div className="text-slate-400">Status</div><StatusBadge status={detailOwner.archived ? 'Archived' : 'Active'} /></div>
              <div className="sm:col-span-3"><div className="text-slate-400">Notes</div><div>{detailOwner.notes || '—'}</div></div>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-clinicblue-800 dark:text-slate-300">
                Linked Animals ({db.patients.filter((p) => p.ownerId === detailOwner.id).length})
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {db.patients
                  .filter((p) => p.ownerId === detailOwner.id)
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setDetailOwnerId(null);
                        setDetailPatientId(p.id);
                      }}
                      className="flex items-center gap-3 rounded-xl border border-sage-200 bg-white p-3 text-left hover:border-sage-400 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <SpeciesAvatar species={p.species} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-clinicblue-900 dark:text-white">{p.petName}</div>
                        <div className="text-[11px] text-slate-500">{p.animalId} • {p.breedLabel}</div>
                      </div>
                      <StatusBadge status={p.archived ? 'Archived' : p.status} />
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Patient Detail Modal — Full Linked History */}
      {detailPatient && (
        <Modal
          open={true}
          onClose={() => setDetailPatientId(null)}
          title={`${detailPatient.petName} (${detailPatient.animalId})`}
          subtitle={`${detailPatient.species} • ${detailPatient.breedLabel} • ${detailPatient.ageBand}`}
          size="xl"
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setDetailPatientId(null)}>
                Close
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const id = detailPatient.id;
                  setDetailPatientId(null);
                  navigate(`/appointments?new=1&animalId=${id}`);
                }}
              >
                <CalendarPlus className="h-4 w-4" /> Book Appointment
              </button>
            </>
          }
        >
          {(() => {
            const owner = db.owners.find((o) => o.id === detailPatient.ownerId);
            const appts = db.appointments.filter((a) => a.animalId === detailPatient.id);
            const encs = db.encounters.filter((e) => e.animalId === detailPatient.id);
            const vacs = db.vaccinations.filter((v) => v.animalId === detailPatient.id);
            const invs = db.invoices.filter((i) => i.animalId === detailPatient.id);
            return (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-sage-200 bg-white p-4 text-xs sm:grid-cols-4 dark:border-slate-700 dark:bg-slate-800">
                  <div><div className="text-slate-400">Owner Alias</div><div className="font-bold">{owner?.ownerAlias ?? '—'}</div></div>
                  <div><div className="text-slate-400">Sex</div><div className="font-semibold">{detailPatient.sex}</div></div>
                  <div><div className="text-slate-400">Weight (Demo)</div><div className="font-semibold">{detailPatient.weightKgDemo ? `${detailPatient.weightKgDemo} kg` : '—'}</div></div>
                  <div><div className="text-slate-400">Status</div><StatusBadge status={detailPatient.archived ? 'Archived' : detailPatient.status} /></div>
                  <div className="col-span-2 sm:col-span-4"><div className="text-slate-400">History Note (Fictional)</div><div>{detailPatient.historyNote || 'No note entered.'}</div></div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-sage-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase text-clinicblue-800 dark:text-slate-200">Appointments ({appts.length})</h4>
                      <button type="button" className="text-[11px] font-semibold text-sage-700 hover:underline" onClick={() => navigate(`/appointments?new=1&animalId=${detailPatient.id}`)}>+ Book</button>
                    </div>
                    {appts.length === 0 ? <p className="text-xs text-slate-400">No appointments yet.</p> : (
                      <div className="space-y-1.5 text-xs">
                        {appts.map((a) => (
                          <div key={a.id} className="flex items-center justify-between rounded-lg bg-warm-50 px-2.5 py-1.5 dark:bg-slate-900">
                            <span><strong>{a.refCode}</strong> • {a.visitCategory}</span>
                            <StatusBadge status={a.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-sage-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase text-clinicblue-800 dark:text-slate-200">Encounter Records ({encs.length})</h4>
                    </div>
                    {encs.length === 0 ? <p className="text-xs text-slate-400">No encounters logged yet.</p> : (
                      <div className="space-y-1.5 text-xs">
                        {encs.map((e) => (
                          <div key={e.id} className="flex items-center justify-between rounded-lg bg-warm-50 px-2.5 py-1.5 dark:bg-slate-900">
                            <span><strong>{e.refCode}</strong> • {e.recordedProcedureLabel}</span>
                            <StatusBadge status={e.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-sage-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase text-clinicblue-800 dark:text-slate-200">Vaccination Register ({vacs.length})</h4>
                    </div>
                    {vacs.length === 0 ? <p className="text-xs text-slate-400">No vaccination records yet.</p> : (
                      <div className="space-y-1.5 text-xs">
                        {vacs.map((v) => (
                          <div key={v.id} className="flex items-center justify-between rounded-lg bg-warm-50 px-2.5 py-1.5 dark:bg-slate-900">
                            <span><strong>{v.refCode}</strong> • {v.vaccineLabel}</span>
                            <span className="text-slate-500">Next: {v.manualNextDate ?? '—'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-sage-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase text-clinicblue-800 dark:text-slate-200">Invoices ({invs.length})</h4>
                    </div>
                    {invs.length === 0 ? <p className="text-xs text-slate-400">No invoices created yet.</p> : (
                      <div className="space-y-1.5 text-xs">
                        {invs.map((inv) => {
                          const t = computeInvoiceTotals(inv);
                          return (
                            <div key={inv.id} className="flex items-center justify-between rounded-lg bg-warm-50 px-2.5 py-1.5 dark:bg-slate-900">
                              <span><strong>{inv.invoiceNo}</strong> • {formatInr(t.netTotal)}</span>
                              <StatusBadge status={inv.status} />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}

      {/* Owner Form Modal */}
      <OwnerFormModal
        open={ownerModalOpen}
        onClose={() => setOwnerModalOpen(false)}
        initial={editingOwner}
        branches={db.branches}
        contactLabels={db.dictionaries.contactLabels}
        defaultBranchId={db.settings.defaultBranchId}
        onSubmit={(values) => {
          const res = saveOwner(values);
          if (res.ok) {
            pushToast({ type: 'success', title: editingOwner ? 'Owner updated' : 'Owner created', description: res.data?.ownerAlias });
            setOwnerModalOpen(false);
          } else {
            pushToast({ type: 'error', title: 'Validation error', description: res.error });
          }
        }}
      />

      {/* Patient Form Modal */}
      <PatientFormModal
        open={patientModalOpen}
        onClose={() => setPatientModalOpen(false)}
        initial={editingPatient}
        owners={db.owners.filter((o) => !o.archived)}
        breedsBySpecies={db.dictionaries.breeds}
        contactLabels={db.dictionaries.contactLabels}
        onSubmit={(values) => {
          const res = savePatient(values);
          if (res.ok) {
            pushToast({ type: 'success', title: editingPatient?.id ? 'Patient updated' : 'Patient registered', description: res.data?.petName });
            setPatientModalOpen(false);
          } else {
            pushToast({ type: 'error', title: 'Validation error', description: res.error });
          }
        }}
      />
    </div>
  );
}

function OwnerFormModal({
  open,
  onClose,
  initial,
  branches,
  contactLabels,
  defaultBranchId,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial: OwnerProfile | null;
  branches: { id: string; name: string }[];
  contactLabels: OwnerProfile['contactLabel'][];
  defaultBranchId: string;
  onSubmit: (values: Omit<OwnerProfile, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'archived'> & { id?: string }) => void;
}) {
  const [ownerAlias, setOwnerAlias] = useState('');
  const [contactLabel, setContactLabel] = useState<OwnerProfile['contactLabel']>('Phone-Demo');
  const [contactDisplay, setContactDisplay] = useState('');
  const [locality, setLocality] = useState('');
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setOwnerAlias(initial?.ownerAlias ?? '');
    setContactLabel(initial?.contactLabel ?? contactLabels[0] ?? 'Phone-Demo');
    setContactDisplay(initial?.contactDisplay ?? '+91-90000-XXXXX');
    setLocality(initial?.locality ?? 'Adyar, Chennai');
    setBranchId(initial?.branchId ?? defaultBranchId);
    setNotes(initial?.notes ?? '');
  }, [open, initial, contactLabels, defaultBranchId]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial?.id ? 'Edit Owner Profile' : 'New Owner Alias (Demo)'}
      subtitle="Use synthetic fictional names/aliases only. Never enter real personal data."
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onSubmit({ id: initial?.id, ownerAlias, contactLabel, contactDisplay, locality, branchId, notes })}
          >
            {initial?.id ? 'Save Changes' : 'Create Owner'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label-text">Owner Alias *</label>
          <input className="input-field" value={ownerAlias} onChange={(e) => setOwnerAlias(e.target.value)} placeholder="e.g. Raman Family (Demo)" />
        </div>
        <div>
          <label className="label-text">Contact Label</label>
          <select className="input-field" value={contactLabel} onChange={(e) => setContactLabel(e.target.value as OwnerProfile['contactLabel'])}>
            {contactLabels.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label-text">Demo Contact Reference</label>
          <input className="input-field" value={contactDisplay} onChange={(e) => setContactDisplay(e.target.value)} placeholder="+91-90000-XXXXX" />
        </div>
        <div>
          <label className="label-text">Locality (Fictional Label)</label>
          <input className="input-field" value={locality} onChange={(e) => setLocality(e.target.value)} />
        </div>
        <div>
          <label className="label-text">Primary Branch</label>
          <select className="input-field" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label-text">Notes</label>
          <textarea className="input-field" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

function PatientFormModal({
  open,
  onClose,
  initial,
  owners,
  breedsBySpecies,
  contactLabels,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial: AnimalPatient | null;
  owners: OwnerProfile[];
  breedsBySpecies: Record<SpeciesType, string[]>;
  contactLabels: OwnerProfile['contactLabel'][];
  onSubmit: (values: Omit<AnimalPatient, 'id' | 'animalId' | 'createdAt' | 'updatedAt' | 'archived'> & { id?: string }) => void;
}) {
  const [ownerId, setOwnerId] = useState('');
  const [petName, setPetName] = useState('');
  const [species, setSpecies] = useState<SpeciesType>('Canine');
  const [breedLabel, setBreedLabel] = useState('');
  const [ageBand, setAgeBand] = useState<AnimalPatient['ageBand']>('Young (1–3y)');
  const [sex, setSex] = useState<AnimalPatient['sex']>('Unknown');
  const [weightKgDemo, setWeightKgDemo] = useState('');
  const [colorMarkings, setColorMarkings] = useState('');
  const [contactLabel, setContactLabel] = useState<OwnerProfile['contactLabel']>('Phone-Demo');
  const [status, setStatus] = useState<AnimalPatient['status']>('Active');
  const [historyNote, setHistoryNote] = useState('');

  useEffect(() => {
    if (!open) return;
    const sp = initial?.species ?? 'Canine';
    setOwnerId(initial?.ownerId || owners[0]?.id || '');
    setPetName(initial?.petName ?? '');
    setSpecies(sp);
    setBreedLabel(initial?.breedLabel || breedsBySpecies[sp]?.[0] || '');
    setAgeBand(initial?.ageBand ?? 'Young (1–3y)');
    setSex(initial?.sex ?? 'Unknown');
    setWeightKgDemo(initial?.weightKgDemo ? String(initial.weightKgDemo) : '');
    setColorMarkings(initial?.colorMarkings ?? '');
    setContactLabel(initial?.contactLabel ?? contactLabels[0] ?? 'Phone-Demo');
    setStatus(initial?.status ?? 'Active');
    setHistoryNote(initial?.historyNote ?? '');
  }, [open, initial, owners, breedsBySpecies, contactLabels]);

  const breeds = breedsBySpecies[species] ?? ['Other'];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial?.id ? `Edit ${initial.petName}` : 'Register Animal Patient (Demo)'}
      subtitle="Fictional animal profile linked to an owner alias."
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              onSubmit({
                id: initial?.id || undefined,
                ownerId,
                petName,
                species,
                breedLabel,
                ageBand,
                sex,
                weightKgDemo: weightKgDemo ? Number(weightKgDemo) : undefined,
                colorMarkings,
                contactLabel,
                historyNote,
                status,
              })
            }
          >
            {initial?.id ? 'Save Changes' : 'Register Animal'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label className="label-text">Linked Owner Alias *</label>
          <select className="input-field" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
            {owners.map((o) => <option key={o.id} value={o.id}>{o.ownerAlias} ({o.refCode})</option>)}
          </select>
        </div>
        <div>
          <label className="label-text">Pet Name *</label>
          <input className="input-field" value={petName} onChange={(e) => setPetName(e.target.value)} placeholder="e.g. Buddy" />
        </div>
        <div>
          <label className="label-text">Species</label>
          <select
            className="input-field"
            value={species}
            onChange={(e) => {
              const nextSp = e.target.value as SpeciesType;
              setSpecies(nextSp);
              setBreedLabel(breedsBySpecies[nextSp]?.[0] ?? 'Other');
            }}
          >
            <option value="Canine">Canine</option>
            <option value="Feline">Feline</option>
            <option value="Avian">Avian</option>
            <option value="Lagomorph">Lagomorph</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div>
          <label className="label-text">Breed Label</label>
          <select className="input-field" value={breedLabel} onChange={(e) => setBreedLabel(e.target.value)}>
            {breeds.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div>
          <label className="label-text">Age Band</label>
          <select className="input-field" value={ageBand} onChange={(e) => setAgeBand(e.target.value as AnimalPatient['ageBand'])}>
            <option value="Puppy/Kitten (<1y)">Puppy/Kitten (&lt;1y)</option>
            <option value="Young (1–3y)">Young (1–3y)</option>
            <option value="Adult (3–7y)">Adult (3–7y)</option>
            <option value="Senior (7y+)">Senior (7y+)</option>
            <option value="Unknown">Unknown</option>
          </select>
        </div>
        <div>
          <label className="label-text">Sex</label>
          <select className="input-field" value={sex} onChange={(e) => setSex(e.target.value as AnimalPatient['sex'])}>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Male (Neutered)">Male (Neutered)</option>
            <option value="Female (Spayed)">Female (Spayed)</option>
            <option value="Unknown">Unknown</option>
          </select>
        </div>
        <div>
          <label className="label-text">Weight (kg, Demo Optional)</label>
          <input type="number" min="0" step="0.1" className="input-field" value={weightKgDemo} onChange={(e) => setWeightKgDemo(e.target.value)} />
        </div>
        <div>
          <label className="label-text">Contact Label</label>
          <select className="input-field" value={contactLabel} onChange={(e) => setContactLabel(e.target.value as OwnerProfile['contactLabel'])}>
            {contactLabels.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label-text">Color / Markings</label>
          <input className="input-field" value={colorMarkings} onChange={(e) => setColorMarkings(e.target.value)} />
        </div>
        <div>
          <label className="label-text">Status</label>
          <select className="input-field" value={status} onChange={(e) => setStatus(e.target.value as AnimalPatient['status'])}>
            <option value="Active">Active</option>
            <option value="Monitoring">Monitoring</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label-text">History Note (Fictional Only)</label>
          <textarea className="input-field" rows={3} value={historyNote} onChange={(e) => setHistoryNote(e.target.value)} placeholder="Non-clinical administrative note…" />
        </div>
      </div>
    </Modal>
  );
}

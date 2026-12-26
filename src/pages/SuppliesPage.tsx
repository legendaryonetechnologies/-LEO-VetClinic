import { useMemo, useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Download,
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  ShieldAlert,
  History,
} from 'lucide-react';
import { useClinicStore } from '@/store/useClinicStore';
import { hasPermission } from '@/config/permissions';
import { deriveStockStatus } from '@/lib/businessRules';
import type { SupplyItem } from '@/types/domain';
import { PageHeader, EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge, DemoBadge } from '@/components/ui/Badges';
import { Modal } from '@/components/ui/Modal';
import { formatDateDisplay, formatInr, todayIsoDate } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';

export function SuppliesPage() {
  const { db, saveSupply, adjustSupplyStock, toggleQuarantineSupply, toggleArchiveSupply, pushToast } = useClinicStore();

  const canCreate = hasPermission(db.activeRoleId, 'supplies', 'create');
  const canUpdate = hasPermission(db.activeRoleId, 'supplies', 'update');
  const canExport = hasPermission(db.activeRoleId, 'supplies', 'export');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SupplyItem | null>(null);
  const [moveTarget, setMoveTarget] = useState<{ item: SupplyItem; mode: 'Receive' | 'Issue' } | null>(null);
  const [moveQty, setMoveQty] = useState('1');
  const [moveNote, setMoveNote] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.supplies
      .map((item) => ({ item, derivedStatus: deriveStockStatus(item) }))
      .filter(({ item, derivedStatus }) => {
        if (statusFilter === 'all' && item.archived) return false;
        if (statusFilter === 'archived' && !item.archived) return false;
        if (statusFilter !== 'all' && statusFilter !== 'archived' && derivedStatus !== statusFilter) return false;
        if (!q) return true;
        return (
          item.itemCode.toLowerCase().includes(q) ||
          item.itemName.toLowerCase().includes(q) ||
          item.batch.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      });
  }, [db.supplies, search, statusFilter]);

  const detail = db.supplies.find((s) => s.id === detailId);

  const totalInventoryValue = useMemo(
    () => db.supplies.filter((s) => !s.archived && !s.quarantined).reduce((sum, s) => sum + s.quantity * s.unitCostInr, 0),
    [db.supplies],
  );

  const handleExport = () => {
    exportToCsv(
      'leo-vetclinic-supplies-demo.csv',
      rows.map(({ item, derivedStatus }) => ({
        RefCode: item.refCode,
        ItemCode: item.itemCode,
        ItemName: item.itemName,
        Batch: item.batch,
        Expiry: item.expiryDate,
        Qty: item.quantity,
        Unit: item.unit,
        ReorderPoint: item.reorderPoint,
        UnitCostINR: item.unitCostInr,
        Status: derivedStatus,
      })),
    );
    pushToast({ type: 'success', title: 'Supplies CSV exported' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clinic Supplies"
        subtitle={`Receive and issue logged consumables; expired batches are blocked from issuing. Active valuation: ${formatInr(totalInventoryValue)}`}
        badge={<DemoBadge label="No Prescription Dispensing" />}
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
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Add Supply Item
              </button>
            )}
          </>
        }
      />

      <div className="card-surface flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input className="input-field py-1.5 pl-8 text-xs" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code, item name, batch…" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
          <option value="all">All Active</option>
          <option value="Available">Available</option>
          <option value="Low Stock">Low Stock</option>
          <option value="Expired">Expired</option>
          <option value="Quarantined">Quarantined</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={Package} title="No supply items found" description="Add consumables or adjust your status filter." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase tracking-wide text-clinicblue-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3">Item Code</th>
                <th className="px-4 py-3">Item Name</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">Qty / Reorder</th>
                <th className="px-4 py-3">Last Purchase / Issue</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
              {rows.map(({ item, derivedStatus }) => (
                <tr key={item.id} className="hover:bg-sage-50/50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-semibold text-clinicblue-900 dark:text-sage-300">{item.itemCode}</td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => setDetailId(item.id)} className="font-bold text-clinicblue-900 hover:underline dark:text-white">
                      {item.itemName}
                    </button>
                    <div className="text-[11px] text-slate-400">{item.category}</div>
                  </td>
                  <td className="px-4 py-3 font-mono">{item.batch}</td>
                  <td className="px-4 py-3">{formatDateDisplay(item.expiryDate, db.settings.dateFormat)}</td>
                  <td className="px-4 py-3">
                    <span className="font-bold">{item.quantity}</span> {item.unit}
                    <span className="ml-1.5 text-[11px] text-slate-400">(min {item.reorderPoint})</span>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-500">
                    <div>In: {item.lastPurchaseRef || '—'}</div>
                    <div>Out: {item.lastIssueRef || '—'}</div>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={derivedStatus} /></td>
                  <td className="px-4 py-3 text-right">
                    {canUpdate && !item.archived && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setMoveTarget({ item, mode: 'Receive' });
                            setMoveQty('5');
                            setMoveNote('');
                          }}
                          className="btn-secondary px-2 py-1 text-[11px]"
                          title="Receive stock"
                        >
                          <ArrowDownToLine className="h-3 w-3" /> In
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMoveTarget({ item, mode: 'Issue' });
                            setMoveQty('1');
                            setMoveNote('');
                          }}
                          className="btn-secondary px-2 py-1 text-[11px]"
                          title="Issue stock"
                        >
                          <ArrowUpFromLine className="h-3 w-3" /> Out
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            toggleQuarantineSupply(item.id);
                            pushToast({ type: 'warning', title: item.quarantined ? 'Released from quarantine' : 'Item quarantined' });
                          }}
                          className="btn-ghost px-2 py-1 text-[11px]"
                          title={item.quarantined ? 'Release quarantine' : 'Quarantine batch'}
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Receive / Issue Modal */}
      {moveTarget && (
        <Modal
          open={true}
          onClose={() => setMoveTarget(null)}
          title={`${moveTarget.mode} Stock — ${moveTarget.item.itemCode}`}
          subtitle={`${moveTarget.item.itemName} (Current: ${moveTarget.item.quantity} ${moveTarget.item.unit})`}
          size="sm"
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setMoveTarget(null)}>Cancel</button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const res = adjustSupplyStock(moveTarget.item.id, moveTarget.mode, Number(moveQty), moveNote);
                  if (res.ok) {
                    pushToast({ type: 'success', title: `Stock ${moveTarget.mode} logged` });
                    setMoveTarget(null);
                  } else {
                    pushToast({ type: 'error', title: 'Action blocked', description: res.error });
                  }
                }}
              >
                Confirm {moveTarget.mode}
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="label-text">Quantity ({moveTarget.item.unit}) *</label>
              <input type="number" min={1} className="input-field" value={moveQty} onChange={(e) => setMoveQty(e.target.value)} />
            </div>
            <div>
              <label className="label-text">Reference Note</label>
              <input className="input-field" value={moveNote} onChange={(e) => setMoveNote(e.target.value)} placeholder={moveTarget.mode === 'Receive' ? 'PO-DEMO-XXX' : 'ISS-DEMO-XXX'} />
            </div>
          </div>
        </Modal>
      )}

      {/* Detail Modal */}
      {detail && (
        <Modal
          open={true}
          onClose={() => setDetailId(null)}
          title={`${detail.itemCode} — ${detail.itemName}`}
          subtitle={`Batch ${detail.batch} • Expiry ${formatDateDisplay(detail.expiryDate, db.settings.dateFormat)}`}
          size="lg"
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setDetailId(null)}>Close</button>
              {canUpdate && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    toggleArchiveSupply(detail.id);
                    setDetailId(null);
                    pushToast({ type: 'info', title: detail.archived ? 'Restored' : 'Archived' });
                  }}
                >
                  {detail.archived ? 'Restore' : 'Archive'}
                </button>
              )}
              {canUpdate && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setEditing(detail);
                    setDetailId(null);
                    setFormOpen(true);
                  }}
                >
                  Edit Item
                </button>
              )}
            </>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-sage-200 bg-white p-4 text-xs sm:grid-cols-4 dark:border-slate-700 dark:bg-slate-800">
              <div><div className="text-slate-400">On Hand</div><div className="text-base font-extrabold">{detail.quantity} {detail.unit}</div></div>
              <div><div className="text-slate-400">Reorder Point</div><div className="font-semibold">{detail.reorderPoint} {detail.unit}</div></div>
              <div><div className="text-slate-400">Unit Cost (Demo)</div><div className="font-semibold">{formatInr(detail.unitCostInr)}</div></div>
              <div><div className="text-slate-400">Status</div><StatusBadge status={deriveStockStatus(detail)} /></div>
            </div>
            {detail.quarantineReason && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
                <strong>Quarantine Note:</strong> {detail.quarantineReason}
              </div>
            )}
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-clinicblue-800 dark:text-slate-300">
                <History className="h-3.5 w-3.5" /> Movement Ledger ({detail.movements.length})
              </h4>
              <div className="space-y-1.5 text-xs">
                {detail.movements.map((mv) => (
                  <div key={mv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sage-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                    <span>
                      <strong>{mv.type}</strong> ({mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity} {detail.unit}) — {mv.referenceNote}
                    </span>
                    <span className="text-[11px] text-slate-400">{mv.date}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Add/Edit Supply Modal */}
      <SupplyFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initial={editing}
        onSubmit={(vals) => {
          const res = saveSupply(vals);
          if (res.ok) {
            pushToast({ type: 'success', title: editing ? 'Supply updated' : 'Supply added', description: res.data?.itemCode });
            setFormOpen(false);
          } else {
            pushToast({ type: 'error', title: 'Validation error', description: res.error });
          }
        }}
      />
    </div>
  );
}

function SupplyFormModal({
  open,
  onClose,
  initial,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial: SupplyItem | null;
  onSubmit: (values: Omit<SupplyItem, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'archived' | 'movements'> & { id?: string }) => void;
}) {
  const { db } = useClinicStore();
  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('Consumables');
  const [unit, setUnit] = useState('Packs');
  const [batch, setBatch] = useState('');
  const [expiryDate, setExpiryDate] = useState(todayIsoDate());
  const [quantity, setQuantity] = useState(10);
  const [reorderPoint, setReorderPoint] = useState(5);
  const [unitCostInr, setUnitCostInr] = useState(150);
  const [lastPurchaseRef, setLastPurchaseRef] = useState('');

  useEffect(() => {
    if (!open) return;
    setItemCode(initial?.itemCode ?? '');
    setItemName(initial?.itemName ?? '');
    setCategory(initial?.category ?? db.dictionaries.supplyCategories[0] ?? 'Consumables');
    setUnit(initial?.unit ?? 'Packs');
    setBatch(initial?.batch ?? 'BCH-DEMO-01');
    setExpiryDate(initial?.expiryDate ?? todayIsoDate());
    setQuantity(initial?.quantity ?? 10);
    setReorderPoint(initial?.reorderPoint ?? 5);
    setUnitCostInr(initial?.unitCostInr ?? 150);
    setLastPurchaseRef(initial?.lastPurchaseRef ?? 'PO-DEMO-NEW');
  }, [open, initial]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit ${initial.itemCode}` : 'Add Clinic Supply Item'}
      size="md"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              onSubmit({
                id: initial?.id,
                itemCode,
                itemName,
                category,
                unit,
                batch,
                expiryDate,
                quantity: Number(quantity),
                reorderPoint: Number(reorderPoint),
                unitCostInr: Number(unitCostInr),
                lastPurchaseRef,
                lastIssueRef: initial?.lastIssueRef ?? '',
                quarantined: initial?.quarantined ?? false,
                quarantineReason: initial?.quarantineReason,
              })
            }
          >
            Save Item
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label className="label-text">Item Code *</label>
          <input className="input-field" value={itemCode} onChange={(e) => setItemCode(e.target.value)} placeholder="e.g. MSK-SUR-50" />
        </div>
        <div>
          <label className="label-text">Category</label>
          <select className="input-field" value={category} onChange={(e) => setCategory(e.target.value)}>
            {db.dictionaries.supplyCategories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label-text">Item Name *</label>
          <input className="input-field" value={itemName} onChange={(e) => setItemName(e.target.value)} />
        </div>
        <div>
          <label className="label-text">Batch</label>
          <input className="input-field" value={batch} onChange={(e) => setBatch(e.target.value)} />
        </div>
        <div>
          <label className="label-text">Expiry Date</label>
          <input type="date" className="input-field" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
        </div>
        <div>
          <label className="label-text">Quantity</label>
          <input type="number" min={0} className="input-field" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
        </div>
        <div>
          <label className="label-text">Unit</label>
          <input className="input-field" value={unit} onChange={(e) => setUnit(e.target.value)} />
        </div>
        <div>
          <label className="label-text">Reorder Point</label>
          <input type="number" min={0} className="input-field" value={reorderPoint} onChange={(e) => setReorderPoint(Number(e.target.value))} />
        </div>
        <div>
          <label className="label-text">Unit Cost (INR Demo)</label>
          <input type="number" min={0} className="input-field" value={unitCostInr} onChange={(e) => setUnitCostInr(Number(e.target.value))} />
        </div>
        <div className="sm:col-span-2">
          <label className="label-text">Purchase Reference</label>
          <input className="input-field" value={lastPurchaseRef} onChange={(e) => setLastPurchaseRef(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

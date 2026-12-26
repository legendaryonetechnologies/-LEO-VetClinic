import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  ReceiptIndianRupee,
  BellRing,
  FileText,
  Printer,
  Trash2,
  CreditCard,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import { useClinicStore } from '@/store/useClinicStore';
import { hasPermission } from '@/config/permissions';
import { computeInvoiceTotals } from '@/lib/businessRules';
import type { FollowUpTask, InvoiceLineItem, InvoiceRecord, PaymentEntry } from '@/types/domain';
import { PageHeader, EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge, DemoBadge } from '@/components/ui/Badges';
import { Modal } from '@/components/ui/Modal';
import { formatDateDisplay, formatInr, generateId, todayIsoDate } from '@/lib/utils';
import { exportInvoiceToPdf, exportToCsv } from '@/lib/exportUtils';

export function BillingPage() {
  const {
    db,
    saveInvoice,
    postInvoice,
    recordInvoicePayment,
    voidOrReverseInvoice,
    saveFollowUp,
    updateFollowUpStatus,
    pushToast,
  } = useClinicStore();
  const [params, setParams] = useSearchParams();

  const canCreate = hasPermission(db.activeRoleId, 'billing', 'create');
  const canUpdate = hasPermission(db.activeRoleId, 'billing', 'update');
  const canApprove = hasPermission(db.activeRoleId, 'billing', 'approve');
  const canExport = hasPermission(db.activeRoleId, 'billing', 'export');

  const [tab, setTab] = useState<'invoices' | 'followups'>('invoices');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [invModalOpen, setInvModalOpen] = useState(false);
  const [prefillApptId, setPrefillApptId] = useState<string | undefined>(undefined);
  const [prefillEncId, setPrefillEncId] = useState<string | undefined>(undefined);
  const [detailInvId, setDetailInvId] = useState<string | null>(null);
  const [payTargetId, setPayTargetId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentEntry['methodLabel']>('UPI (Demo)');
  const [payRef, setPayRef] = useState('');

  const [fuModalOpen, setFuModalOpen] = useState(false);

  useEffect(() => {
    const t = params.get('tab');
    const invId = params.get('inv');
    const newFromAppt = params.get('newFromAppt');
    const newFromEnc = params.get('newFromEnc');
    if (t === 'followups') {
      setTab('followups');
      setParams({}, { replace: true });
    } else if (invId) {
      setDetailInvId(invId);
      setParams({}, { replace: true });
    } else if ((newFromAppt || newFromEnc) && canCreate) {
      setPrefillApptId(newFromAppt ?? undefined);
      setPrefillEncId(newFromEnc ?? undefined);
      setInvModalOpen(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams, canCreate]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.invoices
      .filter((inv) => {
        if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
        if (!q) return true;
        const pet = db.patients.find((p) => p.id === inv.animalId);
        const owner = db.owners.find((o) => o.id === inv.ownerId);
        return (
          inv.invoiceNo.toLowerCase().includes(q) ||
          (pet?.petName.toLowerCase().includes(q) ?? false) ||
          (owner?.ownerAlias.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.issuedDate.localeCompare(a.issuedDate));
  }, [db.invoices, db.patients, db.owners, search, statusFilter]);

  const filteredFollowUps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.followUps
      .filter((f) => {
        if (!q) return true;
        const pet = db.patients.find((p) => p.id === f.animalId);
        return (
          f.refCode.toLowerCase().includes(q) ||
          f.title.toLowerCase().includes(q) ||
          (pet?.petName.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [db.followUps, db.patients, search]);

  const detailInv = db.invoices.find((i) => i.id === detailInvId);
  const payTarget = db.invoices.find((i) => i.id === payTargetId);

  const handleExport = () => {
    exportToCsv(
      'leo-vetclinic-invoices-demo.csv',
      filteredInvoices.map((inv) => {
        const t = computeInvoiceTotals(inv);
        return {
          InvoiceNo: inv.invoiceNo,
          Owner: db.owners.find((o) => o.id === inv.ownerId)?.ownerAlias ?? '',
          Animal: db.patients.find((p) => p.id === inv.animalId)?.petName ?? '',
          IssuedDate: inv.issuedDate,
          DueDate: inv.dueDate,
          SubtotalINR: t.subtotal,
          DiscountINR: t.discount,
          NetTotalINR: t.netTotal,
          PaidINR: t.paidTotal,
          BalanceINR: t.balanceDue,
          PaymentLabel: inv.paymentLabel,
          Status: inv.status,
        };
      }),
    );
    pushToast({ type: 'success', title: 'Invoices CSV exported' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Billing & Follow-ups"
        subtitle="Itemised fictional INR invoices with price snapshots and simulated contact reminder tasks."
        badge={<DemoBadge label="Demo Invoices Only" />}
        actions={
          <>
            {canExport && tab === 'invoices' && (
              <button type="button" className="btn-secondary" onClick={handleExport}>
                <Download className="h-4 w-4" /> Export CSV
              </button>
            )}
            {canCreate && tab === 'followups' && (
              <button type="button" className="btn-primary" onClick={() => setFuModalOpen(true)}>
                <Plus className="h-4 w-4" /> New Follow-up Task
              </button>
            )}
            {canCreate && tab === 'invoices' && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setPrefillApptId(undefined);
                  setPrefillEncId(undefined);
                  setInvModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Create Demo Invoice
              </button>
            )}
          </>
        }
      />

      <div className="card-surface flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg border border-sage-200 bg-warm-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('invoices')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${tab === 'invoices' ? 'bg-clinicblue-900 text-white dark:bg-sage-600' : 'text-slate-600 dark:text-slate-300'}`}
          >
            <ReceiptIndianRupee className="h-3.5 w-3.5" /> Invoices ({db.invoices.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('followups')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${tab === 'followups' ? 'bg-clinicblue-900 text-white dark:bg-sage-600' : 'text-slate-600 dark:text-slate-300'}`}
          >
            <BellRing className="h-3.5 w-3.5" /> Follow-up Tasks ({db.followUps.filter((f) => f.status === 'Open' || f.status === 'Reminded (Demo)').length} open)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input className="input-field py-1.5 pl-8 text-xs" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice, pet, task…" />
          </div>
          {tab === 'invoices' && (
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
              <option value="all">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Posted">Posted</option>
              <option value="Partial">Partial</option>
              <option value="Paid">Paid</option>
              <option value="Voided">Voided</option>
              <option value="Reversed">Reversed</option>
            </select>
          )}
        </div>
      </div>

      {tab === 'invoices' ? (
        filteredInvoices.length === 0 ? (
          <EmptyState icon={ReceiptIndianRupee} title="No invoices found" description="Create a local demo invoice for any animal patient." />
        ) : (
          <div className="card-surface overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase tracking-wide text-clinicblue-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Animal / Owner</th>
                  <th className="px-4 py-3">Services</th>
                  <th className="px-4 py-3 text-right">Net Total</th>
                  <th className="px-4 py-3 text-right">Paid / Balance</th>
                  <th className="px-4 py-3">Payment Label</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
                {filteredInvoices.map((inv) => {
                  const pet = db.patients.find((p) => p.id === inv.animalId);
                  const owner = db.owners.find((o) => o.id === inv.ownerId);
                  const totals = computeInvoiceTotals(inv);
                  return (
                    <tr key={inv.id} className="hover:bg-sage-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-semibold text-clinicblue-900 dark:text-sage-300">{inv.invoiceNo}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-clinicblue-900 dark:text-white">{pet?.petName ?? '—'}</div>
                        <div className="text-[11px] text-slate-400">{owner?.ownerAlias ?? '—'}</div>
                      </td>
                      <td className="px-4 py-3">{inv.lineItems.length} line item(s)</td>
                      <td className="px-4 py-3 text-right font-bold">{formatInr(totals.netTotal)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="text-emerald-700 dark:text-emerald-400">{formatInr(totals.paidTotal)}</div>
                        {totals.balanceDue > 0 && inv.status !== 'Voided' && inv.status !== 'Reversed' && (
                          <div className="text-[10.5px] text-rose-600">Due {formatInr(totals.balanceDue)}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">{inv.paymentLabel}</td>
                      <td className="px-4 py-3">{formatDateDisplay(inv.dueDate, db.settings.dateFormat)}</td>
                      <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={() => setDetailInvId(inv.id)} className="btn-ghost px-2 py-1 text-xs">
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase tracking-wide text-clinicblue-800 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3">Ref ID</th>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Animal / Owner</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
              {filteredFollowUps.map((f) => {
                const pet = db.patients.find((p) => p.id === f.animalId);
                const owner = db.owners.find((o) => o.id === f.ownerId);
                const overdue = f.dueDate < todayIsoDate() && (f.status === 'Open' || f.status === 'Reminded (Demo)');
                return (
                  <tr key={f.id} className="hover:bg-sage-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-semibold text-clinicblue-900 dark:text-sage-300">{f.refCode}</td>
                    <td className="px-4 py-3 font-semibold text-clinicblue-900 dark:text-white">{f.title}</td>
                    <td className="px-4 py-3">
                      <div>{pet?.petName ?? '—'}</div>
                      <div className="text-[11px] text-slate-400">{owner?.ownerAlias ?? '—'}</div>
                    </td>
                    <td className="px-4 py-3">{f.channelLabel}</td>
                    <td className={`px-4 py-3 font-medium ${overdue ? 'text-rose-600' : ''}`}>
                      {formatDateDisplay(f.dueDate, db.settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={overdue ? 'Overdue' : f.status} /></td>
                    <td className="px-4 py-3 text-right">
                      {f.status !== 'Completed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              updateFollowUpStatus(f.id, 'Reminded (Demo)');
                              pushToast({
                                type: 'info',
                                title: 'DEMO Reminder Simulated',
                                description: `Simulated ${f.channelLabel} reminder for ${f.refCode}. No external message sent.`,
                              });
                            }}
                            className="btn-secondary mr-1 px-2 py-1 text-[11px]"
                          >
                            Remind (Demo)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              updateFollowUpStatus(f.id, 'Completed');
                              pushToast({ type: 'success', title: 'Task completed' });
                            }}
                            className="btn-sage px-2 py-1 text-[11px]"
                          >
                            Complete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Invoice Detail Modal */}
      {detailInv && (
        <Modal
          open={true}
          onClose={() => setDetailInvId(null)}
          title={`DEMO Invoice ${detailInv.invoiceNo}`}
          subtitle={`Status: ${detailInv.status} • Issued ${formatDateDisplay(detailInv.issuedDate, db.settings.dateFormat)}`}
          size="lg"
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  exportInvoiceToPdf({
                    invoice: detailInv,
                    patient: db.patients.find((p) => p.id === detailInv.animalId),
                    owner: db.owners.find((o) => o.id === detailInv.ownerId),
                    settings: db.settings,
                  });
                  pushToast({ type: 'success', title: 'DEMO PDF downloaded' });
                }}
              >
                <FileText className="h-4 w-4" /> Download PDF
              </button>
              <button type="button" className="btn-primary" onClick={() => setDetailInvId(null)}>
                Close
              </button>
            </>
          }
        >
          {(() => {
            const totals = computeInvoiceTotals(detailInv);
            const pet = db.patients.find((p) => p.id === detailInv.animalId);
            const owner = db.owners.find((o) => o.id === detailInv.ownerId);
            return (
              <div className="space-y-4">
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                  DEMO RECORD — Fictional local billing entry only. Not a tax invoice or live payment confirmation.
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-sage-200 bg-white p-4 text-xs sm:grid-cols-3 dark:border-slate-700 dark:bg-slate-800">
                  <div><div className="text-slate-400">Animal</div><div className="font-bold">{pet?.petName} ({pet?.animalId})</div></div>
                  <div><div className="text-slate-400">Owner Alias</div><div className="font-semibold">{owner?.ownerAlias}</div></div>
                  <div><div className="text-slate-400">Status</div><StatusBadge status={detailInv.status} /></div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-sage-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-sage-100 bg-sage-50/70 text-[11px] font-bold uppercase dark:border-slate-700 dark:bg-slate-900">
                      <tr>
                        <th className="px-3 py-2">Code</th>
                        <th className="px-3 py-2">Description (Snapshot)</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Unit Price</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sage-100 dark:divide-slate-700">
                      {detailInv.lineItems.map((li) => (
                        <tr key={li.id}>
                          <td className="px-3 py-2 font-mono">{li.serviceCode}</td>
                          <td className="px-3 py-2">{li.description}</td>
                          <td className="px-3 py-2 text-right">{li.quantity}</td>
                          <td className="px-3 py-2 text-right">{formatInr(li.unitPriceInr)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{formatInr(li.quantity * li.unitPriceInr)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col items-end space-y-1 text-xs">
                  <div>Subtotal: <strong>{formatInr(totals.subtotal)}</strong></div>
                  <div>Discount: <strong>-{formatInr(totals.discount)}</strong></div>
                  <div className="text-sm font-extrabold text-clinicblue-900 dark:text-white">Net Total: {formatInr(totals.netTotal)}</div>
                  <div className="text-emerald-700 dark:text-emerald-400">Paid (Local Demo): {formatInr(totals.paidTotal)}</div>
                  <div className="font-bold text-rose-600">Balance Due: {formatInr(totals.balanceDue)}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-sage-200 pt-3 dark:border-slate-700">
                  {canApprove && detailInv.status === 'Draft' && (
                    <button
                      type="button"
                      className="btn-sage px-3 py-1.5 text-xs"
                      onClick={() => {
                        postInvoice(detailInv.id);
                        pushToast({ type: 'success', title: 'Invoice posted' });
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Post Invoice
                    </button>
                  )}
                  {canUpdate && totals.balanceDue > 0 && detailInv.status !== 'Voided' && detailInv.status !== 'Reversed' && (
                    <button
                      type="button"
                      className="btn-primary px-3 py-1.5 text-xs"
                      onClick={() => {
                        setPayTargetId(detailInv.id);
                        setPayAmount(String(totals.balanceDue));
                        setPayRef('DEMO-' + Math.floor(1000 + Math.random() * 9000));
                      }}
                    >
                      <CreditCard className="h-3.5 w-3.5" /> Record Local Payment
                    </button>
                  )}
                  {canApprove && detailInv.status !== 'Voided' && detailInv.status !== 'Reversed' && (
                    <button
                      type="button"
                      className="btn-danger px-3 py-1.5 text-xs"
                      onClick={() => {
                        voidOrReverseInvoice(
                          detailInv.id,
                          totals.paidTotal > 0 ? 'Reversed' : 'Voided',
                          'Cancelled in local demo session.',
                        );
                        pushToast({ type: 'warning', title: totals.paidTotal > 0 ? 'Invoice Reversed' : 'Invoice Voided' });
                      }}
                    >
                      <Ban className="h-3.5 w-3.5" /> {totals.paidTotal > 0 ? 'Reverse' : 'Void'}
                    </button>
                  )}
                </div>

                {detailInv.payments.length > 0 && (
                  <div>
                    <h4 className="mb-1.5 text-xs font-bold uppercase text-clinicblue-800 dark:text-slate-300">Payment History (Demo)</h4>
                    <div className="space-y-1 text-xs">
                      {detailInv.payments.map((p) => (
                        <div key={p.id} className="flex items-center justify-between rounded-lg bg-sage-50 px-3 py-1.5 dark:bg-slate-800">
                          <span><strong>{formatInr(p.amountInr)}</strong> • {p.methodLabel} ({p.referenceNote})</span>
                          <span className="text-slate-400">{p.date}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </Modal>
      )}

      {/* Record Payment Modal */}
      {payTarget && (
        <Modal
          open={true}
          onClose={() => setPayTargetId(null)}
          title={`Record Local Demo Payment — ${payTarget.invoiceNo}`}
          subtitle="Simulated local ledger entry only. No real payment is processed."
          size="sm"
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setPayTargetId(null)}>Cancel</button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const res = recordInvoicePayment(payTarget.id, {
                    date: todayIsoDate(),
                    amountInr: Number(payAmount),
                    methodLabel: payMethod,
                    referenceNote: payRef,
                  });
                  if (res.ok) {
                    pushToast({ type: 'success', title: 'Local payment recorded' });
                    setPayTargetId(null);
                  } else {
                    pushToast({ type: 'error', title: 'Payment error', description: res.error });
                  }
                }}
              >
                Save Payment
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="label-text">Amount (INR) *</label>
              <input type="number" min={1} step="0.01" className="input-field" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </div>
            <div>
              <label className="label-text">Payment Label</label>
              <select className="input-field" value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentEntry['methodLabel'])}>
                <option value="UPI (Demo)">UPI (Demo)</option>
                <option value="Cash (Demo)">Cash (Demo)</option>
                <option value="Card (Demo)">Card (Demo)</option>
                <option value="Bank Transfer (Demo)">Bank Transfer (Demo)</option>
              </select>
            </div>
            <div>
              <label className="label-text">Reference Note</label>
              <input className="input-field" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
            </div>
          </div>
        </Modal>
      )}

      {/* New Invoice Modal */}
      <InvoiceFormModal
        open={invModalOpen}
        onClose={() => setInvModalOpen(false)}
        prefillApptId={prefillApptId}
        prefillEncId={prefillEncId}
        onSubmit={(vals) => {
          const res = saveInvoice(vals);
          if (res.ok) {
            pushToast({ type: 'success', title: 'DEMO Invoice created', description: res.data?.invoiceNo });
            setInvModalOpen(false);
          } else {
            pushToast({ type: 'error', title: 'Validation error', description: res.error });
          }
        }}
      />

      {/* New Follow-up Modal */}
      <FollowUpFormModal
        open={fuModalOpen}
        onClose={() => setFuModalOpen(false)}
        onSubmit={(vals) => {
          const res = saveFollowUp(vals);
          if (res.ok) {
            pushToast({ type: 'success', title: 'Follow-up task added' });
            setFuModalOpen(false);
          } else {
            pushToast({ type: 'error', title: 'Validation error', description: res.error });
          }
        }}
      />
    </div>
  );
}

function InvoiceFormModal({
  open,
  onClose,
  prefillApptId,
  prefillEncId,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  prefillApptId?: string;
  prefillEncId?: string;
  onSubmit: (values: Omit<InvoiceRecord, 'id' | 'invoiceNo' | 'createdAt' | 'updatedAt' | 'payments'>) => void;
}) {
  const { db } = useClinicStore();
  const [animalId, setAnimalId] = useState('');
  const [dueDate, setDueDate] = useState(todayIsoDate());
  const [discountInr, setDiscountInr] = useState(0);
  const [status, setStatus] = useState<'Draft' | 'Posted'>('Posted');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([]);

  useEffect(() => {
    if (!open) return;
    const enc = prefillEncId ? db.encounters.find((e) => e.id === prefillEncId) : undefined;
    const appt = prefillApptId ? db.appointments.find((a) => a.id === prefillApptId) : undefined;
    setAnimalId(enc?.animalId ?? appt?.animalId ?? db.patients[0]?.id ?? '');
    setDueDate(todayIsoDate());
    setDiscountInr(0);
    setStatus('Posted');
    setNotes('Generated in local LEO VetClinic demo.');
    const defaultSrv = db.services[0];
    setLineItems(
      defaultSrv
        ? [
            {
              id: generateId('li'),
              serviceCode: defaultSrv.code,
              description: defaultSrv.name,
              category: defaultSrv.category,
              quantity: 1,
              unitPriceInr: defaultSrv.defaultPriceInr,
            },
          ]
        : [],
    );
  }, [open, prefillApptId, prefillEncId]);

  const selectedPet = db.patients.find((p) => p.id === animalId);
  const totals = computeInvoiceTotals({ lineItems, discountInr, payments: [] });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Demo Invoice (INR)"
      subtitle="Line items snapshot service prices at the moment of creation."
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              onSubmit({
                animalId,
                ownerId: selectedPet?.ownerId ?? '',
                appointmentId: prefillApptId,
                encounterId: prefillEncId,
                issuedDate: todayIsoDate(),
                dueDate,
                lineItems,
                discountInr: Number(discountInr),
                paymentLabel: 'Unpaid',
                status,
                notes,
              })
            }
          >
            Save Invoice ({formatInr(totals.netTotal)})
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="label-text">Animal Patient *</label>
            <select className="input-field" value={animalId} onChange={(e) => setAnimalId(e.target.value)}>
              {db.patients.map((p) => <option key={p.id} value={p.id}>{p.petName} ({p.animalId})</option>)}
            </select>
          </div>
          <div>
            <label className="label-text">Due Date</label>
            <input type="date" className="input-field" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <label className="label-text">Initial Status</label>
            <select className="input-field" value={status} onChange={(e) => setStatus(e.target.value as 'Draft' | 'Posted')}>
              <option value="Posted">Posted</option>
              <option value="Draft">Draft</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="label-text mb-0">Recorded Services</span>
            <button
              type="button"
              className="btn-secondary px-2 py-1 text-xs"
              onClick={() => {
                const srv = db.services[0];
                if (!srv) return;
                setLineItems((prev) => [
                  ...prev,
                  {
                    id: generateId('li'),
                    serviceCode: srv.code,
                    description: srv.name,
                    category: srv.category,
                    quantity: 1,
                    unitPriceInr: srv.defaultPriceInr,
                  },
                ]);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Service Line
            </button>
          </div>
          {lineItems.map((li, idx) => (
            <div key={li.id} className="grid grid-cols-12 items-center gap-2 rounded-lg border border-sage-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-800">
              <div className="col-span-5">
                <select
                  className="input-field py-1.5 text-xs"
                  value={li.serviceCode}
                  onChange={(e) => {
                    const srv = db.services.find((s) => s.code === e.target.value);
                    if (!srv) return;
                    setLineItems((prev) =>
                      prev.map((row, i) =>
                        i === idx
                          ? { ...row, serviceCode: srv.code, description: srv.name, category: srv.category, unitPriceInr: srv.defaultPriceInr }
                          : row,
                      ),
                    );
                  }}
                >
                  {db.services.map((s) => <option key={s.id} value={s.code}>{s.name} ({formatInr(s.defaultPriceInr)})</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <input
                  type="number"
                  min={1}
                  className="input-field py-1.5 text-xs"
                  value={li.quantity}
                  onChange={(e) => setLineItems((prev) => prev.map((row, i) => (i === idx ? { ...row, quantity: Number(e.target.value) } : row)))}
                />
              </div>
              <div className="col-span-3">
                <input
                  type="number"
                  min={0}
                  className="input-field py-1.5 text-xs"
                  value={li.unitPriceInr}
                  onChange={(e) => setLineItems((prev) => prev.map((row, i) => (i === idx ? { ...row, unitPriceInr: Number(e.target.value) } : row)))}
                />
              </div>
              <div className="col-span-2 text-right">
                <button
                  type="button"
                  onClick={() => setLineItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                  aria-label="Remove line item"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label-text">Discount (INR)</label>
            <input type="number" min={0} className="input-field" value={discountInr} onChange={(e) => setDiscountInr(Number(e.target.value))} />
          </div>
          <div className="flex flex-col justify-end rounded-lg bg-sage-50 px-4 py-2 text-right text-xs dark:bg-slate-800">
            <span>Subtotal: {formatInr(totals.subtotal)}</span>
            <span className="text-sm font-extrabold text-clinicblue-900 dark:text-white">Net Total: {formatInr(totals.netTotal)}</span>
          </div>
        </div>
        <div>
          <label className="label-text">Notes</label>
          <textarea className="input-field" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

function FollowUpFormModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: Omit<FollowUpTask, 'id' | 'refCode' | 'createdAt' | 'updatedAt'>) => void;
}) {
  const { db } = useClinicStore();
  const [animalId, setAnimalId] = useState(db.patients[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(todayIsoDate());
  const [channelLabel, setChannelLabel] = useState<FollowUpTask['channelLabel']>('Phone-Demo');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setAnimalId(db.patients[0]?.id ?? '');
    setTitle('');
    setDueDate(todayIsoDate());
    setChannelLabel('Phone-Demo');
    setNote('');
  }, [open]);

  const pet = db.patients.find((p) => p.id === animalId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New Follow-up Reminder Task"
      subtitle="Simulated contact reminder queue — no real messages are sent."
      size="sm"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              onSubmit({
                animalId,
                ownerId: pet?.ownerId ?? '',
                title,
                dueDate,
                channelLabel,
                status: 'Open',
                assignedStaffId: db.staff[0]?.id ?? 'st_rec1',
                note,
              })
            }
          >
            Add Task
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div>
          <label className="label-text">Animal Patient</label>
          <select className="input-field" value={animalId} onChange={(e) => setAnimalId(e.target.value)}>
            {db.patients.map((p) => <option key={p.id} value={p.id}>{p.petName} ({p.animalId})</option>)}
          </select>
        </div>
        <div>
          <label className="label-text">Task Title *</label>
          <input className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Confirm follow-up check-in" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-text">Due Date</label>
            <input type="date" className="input-field" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div>
            <label className="label-text">Channel (Demo)</label>
            <select className="input-field" value={channelLabel} onChange={(e) => setChannelLabel(e.target.value as FollowUpTask['channelLabel'])}>
              <option value="Phone-Demo">Phone-Demo</option>
              <option value="SMS-Demo">SMS-Demo</option>
              <option value="WhatsApp-Demo">WhatsApp-Demo</option>
              <option value="Email-Demo">Email-Demo</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label-text">Note</label>
          <textarea className="input-field" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useClinicStore } from '@/store/useClinicStore';
import { computeInvoiceTotals, deriveStockStatus, deriveVaccinationStatus } from '@/lib/businessRules';
import { exportTableToPdf, exportToCsv, exportToExcel } from '@/lib/exportUtils';
import { formatInr } from '@/lib/utils';
import { PageHeader } from '@/components/ui/EmptyState';
import { DemoBadge, StatusBadge } from '@/components/ui/Badges';

type ReportTab = 'billing' | 'workload' | 'vaccinations' | 'supplies';

export function ReportsPage() {
  const { db, pushToast } = useClinicStore();
  const [tab, setTab] = useState<ReportTab>('billing');

  const billingRows = useMemo(
    () =>
      db.invoices.map((inv) => {
        const t = computeInvoiceTotals(inv);
        const pet = db.patients.find((p) => p.id === inv.animalId);
        const owner = db.owners.find((o) => o.id === inv.ownerId);
        return {
          InvoiceNo: inv.invoiceNo,
          IssuedDate: inv.issuedDate,
          Pet: pet?.petName ?? '',
          Owner: owner?.ownerAlias ?? '',
          Status: inv.status,
          Subtotal: t.subtotal,
          Discount: t.discount,
          NetTotal: t.netTotal,
          Paid: t.paidTotal,
          Balance: t.balanceDue,
        };
      }),
    [db.invoices, db.patients, db.owners],
  );

  const billingTotals = useMemo(() => {
    const active = billingRows.filter((r) => r.Status !== 'Voided' && r.Status !== 'Reversed');
    return {
      net: active.reduce((s, r) => s + r.NetTotal, 0),
      paid: active.reduce((s, r) => s + r.Paid, 0),
      balance: active.reduce((s, r) => s + r.Balance, 0),
    };
  }, [billingRows]);

  const workloadRows = useMemo(() => {
    return db.staff.map((st) => {
      const appts = db.appointments.filter((a) => !a.archived && a.assignedStaffId === st.id);
      const encs = db.encounters.filter((e) => !e.archived && e.staffId === st.id);
      return {
        Staff: st.name,
        Designation: st.designation,
        Appointments: appts.length,
        Completed: appts.filter((a) => a.status === 'Completed').length,
        Encounters: encs.length,
      };
    });
  }, [db.staff, db.appointments, db.encounters]);

  const vacRows = useMemo(() => {
    return db.vaccinations
      .filter((v) => !v.archived)
      .map((v) => ({
        RefCode: v.refCode,
        Animal: db.patients.find((p) => p.id === v.animalId)?.petName ?? '',
        Label: v.vaccineLabel,
        RecordDate: v.administeredDate,
        ManualNextDate: v.manualNextDate ?? '—',
        Status: deriveVaccinationStatus(v, db.settings.vaccinationWarningDays),
      }));
  }, [db.vaccinations, db.patients, db.settings.vaccinationWarningDays]);

  const supplyRows = useMemo(() => {
    return db.supplies
      .filter((s) => !s.archived)
      .map((s) => ({
        ItemCode: s.itemCode,
        ItemName: s.itemName,
        Batch: s.batch,
        Qty: s.quantity,
        ReorderPoint: s.reorderPoint,
        ValuationINR: s.quantity * s.unitCostInr,
        Status: deriveStockStatus(s),
      }));
  }, [db.supplies]);

  const handleExport = (kind: 'csv' | 'xlsx' | 'pdf') => {
    const activeData: Record<string, string | number>[] =
      tab === 'billing' ? billingRows : tab === 'workload' ? workloadRows : tab === 'vaccinations' ? vacRows : supplyRows;
    const base = `leo-vetclinic-report-${tab}-demo`;
    if (kind === 'csv') {
      exportToCsv(`${base}.csv`, activeData);
      pushToast({ type: 'success', title: 'Report CSV downloaded' });
    } else if (kind === 'xlsx') {
      exportToExcel(`${base}.xlsx`, tab, activeData);
      pushToast({ type: 'success', title: 'Report Excel downloaded' });
    } else {
      const headers = Object.keys(activeData[0] ?? {});
      const rows = activeData.map((r) => headers.map((h) => String(r[h] ?? '')));
      exportTableToPdf({
        title: `Report — ${tab.toUpperCase()}`,
        subtitle: `Generated from local persisted DEMO store (${rows.length} rows)`,
        filename: `${base}.pdf`,
        headers,
        rows,
        settings: db.settings,
      });
      pushToast({ type: 'success', title: 'Report PDF downloaded' });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Computed directly from your persisted browser records. Exports match the active view exactly."
        badge={<DemoBadge label="INR Demo Totals" />}
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => handleExport('csv')}>
              <Download className="h-4 w-4" /> CSV
            </button>
            <button type="button" className="btn-secondary" onClick={() => handleExport('xlsx')}>
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </button>
            <button type="button" className="btn-secondary" onClick={() => handleExport('pdf')}>
              <FileText className="h-4 w-4" /> PDF
            </button>
            <button type="button" className="btn-primary no-print" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print
            </button>
          </>
        }
      />

      <div className="card-surface flex flex-wrap gap-1.5 p-2">
        {(
          [
            ['billing', 'Billing Summary (INR)'],
            ['workload', 'Staff Workload'],
            ['vaccinations', 'Vaccination Due Dates'],
            ['supplies', 'Supply Status & Value'],
          ] as [ReportTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${tab === key ? 'bg-clinicblue-900 text-white dark:bg-sage-600' : 'text-slate-600 hover:bg-sage-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'billing' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="card-surface p-4">
              <div className="text-xs font-bold uppercase text-slate-400">Net Billed (Active)</div>
              <div className="mt-1 text-2xl font-extrabold text-clinicblue-900 dark:text-white">{formatInr(billingTotals.net)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs font-bold uppercase text-slate-400">Collected (Local Demo)</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">{formatInr(billingTotals.paid)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-xs font-bold uppercase text-slate-400">Outstanding Balance</div>
              <div className="mt-1 text-2xl font-extrabold text-rose-600">{formatInr(billingTotals.balance)}</div>
            </div>
          </div>

          <div className="card-surface overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Animal</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3 text-right">Net Total</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
                {billingRows.map((r) => (
                  <tr key={r.InvoiceNo}>
                    <td className="px-4 py-3 font-mono font-semibold">{r.InvoiceNo}</td>
                    <td className="px-4 py-3">{r.IssuedDate}</td>
                    <td className="px-4 py-3 font-bold">{r.Pet}</td>
                    <td className="px-4 py-3">{r.Owner}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatInr(r.NetTotal)}</td>
                    <td className="px-4 py-3 text-right text-emerald-700">{formatInr(r.Paid)}</td>
                    <td className="px-4 py-3 text-right text-rose-600">{formatInr(r.Balance)}</td>
                    <td className="px-4 py-3"><StatusBadge status={r.Status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'workload' && (
        <div className="space-y-5">
          <div className="card-surface p-5">
            <h3 className="mb-3 text-sm font-bold text-clinicblue-900 dark:text-white">Appointments &amp; Encounters by Staff</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workloadRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8e4" />
                  <XAxis dataKey="Staff" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="Appointments" fill="#16324f" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Encounters" fill="#5d8666" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Staff</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3 text-right">Appointments</th>
                  <th className="px-4 py-3 text-right">Completed</th>
                  <th className="px-4 py-3 text-right">Encounters</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
                {workloadRows.map((r) => (
                  <tr key={r.Staff}>
                    <td className="px-4 py-3 font-bold">{r.Staff}</td>
                    <td className="px-4 py-3">{r.Designation}</td>
                    <td className="px-4 py-3 text-right">{r.Appointments}</td>
                    <td className="px-4 py-3 text-right">{r.Completed}</td>
                    <td className="px-4 py-3 text-right">{r.Encounters}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'vaccinations' && (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Ref ID</th>
                <th className="px-4 py-3">Animal</th>
                <th className="px-4 py-3">Label</th>
                <th className="px-4 py-3">Record Date</th>
                <th className="px-4 py-3">Manual Next Date</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
              {vacRows.map((r) => (
                <tr key={r.RefCode}>
                  <td className="px-4 py-3 font-mono font-semibold">{r.RefCode}</td>
                  <td className="px-4 py-3 font-bold">{r.Animal}</td>
                  <td className="px-4 py-3">{r.Label}</td>
                  <td className="px-4 py-3">{r.RecordDate}</td>
                  <td className="px-4 py-3">{r.ManualNextDate}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.Status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'supplies' && (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Item Code</th>
                <th className="px-4 py-3">Item Name</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Reorder</th>
                <th className="px-4 py-3 text-right">Value (INR)</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
              {supplyRows.map((r) => (
                <tr key={r.ItemCode}>
                  <td className="px-4 py-3 font-mono font-semibold">{r.ItemCode}</td>
                  <td className="px-4 py-3 font-bold">{r.ItemName}</td>
                  <td className="px-4 py-3 font-mono">{r.Batch}</td>
                  <td className="px-4 py-3 text-right">{r.Qty}</td>
                  <td className="px-4 py-3 text-right">{r.ReorderPoint}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatInr(r.ValuationINR)}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.Status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

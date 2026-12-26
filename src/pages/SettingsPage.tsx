import React, { useState, useRef } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  ShieldCheck,
  Building2,
  Database,
  History,
  Tag,
} from 'lucide-react';
import { useClinicStore } from '@/store/useClinicStore';
import { ROLE_LIST, hasPermission } from '@/config/permissions';
import type { ModuleKey } from '@/types/domain';
import { PageHeader } from '@/components/ui/EmptyState';
import { DemoBadge } from '@/components/ui/Badges';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { downloadTextFile, formatDateTimeDisplay, formatInr } from '@/lib/utils';

type SettingsTab = 'profile' | 'roles' | 'catalog' | 'data' | 'activity';

const MODULE_KEYS: ModuleKey[] = [
  'dashboard',
  'patients',
  'appointments',
  'encounters',
  'vaccinations',
  'supplies',
  'billing',
  'reports',
  'settings',
];

export function SettingsPage() {
  const { db, updateSettings, setActiveRole, importBackupJson, resetDemoData, pushToast } = useClinicStore();
  const canConfigure = hasPermission(db.activeRoleId, 'settings', 'configure');

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [form, setForm] = useState(db.settings);
  const [resetOpen, setResetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveProfile = () => {
    updateSettings(form);
    pushToast({ type: 'success', title: 'Settings saved', description: 'Persisted to local browser storage.' });
  };

  const handleExportBackup = () => {
    const json = JSON.stringify(db, null, 2);
    downloadTextFile('leo-vetclinic-backup-demo.json', json, 'application/json');
    pushToast({ type: 'success', title: 'JSON Backup downloaded' });
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackupJson(String(reader.result ?? ''));
      if (res.ok) {
        pushToast({ type: 'success', title: 'Backup restored', description: 'Validated schema and foreign keys successfully.' });
      } else {
        pushToast({ type: 'error', title: 'Restore rejected (data preserved)', description: res.error });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clinic Settings & Data Management"
        subtitle="Configure clinic profile, numbering prefixes, demo role matrix, backups, and audit history."
        badge={<DemoBadge label="Local Storage Only" />}
      />

      <div className="card-surface flex flex-wrap gap-1.5 p-2">
        {(
          [
            ['profile', 'Clinic Profile & Rules', Building2],
            ['roles', 'Demo Roles Matrix', ShieldCheck],
            ['catalog', 'Services & Prices (INR)', Tag],
            ['data', 'Backup & Reset', Database],
            ['activity', 'Activity History', History],
          ] as [SettingsTab, string, React.ComponentType<{ className?: string }>][]
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${tab === key ? 'bg-clinicblue-900 text-white dark:bg-sage-600' : 'text-slate-600 hover:bg-sage-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <div className="card-surface space-y-5 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label-text">Clinic Name</label>
              <input className="input-field" value={form.clinicName} onChange={(e) => setForm({ ...form, clinicName: e.target.value })} disabled={!canConfigure} />
            </div>
            <div>
              <label className="label-text">Subtitle</label>
              <input className="input-field" value={form.legalSubtitle} onChange={(e) => setForm({ ...form, legalSubtitle: e.target.value })} disabled={!canConfigure} />
            </div>
            <div>
              <label className="label-text">Phone (Demo)</label>
              <input className="input-field" value={form.phoneDemo} onChange={(e) => setForm({ ...form, phoneDemo: e.target.value })} disabled={!canConfigure} />
            </div>
            <div className="sm:col-span-2">
              <label className="label-text">Address (Fictional)</label>
              <input className="input-field" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} disabled={!canConfigure} />
            </div>
            <div>
              <label className="label-text">City / State</label>
              <input className="input-field" value={form.cityState} onChange={(e) => setForm({ ...form, cityState: e.target.value })} disabled={!canConfigure} />
            </div>
            <div>
              <label className="label-text">Default Slot (minutes)</label>
              <input type="number" min={10} max={120} className="input-field" value={form.defaultSlotMinutes} onChange={(e) => setForm({ ...form, defaultSlotMinutes: Number(e.target.value) })} disabled={!canConfigure} />
            </div>
            <div>
              <label className="label-text">Vaccination Warning (days)</label>
              <input type="number" min={1} max={90} className="input-field" value={form.vaccinationWarningDays} onChange={(e) => setForm({ ...form, vaccinationWarningDays: Number(e.target.value) })} disabled={!canConfigure} />
            </div>
            <div>
              <label className="label-text">Date Display Format</label>
              <select className="input-field" value={form.dateFormat} onChange={(e) => setForm({ ...form, dateFormat: e.target.value as typeof form.dateFormat })} disabled={!canConfigure}>
                <option value="dd MMM yyyy">26 Dec 2026</option>
                <option value="yyyy-MM-dd">2026-12-26</option>
                <option value="dd/MM/yyyy">26/12/2026</option>
              </select>
            </div>
            <div>
              <label className="label-text">Invoice Prefix</label>
              <input className="input-field" value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })} disabled={!canConfigure} />
            </div>
            <div>
              <label className="label-text">Appointment Prefix</label>
              <input className="input-field" value={form.appointmentPrefix} onChange={(e) => setForm({ ...form, appointmentPrefix: e.target.value.toUpperCase() })} disabled={!canConfigure} />
            </div>
            <div>
              <label className="label-text">Appearance Theme</label>
              <select className="input-field" value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value as 'light' | 'dark' })}>
                <option value="light">Light (Soft Sage &amp; Warm White)</option>
                <option value="dark">Dark Mode</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="label-text">Printable Footer Note (DEMO Disclaimer)</label>
              <textarea className="input-field" rows={2} value={form.printFooterNote} onChange={(e) => setForm({ ...form, printFooterNote: e.target.value })} disabled={!canConfigure} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sage-200 pt-4 dark:border-slate-800">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={form.allowOverlapOverride}
                onChange={(e) => setForm({ ...form, allowOverlapOverride: e.target.checked })}
                disabled={!canConfigure}
                className="rounded border-sage-300"
              />
              Allow manual staff schedule overlap override
            </label>
            <button type="button" className="btn-primary" onClick={handleSaveProfile} disabled={!canConfigure}>
              <Save className="h-4 w-4" /> Save Configuration
            </button>
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <strong>Simulated Controls Only:</strong> Role switching controls frontend UI visibility and actions for demonstration purposes. This is not production authentication or security.
          </div>
          <div className="card-surface overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Role</th>
                  {MODULE_KEYS.map((m) => (
                    <th key={m} className="px-2 py-3 text-center capitalize">{m}</th>
                  ))}
                  <th className="px-4 py-3 text-right">Switch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
                {ROLE_LIST.map((r) => (
                  <tr key={r.id} className={db.activeRoleId === r.id ? 'bg-sage-50/80 dark:bg-slate-800/60' : ''}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-clinicblue-900 dark:text-white">{r.shortLabel}</div>
                      <div className="text-[10.5px] text-slate-500">{r.description}</div>
                    </td>
                    {MODULE_KEYS.map((m) => {
                      const acts = r.permissions[m] ?? [];
                      return (
                        <td key={m} className="px-2 py-3 text-center text-[10px] text-slate-500">
                          {acts.length === 0 ? '—' : acts.map((a) => a[0].toUpperCase()).join('')}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setActiveRole(r.id)}
                        className={db.activeRoleId === r.id ? 'btn-sage px-2.5 py-1 text-xs' : 'btn-secondary px-2.5 py-1 text-xs'}
                      >
                        {db.activeRoleId === r.id ? 'Active' : 'Use Role'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500">
            Legend: R = Read, C = Create, U = Update, A = Archive/Approve, E = Export, C = Configure.
          </p>
        </div>
      )}

      {tab === 'catalog' && (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Service Name (Demo)</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Unit</th>
                <th className="px-4 py-3 text-right">Default Price (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
              {db.services.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono font-semibold">{s.code}</td>
                  <td className="px-4 py-3 font-bold">{s.name}</td>
                  <td className="px-4 py-3">{s.category}</td>
                  <td className="px-4 py-3">{s.unit}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatInr(s.defaultPriceInr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="card-surface flex flex-col justify-between p-5">
            <div>
              <h3 className="text-sm font-bold text-clinicblue-900 dark:text-white">Export JSON Backup</h3>
              <p className="mt-1 text-xs text-slate-500">
                Download a complete validated snapshot of all local owners, patients, appointments, encounters, vaccinations, supplies, invoices, and settings.
              </p>
            </div>
            <button type="button" className="btn-primary mt-4 w-full" onClick={handleExportBackup}>
              <Download className="h-4 w-4" /> Download Backup (.json)
            </button>
          </div>

          <div className="card-surface flex flex-col justify-between p-5">
            <div>
              <h3 className="text-sm font-bold text-clinicblue-900 dark:text-white">Restore from Backup</h3>
              <p className="mt-1 text-xs text-slate-500">
                Validates schema and foreign-key integrity before applying. Invalid files are rejected without modifying current data.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                handleImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button type="button" className="btn-secondary mt-4 w-full" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4 w-4" /> Upload Backup (.json)
            </button>
          </div>

          <div className="card-surface flex flex-col justify-between border-rose-200 p-5 dark:border-rose-900/50">
            <div>
              <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">Reset Demo Data</h3>
              <p className="mt-1 text-xs text-slate-500">
                Clears all edits made in this browser and restores the original synthetic Tamil Nadu / INR seed dataset.
              </p>
            </div>
            <button type="button" className="btn-danger mt-4 w-full" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-4 w-4" /> Reset to Initial Demo Data
            </button>
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-bold uppercase dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Module</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 dark:divide-slate-800">
              {db.activityLog.map((act) => (
                <tr key={act.id}>
                  <td className="px-4 py-2.5 text-slate-500">{formatDateTimeDisplay(act.timestamp)}</td>
                  <td className="px-4 py-2.5 font-semibold">{act.actorName}</td>
                  <td className="px-4 py-2.5 capitalize">{act.module}</td>
                  <td className="px-4 py-2.5">{act.action}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{act.entityRef}</td>
                  <td className="px-4 py-2.5">{act.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={resetDemoData}
        title="Reset all demo data?"
        message="This will permanently erase any changes saved in your browser storage and restore the initial synthetic LEO VetClinic dataset."
        confirmLabel="Yes, Reset Demo Data"
        danger
      />
    </div>
  );
}

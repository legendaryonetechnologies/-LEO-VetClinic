import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BusinessSettings, InvoiceRecord, AnimalPatient, OwnerProfile } from '@/types/domain';
import { computeInvoiceTotals } from './businessRules';
import { downloadTextFile, formatDateDisplay, formatInr } from './utils';

export function exportToCsv<T extends Record<string, string | number | boolean | undefined | null>>(
  filename: string,
  rows: T[],
): void {
  if (rows.length === 0) {
    downloadTextFile(filename, '', 'text/csv;charset=utf-8;');
    return;
  }
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escape).join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ].join('\n');
  downloadTextFile(filename.endsWith('.csv') ? filename : `${filename}.csv`, csv, 'text/csv;charset=utf-8;');
}

export function exportToExcel<T extends Record<string, unknown>>(
  filename: string,
  sheetName: string,
  rows: T[],
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportTableToPdf(params: {
  title: string;
  subtitle?: string;
  filename: string;
  headers: string[];
  rows: (string | number)[][];
  settings: BusinessSettings;
}): void {
  const { title, subtitle, filename, headers, rows, settings } = params;
  const doc = new jsPDF({ orientation: rows[0]?.length > 6 ? 'landscape' : 'portrait' });

  doc.setFontSize(14);
  doc.setTextColor(22, 50, 79);
  doc.text(`${settings.clinicName} — ${title}`, 14, 16);

  doc.setFontSize(9);
  doc.setTextColor(93, 134, 102);
  doc.text('DEMO DOCUMENT — Synthetic administrative data only', 14, 22);

  if (subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(80, 90, 100);
    doc.text(subtitle, 14, 27);
  }

  autoTable(doc, {
    startY: subtitle ? 32 : 27,
    head: [headers],
    body: rows,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [22, 50, 79], textColor: 255 },
    alternateRowStyles: { fillColor: [244, 248, 245] },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(120);
    const footer = settings.showPoweredBy
      ? `${settings.printFooterNote} | Powered by Legendary One`
      : settings.printFooterNote;
    doc.text(footer, 14, doc.internal.pageSize.height - 8, {
      maxWidth: doc.internal.pageSize.width - 28,
    });
  }

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function exportInvoiceToPdf(params: {
  invoice: InvoiceRecord;
  patient?: AnimalPatient;
  owner?: OwnerProfile;
  settings: BusinessSettings;
}): void {
  const { invoice, patient, owner, settings } = params;
  const doc = new jsPDF();
  const totals = computeInvoiceTotals(invoice);

  // Header band
  doc.setFillColor(22, 50, 79);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(settings.clinicName, 14, 15);
  doc.setFontSize(9);
  doc.text(`${settings.legalSubtitle} • ${settings.cityState}`, 14, 22);

  doc.setFontSize(13);
  doc.text('DEMO INVOICE', 196, 15, { align: 'right' });
  doc.setFontSize(9);
  doc.text(`${invoice.invoiceNo} (${invoice.status})`, 196, 22, { align: 'right' });

  // Watermark notice
  doc.setTextColor(160, 40, 40);
  doc.setFontSize(8.5);
  doc.text('DEMO RECORD — NOT A TAX INVOICE, PRESCRIPTION, OR OFFICIAL FINANCIAL RECEIPT', 14, 38);

  // Metadata
  doc.setTextColor(22, 50, 79);
  doc.setFontSize(10);
  doc.text('Owner / Account:', 14, 48);
  doc.setFontSize(9.5);
  doc.setTextColor(50);
  doc.text(owner?.ownerAlias ?? 'Unknown Owner', 14, 54);
  doc.text(owner?.locality ?? '', 14, 59);
  doc.text(`Animal: ${patient ? `${patient.petName} (${patient.animalId}) — ${patient.species}` : '—'}`, 14, 65);

  doc.setTextColor(22, 50, 79);
  doc.setFontSize(10);
  doc.text('Invoice Details:', 130, 48);
  doc.setTextColor(50);
  doc.setFontSize(9.5);
  doc.text(`Issued: ${formatDateDisplay(invoice.issuedDate, settings.dateFormat)}`, 130, 54);
  doc.text(`Due: ${formatDateDisplay(invoice.dueDate, settings.dateFormat)}`, 130, 59);
  doc.text(`Payment Label: ${invoice.paymentLabel}`, 130, 65);

  autoTable(doc, {
    startY: 74,
    head: [['Code', 'Description', 'Qty', 'Unit Price (INR)', 'Amount (INR)']],
    body: invoice.lineItems.map((li) => [
      li.serviceCode,
      li.description,
      li.quantity,
      formatInr(li.unitPriceInr),
      formatInr(li.quantity * li.unitPriceInr),
    ]),
    headStyles: { fillColor: [93, 134, 102], textColor: 255 },
    styles: { fontSize: 9 },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  doc.setFontSize(10);
  doc.setTextColor(22, 50, 79);
  doc.text(`Subtotal: ${formatInr(totals.subtotal)}`, 196, finalY + 10, { align: 'right' });
  doc.text(`Discount: -${formatInr(totals.discount)}`, 196, finalY + 16, { align: 'right' });
  doc.setFontSize(11);
  doc.text(`Net Total: ${formatInr(totals.netTotal)}`, 196, finalY + 23, { align: 'right' });
  doc.setFontSize(9.5);
  doc.text(`Paid (Local Demo): ${formatInr(totals.paidTotal)}`, 196, finalY + 30, { align: 'right' });
  doc.text(`Balance Due: ${formatInr(totals.balanceDue)}`, 196, finalY + 36, { align: 'right' });

  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text(
    `${settings.printFooterNote}${settings.showPoweredBy ? ' | Powered by Legendary One' : ''}`,
    14,
    284,
    { maxWidth: 182 },
  );

  doc.save(`${invoice.invoiceNo}-DEMO.pdf`);
}

// ---------------------------------------------------------------------------
// INVOICE — build a printable HTML invoice + a shareable text version, and the
// actions to PRINT (system dialog → can Save as PDF) and SHARE (e.g. WhatsApp).
// ---------------------------------------------------------------------------
import RNPrint from 'react-native-print';
import Share from 'react-native-share';
import type { Bill, BillItem } from '../types/models';
import { formatCurrency, formatDateTime } from './format';
import { APP_NAME } from '../config/constants';

// A clean printable invoice as HTML.
export function buildInvoiceHtml(bill: Bill, items: BillItem[]): string {
  const rows = items
    .map(
      it => `
      <tr>
        <td>${escapeHtml(it.item_name)}</td>
        <td class="num">${it.qty}</td>
        <td class="num">${formatCurrency(it.rate)}</td>
        <td class="num">${formatCurrency(it.total)}</td>
      </tr>`,
    )
    .join('');

  return `
  <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <style>
        body { font-family: -apple-system, Roboto, Arial, sans-serif; color: #111827; padding: 24px; }
        h1 { margin: 0; font-size: 24px; }
        .muted { color: #6B7280; }
        .head { display: flex; justify-content: space-between; align-items: flex-start; }
        table { width: 100%; border-collapse: collapse; margin-top: 24px; }
        th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #E5E7EB; }
        th { background: #F3F4F6; }
        .num { text-align: right; }
        .total { margin-top: 16px; text-align: right; font-size: 18px; font-weight: 800; }
      </style>
    </head>
    <body>
      <div class="head">
        <div>
          <h1>${escapeHtml(APP_NAME)}</h1>
          <div class="muted">Invoice</div>
        </div>
        <div style="text-align:right">
          <div><strong>${escapeHtml(bill.bill_number)}</strong></div>
          <div class="muted">${escapeHtml(formatDateTime(bill.created_at))}</div>
        </div>
      </div>
      <div style="margin-top:16px"><strong>Billed to:</strong> ${escapeHtml(bill.customer_name)}</div>
      <table>
        <thead>
          <tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Total</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="total">Grand Total: ${formatCurrency(bill.total_amount)}</div>
    </body>
  </html>`;
}

// A plain-text version for sharing as a message (WhatsApp, SMS, etc.).
export function buildInvoiceText(bill: Bill, items: BillItem[]): string {
  const lines = items.map(
    it => `• ${it.item_name}  —  ${it.qty} x ${formatCurrency(it.rate)} = ${formatCurrency(it.total)}`,
  );
  return [
    `${APP_NAME} — Invoice ${bill.bill_number}`,
    formatDateTime(bill.created_at),
    `Customer: ${bill.customer_name}`,
    '',
    ...lines,
    '',
    `Grand Total: ${formatCurrency(bill.total_amount)}`,
  ].join('\n');
}

// Open the system print dialog (the user can print or "Save as PDF").
export async function printInvoice(bill: Bill, items: BillItem[]): Promise<void> {
  await RNPrint.print({ html: buildInvoiceHtml(bill, items) });
}

// Open the share sheet with the invoice text (send to WhatsApp, etc.).
export async function shareInvoice(bill: Bill, items: BillItem[]): Promise<void> {
  await Share.open({
    title: `Invoice ${bill.bill_number}`,
    message: buildInvoiceText(bill, items),
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

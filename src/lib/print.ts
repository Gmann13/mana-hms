/**
 * Print a small HTML document (receipt, prescription, consent).
 * Phones/tablets: the system print sheet, which also offers "Save as PDF" / share.
 * Web: a hidden iframe, so only the document prints, not the whole app.
 */
import * as Print from 'expo-print';
import { Platform } from 'react-native';

import { HOSPITAL } from '@/data/master';

export async function printHtml(html: string) {
  if (Platform.OS !== 'web') {
    await Print.printAsync({ html });
    return;
  }
  const frame = document.createElement('iframe');
  frame.style.position = 'fixed';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  document.body.appendChild(frame);
  const doc = frame.contentWindow!.document;
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    frame.contentWindow!.focus();
    frame.contentWindow!.print();
    setTimeout(() => frame.remove(), 1000);
  }, 250);
}

export const esc = (s?: string) =>
  (s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Shared letterhead + styles for printed documents. */
export function printPage(title: string, body: string) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
  body { font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; color: #0f172a; margin: 32px; font-size: 13px; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0F766E; padding-bottom: 10px; margin-bottom: 18px; }
  .head h1 { margin: 0; font-size: 20px; color: #0F766E; }
  .muted { color: #64748b; }
  h2 { font-size: 16px; margin: 0 0 12px; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0; }
  th, td { text-align: left; padding: 7px 6px; border-bottom: 1px solid #e2e8f0; }
  th { font-size: 11px; text-transform: uppercase; color: #64748b; }
  .r { text-align: right; }
  .total td { font-weight: 700; border-top: 2px solid #0f172a; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; margin-bottom: 14px; }
  .sign { margin-top: 48px; display: flex; justify-content: space-between; }
</style></head><body>
<div class="head"><div><h1>${esc(HOSPITAL.name)}</h1><div class="muted">${esc(HOSPITAL.tagline)}</div></div>
<div class="muted">${new Date().toLocaleString('en-IN')}</div></div>
${body}
</body></html>`;
}

/**
 * A small .xlsx writer: typed cells, several sheets, frozen and filterable headers.
 * Real Excel cells rather than CSV, because Excel drops the leading zero from
 * CSV patient IDs (0101202701) and runs CSV text starting with "=" as a formula.
 */
import { toDate } from './format';

export type CellKind = 'text' | 'number' | 'money' | 'date' | 'datetime';
export type Cell = string | number | undefined;
export interface Sheet {
  name: string;
  cols: { label: string; kind?: CellKind }[];
  rows: Cell[][];
}

// Indexes into cellXfs in STYLES below.
const STYLE: Record<CellKind | 'head', number> = { text: 0, head: 1, number: 0, money: 2, date: 3, datetime: 4 };
const NS = 'http://schemas.openxmlformats.org';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const STYLES = `${XML}<styleSheet xmlns="${NS}/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;₹&quot;#,##0"/><numFmt numFmtId="165" formatCode="dd\\ mmm\\ yyyy"/><numFmt numFmtId="166" formatCode="dd\\ mmm\\ yyyy\\ hh:mm"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill></fills>
<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="5"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="166" applyNumberFormat="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const escXml = (s: string) =>
  s
    // Control characters are not allowed in XML and would make Excel reject the file.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const colName = (i: number): string => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));

/** Excel stores dates as days since 1899-12-30, in local time. */
function serial(iso: string, withTime: boolean) {
  const d = toDate(iso);
  const ms = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), withTime ? d.getHours() : 0, withTime ? d.getMinutes() : 0);
  return ms / 86400000 + 25569;
}

function cellXml(v: Cell, kind: CellKind, ref: string) {
  if (v === undefined || v === '') return '';
  if ((kind === 'date' || kind === 'datetime') && typeof v === 'string') {
    const n = serial(v, kind === 'datetime');
    if (Number.isFinite(n)) return `<c r="${ref}" s="${STYLE[kind]}"><v>${n}</v></c>`;
  }
  if (typeof v === 'number') return `<c r="${ref}" s="${STYLE[kind]}"><v>${v}</v></c>`;
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escXml(v)}</t></is></c>`;
}

function sheetXml({ cols, rows }: Sheet) {
  const width = (i: number) => {
    const kind = cols[i].kind;
    if (kind === 'datetime') return 19;
    if (kind === 'date') return 14;
    const longest = rows.slice(0, 200).reduce((m, r) => Math.max(m, String(r[i] ?? '').length), cols[i].label.length + 3);
    return Math.min(45, longest + 2);
  };
  const last = `${colName(cols.length - 1)}${rows.length + 1}`;
  const head = cols.map((c, i) => `<c r="${colName(i)}1" s="${STYLE.head}" t="inlineStr"><is><t>${escXml(c.label)}</t></is></c>`).join('');
  const body = rows
    .map((r, j) => `<row r="${j + 2}">${r.map((v, i) => cellXml(v, cols[i].kind ?? 'text', `${colName(i)}${j + 2}`)).join('')}</row>`)
    .join('');
  return `${XML}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols
    .map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${width(i)}" customWidth="1"/>`)
    .join('')}</cols><sheetData><row r="1">${head}</row>${body}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`;
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** Zip without compression, which is all an .xlsx needs. */
function zip(files: [string, string][]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const record = (sig: number, fields: [number, 2 | 4][], name: Uint8Array) => {
    const buf = new Uint8Array(4 + fields.reduce((s, f) => s + f[1], 0) + name.length);
    const view = new DataView(buf.buffer);
    view.setUint32(0, sig, true);
    let at = 4;
    fields.forEach(([v, size]) => {
      if (size === 2) view.setUint16(at, v, true);
      else view.setUint32(at, v, true);
      at += size;
    });
    buf.set(name, at);
    return buf;
  };
  files.forEach(([path, text]) => {
    const name = enc.encode(path);
    const data = enc.encode(text);
    // version, UTF-8 flag, stored, time, date (1 Jan 1980), crc, sizes, name length, extra length
    const common: [number, 2 | 4][] = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]];
    const local = record(0x04034b50, common, name);
    central.push(record(0x02014b50, [[20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]], name));
    parts.push(local, data);
    offset += local.length + data.length;
  });
  const size = central.reduce((s, c) => s + c.length, 0);
  const end = record(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [offset, 4], [0, 2]], new Uint8Array(0));
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let at = 0;
  all.forEach((p) => {
    out.set(p, at);
    at += p.length;
  });
  return out;
}

export function buildXlsx(sheets: Sheet[]) {
  const names = sheets.map((s) => escXml(s.name.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31)));
  const rel = `${NS}/officeDocument/2006/relationships`;
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    [
      '[Content_Types].xml',
      `${XML}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/>${sheets
        .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}.worksheet+xml"/>`)
        .join('')}</Types>`,
    ],
    ['_rels/.rels', `${XML}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    [
      'xl/workbook.xml',
      `${XML}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${names.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `${XML}<Relationships xmlns="${NS}/package/2006/relationships">${sheets
        .map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
        .join('')}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', STYLES],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ]);
}

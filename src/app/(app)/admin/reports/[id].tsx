import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { DateField } from '@/components/pickers';
import { Button, Card, Chip, ChipSelect, Empty, FieldRow, Row, Screen, SearchBox, T } from '@/components/ui';
import { DEPARTMENTS, deptById } from '@/data/master';
import type { DepartmentId } from '@/data/types';
import { useLogView } from '@/lib/accessLog';
import { ADMIN_REPORTS, ALL_TIME, presetRange, PRESETS, type Preset, type ReportDef, type ReportTable } from '@/lib/adminReports';
import { saveXlsx } from '@/lib/download';
import { dayKey, fmtDate, fmtDateTime, fmtMoney } from '@/lib/format';
import { esc, printHtml, printPage } from '@/lib/print';
import { C } from '@/lib/theme';
import { buildXlsx, type Cell, type CellKind } from '@/lib/xlsx';
import { useMe, useStore } from '@/store';

const PREVIEW_ROWS = 25;
const NUMERIC: (CellKind | undefined)[] = ['number', 'money'];

const show = (v: Cell, kind?: CellKind) => {
  if (v === undefined || v === '') return '—';
  if (kind === 'money' && typeof v === 'number') return fmtMoney(v);
  if (kind === 'date' && typeof v === 'string') return fmtDate(v);
  if (kind === 'datetime' && typeof v === 'string') return fmtDateTime(v);
  return String(v);
};

/** The columns shown in the preview and PDF, with their position in each row. */
const mainCols = (t: ReportTable) => t.cols.map((col, i) => ({ ...col, i })).filter((col) => !col.excelOnly);

export default function AdminReport() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe()!;
  const def = ADMIN_REPORTS.find((r) => r.id === id);
  if (me.role !== 'admin') return <Empty icon="lock-closed-outline" title="Admins only" />;
  if (!def) return <Empty title="Report not found" />;
  return <ReportView key={def.id} def={def} adminName={me.name} />;
}

function ReportView({ def, adminName }: { def: ReportDef; adminName: string }) {
  const data = useStore();
  const [preset, setPreset] = useState<Preset>('30');
  const [custom, setCustom] = useState(() => presetRange('30'));
  const [dept, setDept] = useState<DepartmentId | 'all'>('all');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState(0);
  const [busy, setBusy] = useState(false);

  const { from, to } = def.period === 'now' ? ALL_TIME : preset === 'custom' ? custom : presetRange(preset);
  const badRange = from > to;
  const query = q.trim();
  const result = useMemo(() => def.build(data, { from, to, dept, q: query.toLowerCase() }), [def, data, from, to, dept, query]);
  useLogView({ kind: 'Report', recordId: def.title });

  const today = dayKey(new Date());
  const period = def.period === 'now' ? `As of ${fmtDate(today)}` : from === ALL_TIME.from ? 'All time' : from === to ? fmtDate(from) : `${fmtDate(from)} – ${fmtDate(to)}`;
  const scope = def.byDept ? (dept === 'all' ? 'All departments' : deptById(dept).name) : '';
  const filters = [period, scope, query && `Search: ${query}`].filter(Boolean).join(' · ');
  const log = (action: 'print' | 'download') => data.logAccess({ action, kind: 'Report', recordId: def.title, detail: filters });
  const fileName = [
    def.id,
    def.byDept && dept !== 'all' && dept,
    def.period === 'now' ? today : from === ALL_TIME.from ? `all-to-${today}` : from === to ? from : `${from}-to-${to}`,
  ].filter(Boolean).join('_');
  const empty = result.tables.every((t) => t.rows.length === 0);
  const disabled = badRange || empty || busy;

  const excel = async () => {
    setBusy(true);
    try {
      const about: Cell[][] = [
        ['Report', def.title],
        ['Period', period],
        ...(scope ? [['Department', scope]] : []),
        ...(query ? [['Search', query]] : []),
        ['Generated', `${fmtDateTime(new Date().toISOString())} by ${adminName}`],
        ...result.stats.map((s) => [s.label, s.money ? fmtMoney(s.value) : s.value]),
        ...(def.note ? [['Note', def.note]] : []),
      ];
      await saveXlsx(`${fileName}.xlsx`, buildXlsx([...result.tables, { name: 'About', cols: [{ label: 'Detail' }, { label: 'Value' }], rows: about }]));
      log('download');
      data.showToast('Report ready');
    } catch {
      data.showToast('Could not create the file. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const pdf = () => {
    log('print');
    return printHtml(
      printPage(
        fileName,
        `<style>@page { size: A4 landscape; margin: 10mm; } body { margin: 0; font-size: 11px; } th, td { padding: 5px 4px; } tr { break-inside: avoid; } h2 { margin-top: 14px; }</style>
<h2>${esc(def.title)}</h2><p class="muted">${esc(filters)}</p>
<p>${result.stats.map((s) => `${esc(s.label)}: <b>${s.money ? fmtMoney(s.value) : s.value}</b>`).join(' &nbsp;·&nbsp; ')}</p>
${result.tables
  .map((t) => {
    const cols = mainCols(t);
    const cls = (k?: CellKind) => (NUMERIC.includes(k) ? ' class="r"' : '');
    return `<h2>${esc(t.name)} (${t.rows.length})</h2><table><thead><tr>${cols.map((col) => `<th${cls(col.kind)}>${esc(col.label)}</th>`).join('')}</tr></thead><tbody>${t.rows
      .map((r) => `<tr>${cols.map((col) => `<td${cls(col.kind)}>${esc(show(r[col.i], col.kind))}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>`;
  })
  .join('')}${def.note ? `<p class="muted">${esc(def.note)}</p>` : ''}`,
      ),
    );
  };

  const table = result.tables[tab];
  const hidden = result.tables.some((t) => t.cols.some((col) => col.excelOnly));

  return (
    <Screen>
      <Stack.Screen options={{ title: def.title }} />
      <Card style={{ gap: 12 }}>
        <T variant="muted">{def.text}</T>
        {def.period === 'range' && (
          <ChipSelect label="Period" options={PRESETS.filter((p) => !p.future || def.future)} value={preset} onChange={setPreset} />
        )}
        {def.period === 'range' && preset === 'custom' && (
          <FieldRow>
            <DateField label="From" value={custom.from} onChange={(d) => d && setCustom({ ...custom, from: d })} />
            <DateField label="To" value={custom.to} onChange={(d) => d && setCustom({ ...custom, to: d })} />
          </FieldRow>
        )}
        {badRange && <T style={{ color: C.danger }}>“From” must be on or before “To”.</T>}
        {def.byDept && (
          <ChipSelect label="Department" options={[{ value: 'all', label: 'All' }, ...DEPARTMENTS.map((d) => ({ value: d.id, label: d.short }))]} value={dept} onChange={setDept} />
        )}
        {def.search && <SearchBox value={q} onChangeText={setQ} placeholder={def.search} />}
        <Row wrap gap={10} style={{ justifyContent: 'space-between' }}>
          <T style={{ fontWeight: '600' }}>{period}</T>
          <Row gap={8} wrap>
            <Button icon="print" variant="secondary" title="Print / PDF" disabled={disabled} onPress={pdf} />
            <Button icon="download" title="Download Excel" disabled={disabled} onPress={excel} />
          </Row>
        </Row>
      </Card>

      <Row wrap gap={10} style={{ alignItems: 'stretch' }}>
        {result.stats.map((s) => (
          <Card key={s.label} style={{ flexGrow: 1, flexBasis: 140, paddingVertical: 12 }}>
            <T style={{ fontSize: 22, fontWeight: '700' }}>{s.money ? fmtMoney(s.value) : s.value.toLocaleString('en-IN')}</T>
            <T variant="muted">{s.label}</T>
          </Card>
        ))}
      </Row>

      <Card style={{ gap: 10 }}>
        {result.tables.length > 1 && (
          <Row wrap gap={6}>
            {result.tables.map((t, i) => (
              <Chip key={t.name} label={`${t.name} (${t.rows.length})`} selected={tab === i} onPress={() => setTab(i)} />
            ))}
          </Row>
        )}
        {table.rows.length === 0 ? <Empty title="Nothing to show" text="No records match these filters." /> : <Preview table={table} />}
        {table.rows.length > PREVIEW_ROWS && (
          <T variant="small">
            Showing the first {PREVIEW_ROWS} of {table.rows.length} rows. The downloads include all of them.
          </T>
        )}
        {hidden && <T variant="small">Excel has more columns than this preview and the PDF.</T>}
        {def.note && <T variant="small">{def.note}</T>}
      </Card>
    </Screen>
  );
}

/** Column-wise layout, so widths follow the content and wide tables scroll sideways. */
function Preview({ table }: { table: ReportTable }) {
  const rows = table.rows.slice(0, PREVIEW_ROWS);
  return (
    <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
      {mainCols(table).map((col) => {
        const align = NUMERIC.includes(col.kind) ? 'right' : 'left';
        return (
          <View key={col.label} style={{ flexGrow: 1, maxWidth: 280 }}>
            <View style={{ backgroundColor: '#F8FAFC', height: 36, justifyContent: 'center', paddingHorizontal: 10 }}>
              <T variant="label" numberOfLines={1} style={{ textAlign: align }}>{col.label}</T>
            </View>
            {rows.map((r, j) => (
              <View key={j} style={{ height: 36, justifyContent: 'center', paddingHorizontal: 10, borderTopWidth: 1, borderColor: C.border }}>
                <T numberOfLines={1} style={{ fontSize: 13.5, textAlign: align, fontVariant: ['tabular-nums'] }}>{show(r[col.i], col.kind)}</T>
              </View>
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
}

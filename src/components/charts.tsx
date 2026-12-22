/**
 * Small, dependency-free charts. All single-series in the brand teal (no legend
 * needed), thin marks with 4px rounded data-ends, 2px gaps, recessive axis, a
 * hover/tap readout, and a table view for accessibility.
 */
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { C } from '@/lib/theme';
import { Card, Chip, Row, T } from './ui';

export interface Datum {
  label: string;
  value: number;
  /** Optional longer label for the readout, e.g. a full date. */
  full?: string;
}

const MARK = C.primary;
const MARK_HOVER = C.primaryDark;
const TRACK = '#EEF2F6';

/** Vertical bars, e.g. a value per day. */
export function BarChart({ data, format = String, height = 160 }: { data: Datum[]; format?: (n: number) => string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const every = Math.ceil(data.length / 8); // label at most ~8 ticks
  const shown = hover ?? data.length - 1;
  const d = data[shown];
  return (
    <View style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between', minHeight: 20 }}>
        <T variant="small">{d ? d.full ?? d.label : ''}</T>
        <T style={{ fontWeight: '700' }}>{d ? format(d.value) : ''}</T>
      </Row>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderColor: C.border }}>
        {/* recessive gridline at the max */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, borderTopWidth: 1, borderColor: TRACK }} />
        <T variant="small" style={{ position: 'absolute', top: 2, left: 0, fontSize: 10.5 }}>
          {format(max)}
        </T>
        {data.map((x, i) => (
          <Pressable
            key={i}
            onHoverIn={() => setHover(i)}
            onHoverOut={() => setHover(null)}
            onPress={() => setHover(i)}
            accessibilityLabel={`${x.full ?? x.label}: ${format(x.value)}`}
            style={{ flex: 1, height: '100%', justifyContent: 'flex-end', paddingHorizontal: 1 }}>
            <View
              style={{
                height: x.value ? Math.max(3, (x.value / max) * (height - 18)) : 0,
                backgroundColor: i === hover ? MARK_HOVER : MARK,
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
                opacity: hover === null || hover === i ? 1 : 0.55,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {data.map((x, i) => (
          <T key={i} variant="small" numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontSize: 10.5 }}>
            {i % every === 0 ? x.label : ''}
          </T>
        ))}
      </View>
    </View>
  );
}

/** Horizontal bars with the value written at the end, for categories. */
export function BarList({ data, format = String, sub }: { data: Datum[]; format?: (n: number) => string; sub?: (d: Datum) => string | undefined }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <T variant="muted">No data for this period.</T>;
  return (
    <View style={{ gap: 10 }}>
      {data.map((d) => (
        <View key={d.label} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ flex: 1 }} numberOfLines={1}>
              {d.label}
              {sub?.(d) ? <T variant="small"> · {sub(d)}</T> : null}
            </T>
            <T style={{ fontWeight: '700' }}>{format(d.value)}</T>
          </Row>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: TRACK }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: MARK, width: `${(d.value / max) * 100}%` }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** A titled card that can flip between the chart and a plain table. */
export function ChartCard({
  title,
  subtitle,
  table,
  children,
}: {
  title: string;
  subtitle?: string;
  table: { cols: string[]; rows: (string | number)[][] };
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card style={{ gap: 12, flexGrow: 1, flexBasis: 320 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <T variant="h3">{title}</T>
          {subtitle && <T variant="small">{subtitle}</T>}
        </View>
        <Chip label={asTable ? 'Chart' : 'Table'} icon={asTable ? 'bar-chart-outline' : 'list-outline'} onPress={() => setAsTable(!asTable)} />
      </Row>
      {asTable ? <Table cols={table.cols} rows={table.rows} /> : children}
    </Card>
  );
}

export function Table({ cols, rows }: { cols: string[]; rows: (string | number)[][] }) {
  return (
    <View>
      <Row style={{ backgroundColor: '#F8FAFC', paddingVertical: 8, paddingHorizontal: 6 }}>
        {cols.map((c, i) => (
          <T key={c} variant="label" style={{ flex: i === 0 ? 2 : 1, textAlign: i === 0 ? 'left' : 'right' }}>
            {c}
          </T>
        ))}
      </Row>
      {rows.map((r, j) => (
        <Row key={j} style={{ paddingVertical: 7, paddingHorizontal: 6, borderTopWidth: 1, borderColor: C.border }}>
          {r.map((v, i) => (
            <T key={i} style={{ flex: i === 0 ? 2 : 1, textAlign: i === 0 ? 'left' : 'right', fontVariant: ['tabular-nums'] }} numberOfLines={1}>
              {v}
            </T>
          ))}
        </Row>
      ))}
      {rows.length === 0 && <T variant="muted" style={{ padding: 8 }}>No data.</T>}
    </View>
  );
}

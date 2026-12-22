import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { C } from '@/lib/theme';
import { Sheet } from './pickers';
import { Button, Chip, Row, T } from './ui';

/**
 * Tooth selector. 32 permanent teeth split into 4 quadrants, numbered from the
 * upper-left and going anticlockwise:
 *
 *        Q1 (upper left)  |  Q4 (upper right)
 *        -----------------+-----------------
 *        Q2 (lower left)  |  Q3 (lower right)
 *
 * Within a quadrant, teeth are 1–8 counted from the midline outward
 * (1–2 incisors, 3 canine, 4–5 premolars, 6–8 molars).
 * A tooth is stored as a 2-digit code: quadrant digit + tooth digit, e.g. "16" = Q1 tooth 6.
 */

export const QUADRANTS = [
  { q: 1, label: 'Q1 · Upper left', upper: true, left: true },
  { q: 2, label: 'Q2 · Lower left', upper: false, left: true },
  { q: 3, label: 'Q3 · Lower right', upper: false, left: false },
  { q: 4, label: 'Q4 · Upper right', upper: true, left: false },
] as const;

const toothType = (n: number) => (n <= 2 ? 'incisor' : n === 3 ? 'canine' : n <= 5 ? 'premolar' : 'molar');
export const TOOTH_NAMES = ['', 'Central incisor', 'Lateral incisor', 'Canine', '1st premolar', '2nd premolar', '1st molar', '2nd molar', '3rd molar (wisdom)'];

/** "16" -> { q: 1, n: 6 } */
export const parseTooth = (code: string) => ({ q: Number(code[0]), n: Number(code[1]) });

/** Group codes by quadrant and sort: ["16","14","31"] -> "Q1: 4, 6 · Q3: 1" */
export function summarizeTeeth(codes: string[] | undefined): string {
  if (!codes?.length) return '';
  return QUADRANTS.map(({ q }) => {
    const ns = codes
      .map(parseTooth)
      .filter((t) => t.q === q)
      .map((t) => t.n)
      .sort((a, b) => a - b);
    return ns.length ? `Q${q}: ${ns.join(', ')}` : '';
  })
    .filter(Boolean)
    .join(' · ');
}

/* Crown + root drawings (viewBox 40×64, drawn as an upper tooth: roots up, crown down). */
const SHAPES = {
  incisor: { crown: 'M10 36 Q9 60 14 62 L26 62 Q31 60 30 36 Q30 30 20 30Z', root: 'M14 33 Q17 6 20 3 Q23 6 26 33Z' },
  canine: { crown: 'M10 36 Q10 52 20 63 Q30 52 30 36 Q30 30 20 30Z', root: 'M13 33 Q16 4 20 1 Q24 4 27 33Z' },
  premolar: { crown: 'M9 36 Q8 56 12 60 L17 56 L20 60 L23 56 L28 60 Q32 56 31 36 Q31 30 20 30Z', root: 'M13 33 Q15 8 18 3 Q21 6 22 16 Q24 6 26 4 Q28 10 27 33Z' },
  molar: { crown: 'M4 36 Q3 58 8 61 L13 56 L20 61 L27 56 L32 61 Q37 58 36 36 Q36 30 20 30Z', root: 'M7 33 Q7 12 10 4 Q15 12 16 33Z M24 33 Q25 12 30 4 Q33 12 33 33Z M16 33 Q20 14 24 33Z' },
} as const;

function Tooth({ n, upper, selected, size }: { n: number; upper: boolean; selected: boolean; size: number }) {
  const s = SHAPES[toothType(n)];
  return (
    <Svg width={size} height={size * 1.4} viewBox="0 0 40 64">
      <G transform={upper ? undefined : 'translate(0 64) scale(1 -1)'}>
        <Path d={s.root} fill={selected ? '#FBD5D5' : '#E8DCC4'} stroke={selected ? C.danger : '#A8A29E'} strokeWidth={1.2} strokeLinejoin="round" />
        <Path d={s.crown} fill={selected ? '#FCA5A5' : '#FFFFFF'} stroke={selected ? C.danger : '#94A3B8'} strokeWidth={1.6} strokeLinejoin="round" />
      </G>
    </Svg>
  );
}

function Half({ q, value, onToggle, w }: { q: (typeof QUADRANTS)[number]; value: string[]; onToggle: (code: string) => void; w: number }) {
  // Midline is on the inside: left quadrants run 8→1, right quadrants run 1→8.
  const order = q.left ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const size = Math.min(40, w / 8 - 2);
  return (
    <View style={{ width: w, flexDirection: 'row', justifyContent: 'center' }}>
      {order.map((n) => {
        const code = `${q.q}${n}`;
        const sel = value.includes(code);
        return (
          <Pressable
            key={code}
            onPress={() => onToggle(code)}
            accessibilityLabel={`Quadrant ${q.q} tooth ${n}, ${TOOTH_NAMES[n]}`}
            style={{ width: w / 8, alignItems: 'center', paddingVertical: 2 }}>
            {q.upper && <T variant="small" style={{ fontWeight: '700', color: sel ? C.danger : C.muted }}>{n}</T>}
            <Tooth n={n} upper={q.upper} selected={sel} size={size} />
            {!q.upper && <T variant="small" style={{ fontWeight: '700', color: sel ? C.danger : C.muted }}>{n}</T>}
          </Pressable>
        );
      })}
    </View>
  );
}

/** "16" -> "Q1 · 6". Anything that isn't a 2-digit code (older free-text entries) is shown as is. */
export const toothLabel = (code?: string) => {
  if (!code) return '';
  return /^[1-4][1-8]$/.test(code) ? `Q${code[0]} · ${code[1]}` : code;
};

/** Compact field for one tooth (used on procedure lines): shows the choice, opens the chart in a sheet. */
export function ToothField({ value, onChange }: { value?: string; onChange: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button small variant={value ? 'secondary' : 'ghost'} icon="medical-outline" title={value ? toothLabel(value) : 'Select tooth'} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Select tooth">
        <ToothSelector
          single
          label="Tap the tooth"
          value={value ? [value] : []}
          onChange={(v) => {
            onChange(v[0] ?? '');
            if (v.length) setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}

export function ToothSelector({
  value,
  onChange,
  label = 'Affected teeth',
  single = false,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  label?: string;
  /** One tooth only: tapping another replaces the choice; quadrant "select all" is off. */
  single?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const toggle = (code: string) => {
    if (single) return onChange(value.includes(code) ? [] : [code]);
    onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code].sort());
  };
  const toggleQuadrant = (q: number) => {
    if (single) return;
    const codes = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `${q}${n}`);
    const all = codes.every((c) => value.includes(c));
    onChange(all ? value.filter((c) => !codes.includes(c)) : [...new Set([...value, ...codes])].sort());
  };
  const half = Math.max(0, (width - 1) / 2);
  const [UL, LL, LR, UR] = QUADRANTS;
  const cell = (q: (typeof QUADRANTS)[number]) => (
    <View style={{ width: half }}>
      <Pressable onPress={() => toggleQuadrant(q.q)} style={{ alignSelf: 'center', paddingVertical: 2 }}>
        <T variant="small" style={{ fontWeight: '700', color: C.primaryDark }}>{q.label}</T>
      </Pressable>
      <Half q={q} value={value} onToggle={toggle} w={half} />
    </View>
  );

  return (
    <View style={{ gap: 8 }}>
      <T variant="label">{label}</T>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ borderWidth: 1, borderColor: C.border, borderRadius: 12, backgroundColor: '#FAFAF9', paddingVertical: 8 }}>
        {width > 0 && (
          <>
            <Row style={{ alignItems: 'flex-end' }}>
              {cell(UL)}
              <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: C.border }} />
              {cell(UR)}
            </Row>
            <View style={{ height: 1, backgroundColor: C.border, marginVertical: 6 }} />
            <Row style={{ alignItems: 'flex-start' }}>
              {cell(LL)}
              <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: C.border }} />
              {cell(LR)}
            </Row>
          </>
        )}
      </View>
      <Row wrap gap={6} style={{ alignItems: 'center' }}>
        <T style={{ fontWeight: '600', flexShrink: 1 }}>{value.length ? summarizeTeeth(value) : 'No tooth selected'}</T>
        {value.length > 0 && <Chip label="Clear" icon="close" onPress={() => onChange([])} />}
      </Row>
      <T variant="small">
        {single ? 'Tap a tooth to select it.' : 'Tap a tooth to select it, or a quadrant title to select all 8.'} Teeth are numbered 1–8 from the midline.
      </T>
    </View>
  );
}

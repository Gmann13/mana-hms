import { Ionicons } from '@expo/vector-icons';
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { deptById } from '@/data/master';
import type { Patient } from '@/data/types';
import { useVisiblePatients } from '@/lib/access';
import { addDays, dayKey, fmtDate, toDate } from '@/lib/format';
import { C, R, useLayout } from '@/lib/theme';
import { Avatar, Badge, Button, Chip, Input, Row, SearchBox, T } from './ui';

/* ---------- Sheet: bottom sheet on phones, centred dialog on wider screens ---------- */

export function Sheet({ open, onClose, title, children, plain }: { open: boolean; onClose: () => void; title: string; children: ReactNode; plain?: boolean }) {
  const { isPhone } = useLayout();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType={isPhone ? 'slide' : 'fade'} onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: '#0f172a66', justifyContent: isPhone ? 'flex-end' : 'center', alignItems: 'center' }}>
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: C.surface,
            width: '100%',
            maxWidth: isPhone ? undefined : 520,
            maxHeight: '88%',
            borderRadius: R.lg,
            borderBottomLeftRadius: isPhone ? 0 : R.lg,
            borderBottomRightRadius: isPhone ? 0 : R.lg,
            paddingBottom: isPhone ? insets.bottom : 0,
          }}>
          <Row style={{ justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderColor: C.border }}>
            <T variant="h3">{title}</T>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={C.muted} />
            </Pressable>
          </Row>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </Pressable>
      </Pressable>
      {/* A comment asked for from inside this sheet has to open on top of it. */}
      {!plain && <ReasonHost />}
    </Modal>
  );
}

/* ---------- Comment dialog: every edit and delete says why ---------- */

interface Ask {
  title: string;
  text?: string;
  /** Button label. */
  action?: string;
  danger?: boolean;
}
const useAsk = create<{ ask?: Ask & { done: (comment?: string) => void }; hosts: string[] }>()(() => ({ hosts: [] }));

/** Ask the user for a comment. Resolves to undefined if they cancel. */
export const askReason = (ask: Ask) =>
  new Promise<string | undefined>((resolve) => {
    useAsk.getState().ask?.done();
    useAsk.setState({
      ask: {
        ...ask,
        done: (comment) => {
          useAsk.setState({ ask: undefined });
          resolve(comment);
        },
      },
    });
  });

/** Shows the dialog. One sits in the app shell and one in every open sheet; the newest one is used. */
export function ReasonHost() {
  const id = useId();
  const ask = useAsk((s) => s.ask);
  const top = useAsk((s) => s.hosts[s.hosts.length - 1] === id);
  useEffect(() => {
    useAsk.setState((s) => ({ hosts: [...s.hosts, id] }));
    return () => useAsk.setState((s) => ({ hosts: s.hosts.filter((h) => h !== id) }));
  }, [id]);
  // Mounted only while needed, so it opens above whatever is already on screen.
  return ask && top ? <ReasonSheet ask={ask} /> : null;
}

function ReasonSheet({ ask }: { ask: Ask & { done: (comment?: string) => void } }) {
  const [comment, setComment] = useState('');
  const text = comment.trim();
  return (
    <Sheet open plain onClose={() => ask.done()} title={ask.title}>
      {ask.text && <T>{ask.text}</T>}
      <Input label="Comment" required value={comment} onChangeText={setComment} placeholder="Why is this change needed?" multiline autoFocus />
      <T variant="small">Saved in the change log with your name, the date and what changed.</T>
      <Row gap={10} style={{ justifyContent: 'flex-end' }}>
        <Button title="Cancel" variant="secondary" onPress={() => ask.done()} />
        <Button title={ask.action ?? 'Save changes'} icon={ask.danger ? 'trash' : 'checkmark'} variant={ask.danger ? 'danger' : 'primary'} disabled={!text} onPress={() => ask.done(text)} />
      </Row>
    </Sheet>
  );
}

/* ---------- Calendar ---------- */

const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function Calendar({
  value,
  onChange,
  minDate,
  marks,
}: {
  value?: string;
  onChange: (d: string) => void;
  minDate?: string;
  /** Optional count per day (YYYY-MM-DD) shown as a dot, e.g. appointments. */
  marks?: Record<string, number>;
}) {
  const base = value ? toDate(value) : new Date();
  const [month, setMonth] = useState(new Date(base.getFullYear(), base.getMonth(), 1));
  const today = dayKey(new Date());

  const cells = useMemo(() => {
    const first = (month.getDay() + 6) % 7; // Monday-first
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const out: (string | null)[] = Array(first).fill(null);
    for (let d = 1; d <= days; d++) out.push(dayKey(new Date(month.getFullYear(), month.getMonth(), d)));
    while (out.length % 7) out.push(null);
    return out;
  }, [month]);

  return (
    <View style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} hitSlop={10} style={{ padding: 6 }}>
          <Ionicons name="chevron-back" size={20} color={C.primary} />
        </Pressable>
        <T variant="h3">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </T>
        <Pressable onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} hitSlop={10} style={{ padding: 6 }}>
          <Ionicons name="chevron-forward" size={20} color={C.primary} />
        </Pressable>
      </Row>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map((w) => (
          <T key={w} variant="small" style={{ flex: 1, textAlign: 'center', fontWeight: '600' }}>
            {w}
          </T>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={{ width: `${100 / 7}%`, height: 42 }} />;
          const disabled = !!minDate && d < minDate;
          const sel = d === value;
          const isSunday = i % 7 === 6;
          return (
            <Pressable key={d} disabled={disabled} onPress={() => onChange(d)} style={{ width: `${100 / 7}%`, height: 42, alignItems: 'center', justifyContent: 'center' }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: sel ? C.primary : 'transparent',
                  borderWidth: d === today && !sel ? 1 : 0,
                  borderColor: C.primary,
                }}>
                <T style={{ color: sel ? '#fff' : disabled ? C.faint : isSunday ? C.danger : C.text, fontWeight: sel || d === today ? '700' : '400' }}>
                  {Number(d.slice(8))}
                </T>
                {!!marks?.[d] && <View style={{ position: 'absolute', bottom: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: sel ? '#fff' : C.primary }} />}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A tappable date field that opens a calendar. Value is YYYY-MM-DD. */
export function DateField({
  label,
  value,
  onChange,
  required,
  minDate,
  quick,
  clearable,
  placeholder = 'Select date',
}: {
  label?: string;
  value?: string;
  onChange: (d: string | undefined) => void;
  required?: boolean;
  minDate?: string;
  /** Quick picks in days from today, e.g. [3, 7, 14, 30] */
  quick?: number[];
  clearable?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label && (
        <T variant="label">
          {label}
          {required && <T style={{ color: C.danger }}> *</T>}
        </T>
      )}
      <Pressable
        onPress={() => setOpen(true)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#FBFCFD' }}>
        <Ionicons name="calendar-outline" size={18} color={C.muted} />
        <T style={{ flex: 1, color: value ? C.text : C.faint }}>{value ? fmtDate(value) : placeholder}</T>
        {clearable && value && (
          <Pressable onPress={() => onChange(undefined)} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={C.faint} />
          </Pressable>
        )}
      </Pressable>
      {quick && (
        <Row wrap gap={6}>
          {quick.map((n) => (
            <Chip key={n} label={n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n % 7 === 0 ? `+${n / 7} wk` : n === 30 ? '+1 month' : `+${n} days`} onPress={() => onChange(dayKey(addDays(new Date(), n)))} />
          ))}
        </Row>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={label ?? 'Select date'}>
        <Calendar
          value={value}
          minDate={minDate}
          onChange={(d) => {
            onChange(d);
            setOpen(false);
          }}
        />
      </Sheet>
    </View>
  );
}

/* ---------- Patient picker (respects intern visibility) ---------- */

export function PatientPicker({ value, onChange, onAddNew }: { value?: Patient; onChange: (p: Patient) => void; onAddNew?: () => void }) {
  const patients = useVisiblePatients();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return patients.filter((p) => !t || p.name.toLowerCase().includes(t) || p.id.includes(t) || p.mobile.includes(t)).slice(0, 30);
  }, [patients, q]);

  return (
    <View style={{ gap: 6 }}>
      <T variant="label">
        Patient <T style={{ color: C.danger }}>*</T>
      </T>
      {value ? (
        <Row gap={10} style={{ borderWidth: 1, borderColor: C.border, borderRadius: R.md, padding: 10 }}>
          <Avatar name={value.name} size={34} />
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: '600' }}>{value.name}</T>
            <T variant="small">
              {value.id} · {value.mobile}
            </T>
          </View>
          <Button small variant="ghost" title="Change" onPress={() => setOpen(true)} />
        </Row>
      ) : (
        <Row gap={8} wrap>
          <Button variant="secondary" icon="search" title="Choose patient" onPress={() => setOpen(true)} />
          {onAddNew && <Button variant="ghost" icon="person-add" title="Add new patient" onPress={onAddNew} />}
        </Row>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Choose patient">
        <SearchBox value={q} onChangeText={setQ} placeholder="Name, ID or mobile" />
        {list.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => {
              onChange(p);
              setOpen(false);
            }}
            style={({ pressed }) => [{ paddingVertical: 8, borderRadius: 8 }, pressed && { backgroundColor: C.primarySoft }]}>
            <Row gap={10}>
              <Avatar name={p.name} size={34} />
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '600' }}>{p.name}</T>
                <T variant="small">
                  {p.id} · {p.age} y · {p.mobile}
                </T>
              </View>
              <Badge text={deptById(p.departmentId).short} />
            </Row>
          </Pressable>
        ))}
        {list.length === 0 && <T variant="muted">No matching patients.</T>}
        {onAddNew && (
          <Button
            variant="secondary"
            icon="person-add"
            title={list.length === 0 ? 'Patient not found? Add new patient' : 'Add new patient'}
            onPress={() => {
              setOpen(false);
              onAddNew();
            }}
          />
        )}
      </Sheet>
    </View>
  );
}

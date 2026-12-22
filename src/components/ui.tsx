import { Ionicons } from '@expo/vector-icons';
import { Children, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { VisitStatus } from '@/data/types';
import { initials } from '@/lib/format';
import { C, R, STATUS_COLORS, useLayout } from '@/lib/theme';
import { STATUS_SHORT } from '@/lib/workflow';
import { useStore } from '@/store';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/* ---------- Layout ---------- */

/** Scrollable page with a centred, width-limited content column. */
export function Screen({
  children,
  maxWidth = 1100,
  footer,
}: {
  children: ReactNode;
  maxWidth?: number;
  footer?: ReactNode;
}) {
  const { isPhone } = useLayout();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{ padding: isPhone ? 14 : 24, paddingBottom: 40, alignItems: 'center' }}
        keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth, gap: 14 }}>{children}</View>
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

/** Sticky action bar at the bottom of a screen (Save / Verify etc.) */
export function FooterBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.footer, { paddingBottom: 10 + insets.bottom }]}>
      <View style={{ width: '100%', maxWidth: 1100, flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>{children}</View>
    </View>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed, hovered }: any) => [s.card, hovered && s.cardHover, pressed && { opacity: 0.85 }, style]}>
        {children}
      </Pressable>
    );
  return <View style={[s.card, style]}>{children}</View>;
}

export function Row({ children, gap = 8, style, wrap }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, wrap && { flexWrap: 'wrap' }, style]}>{children}</View>;
}

/** Two columns on wide screens, stacked on phones. */
export function Columns({ children, ratio = [1, 1] }: { children: [ReactNode, ReactNode]; ratio?: [number, number] }) {
  const { twoCol } = useLayout();
  if (!twoCol) return <View style={{ gap: 14 }}>{children}</View>;
  return (
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
      <View style={{ flex: ratio[0], gap: 14 }}>{children[0]}</View>
      <View style={{ flex: ratio[1], gap: 14 }}>{children[1]}</View>
    </View>
  );
}

export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <T variant="h3">{title}</T>
        {right}
      </Row>
      <View style={{ gap: 12 }}>{children}</View>
    </Card>
  );
}

/* ---------- Text ---------- */

type Variant = 'h1' | 'h2' | 'h3' | 'body' | 'muted' | 'small' | 'label';
export function T({
  children,
  variant = 'body',
  style,
  numberOfLines,
}: {
  children: ReactNode;
  variant?: Variant;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  return (
    <Text style={[s[variant], style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

/** Label / value pair for read-only details. */
export function Field({ label, value }: { label: string; value?: ReactNode }) {
  const empty = value === undefined || value === null || value === '';
  return (
    <View style={{ gap: 2 }}>
      <T variant="label">{label}</T>
      {typeof value === 'string' || empty ? <T style={empty && { color: C.faint }}>{empty ? '—' : value}</T> : value}
    </View>
  );
}

/* ---------- Controls ---------- */

export function Button({
  title,
  onPress,
  icon,
  variant = 'primary',
  disabled,
  small,
  style,
}: {
  title: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = BTN[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed, hovered }: any) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: v.bg, borderColor: v.border },
        hovered && { opacity: 0.9 },
        pressed && { opacity: 0.75 },
        disabled && { opacity: 0.45 },
        style,
      ]}>
      {icon && <Ionicons name={icon} size={small ? 15 : 18} color={v.fg} />}
      <Text style={[s.btnText, small && { fontSize: 13 }, { color: v.fg }]}>{title}</Text>
    </Pressable>
  );
}
const BTN = {
  primary: { bg: C.primary, fg: '#fff', border: C.primary },
  secondary: { bg: C.surface, fg: C.primary, border: C.border },
  ghost: { bg: 'transparent', fg: C.primary, border: 'transparent' },
  danger: { bg: C.surface, fg: C.danger, border: '#FCA5A5' },
};

export function Input({ label, required, hint, style, ...props }: TextInputProps & { label?: string; required?: boolean; hint?: string }) {
  return (
    <View style={[{ gap: 5 }, style as any]}>
      {label && (
        <T variant="label">
          {label}
          {required && <Text style={{ color: C.danger }}> *</Text>}
        </T>
      )}
      <TextInput
        placeholderTextColor={C.faint}
        {...props}
        style={[s.input, props.multiline && { minHeight: 76, textAlignVertical: 'top', paddingTop: 10 }]}
      />
      {hint && <T variant="small">{hint}</T>}
    </View>
  );
}

/** A wrapping row of form fields that reflows on narrow screens. */
export function FieldRow({ children, basis = 200 }: { children: ReactNode; basis?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {Children.toArray(children).map((child, i) => (
        <View key={i} style={{ flexGrow: 1, flexBasis: basis, minWidth: 0 }}>
          {child}
        </View>
      ))}
    </View>
  );
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.chip, selected && s.chipOn, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityState={{ selected }}>
      {icon && <Ionicons name={icon} size={14} color={selected ? '#fff' : C.muted} />}
      <Text style={[s.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

/** Single- or multi-select chips. */
export function ChipSelect<V extends string>({
  label,
  options,
  value,
  onChange,
  required,
}: {
  label?: string;
  options: { value: V; label: string }[];
  value: V | V[] | undefined;
  onChange: (v: any) => void;
  required?: boolean;
}) {
  const multi = Array.isArray(value);
  const isOn = (v: V) => (multi ? (value as V[]).includes(v) : value === v);
  const toggle = (v: V) => {
    if (!multi) return onChange(v);
    const arr = value as V[];
    onChange(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  };
  return (
    <View style={{ gap: 6 }}>
      {label && (
        <T variant="label">
          {label}
          {required && <Text style={{ color: C.danger }}> *</Text>}
        </T>
      )}
      <Row wrap gap={6}>
        {options.map((o) => (
          <Chip key={o.value} label={o.label} selected={isOn(o.value)} onPress={() => toggle(o.value)} />
        ))}
      </Row>
    </View>
  );
}

export function SearchBox({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return (
    <View style={s.search}>
      <Ionicons name="search" size={18} color={C.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.faint}
        style={{ flex: 1, fontSize: 15, color: C.text, paddingVertical: 10, outlineStyle: 'none' } as any}
      />
      {!!value && (
        <Pressable onPress={() => onChangeText('')} hitSlop={10}>
          <Ionicons name="close-circle" size={18} color={C.faint} />
        </Pressable>
      )}
    </View>
  );
}

/* ---------- Display ---------- */

export function Avatar({ name, size = 40, color = C.primary }: { name: string; size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + '1A', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color, fontWeight: '700', fontSize: size * 0.38 }}>{initials(name)}</Text>
    </View>
  );
}

export function Badge({ text, fg = C.primary, bg = C.primarySoft, icon }: { text: string; fg?: string; bg?: string; icon?: IconName }) {
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      {icon && <Ionicons name={icon} size={12} color={fg} />}
      <Text style={{ color: fg, fontSize: 12, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

export function StatusBadge({ status, long }: { status: VisitStatus; long?: boolean }) {
  const c = STATUS_COLORS[status];
  const icon: IconName =
    status === 'approved' ? 'checkmark-circle' : status === 'returned' ? 'arrow-undo' : status === 'pending_approval' ? 'shield-half' : 'time';
  return <Badge text={long ? LONG[status] : STATUS_SHORT[status]} fg={c.fg} bg={c.bg} icon={icon} />;
}
const LONG: Record<VisitStatus, string> = {
  pending_verification: 'Awaiting PG verification',
  pending_approval: 'Awaiting faculty approval',
  approved: 'Approved',
  returned: 'Returned for correction',
};

export function Stat({ label, value, icon, tone = C.primary, onPress }: { label: string; value: string | number; icon: IconName; tone?: string; onPress?: () => void }) {
  return (
    <Card onPress={onPress} style={{ flexGrow: 1, flexBasis: 150, gap: 8 }}>
      <View style={{ width: 34, height: 34, borderRadius: 9, backgroundColor: tone + '1A', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={18} color={tone} />
      </View>
      <T style={{ fontSize: 26, fontWeight: '700' }}>{value}</T>
      <T variant="muted">{label}</T>
    </Card>
  );
}

export function Empty({ icon = 'file-tray-outline', title, text }: { icon?: IconName; title: string; text?: string }) {
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 6 }}>
      <Ionicons name={icon} size={36} color={C.faint} />
      <T variant="h3" style={{ color: C.muted }}>
        {title}
      </T>
      {text && <T variant="muted" style={{ textAlign: 'center' }}>{text}</T>}
    </View>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: C.border }} />;
}

/* ---------- Toast (works on web, unlike Alert) ---------- */

export function ToastHost() {
  const toast = useStore((st) => st.toast);
  const [opacity] = useState(() => new Animated.Value(0));
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!toast) return;
    opacity.setValue(0);
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }),
      Animated.delay(2200),
      Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
  }, [toast, opacity]);
  if (!toast) return null;
  return (
    <Animated.View pointerEvents="none" style={[s.toast, { opacity, top: insets.top + 12 }]}>
      <Text style={{ color: '#fff', fontSize: 14, fontWeight: '500' }}>{toast.text}</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: R.lg, padding: 16, borderWidth: 1, borderColor: C.border },
  cardHover: { borderColor: '#CBD5E1' },
  h1: { fontSize: 24, fontWeight: '700', color: C.text },
  h2: { fontSize: 19, fontWeight: '700', color: C.text },
  h3: { fontSize: 15.5, fontWeight: '700', color: C.text },
  body: { fontSize: 14.5, color: C.text, lineHeight: 21 },
  muted: { fontSize: 13.5, color: C.muted, lineHeight: 19 },
  small: { fontSize: 12, color: C.muted },
  label: { fontSize: 12, fontWeight: '600', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.4 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: R.md,
    borderWidth: 1,
  },
  btnSmall: { paddingHorizontal: 10, paddingVertical: 6 },
  btnText: { fontSize: 15, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: C.text,
    backgroundColor: '#FBFCFD',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  chipOn: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 13, color: C.text, fontWeight: '500' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: 12,
  },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  footer: {
    borderTopWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
    paddingHorizontal: 14,
    paddingTop: 10,
    alignItems: 'center',
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: '#0F172A',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    zIndex: 1000,
    maxWidth: '90%',
  },
});

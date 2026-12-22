import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Sheet } from '@/components/pickers';
import { Badge, Button, Card, Chip, ChipSelect, Input, Row, Screen, T } from '@/components/ui';
import { COMMON_MEDICINES, DEPARTMENTS, deptById } from '@/data/master';
import type { Medicine, RxTemplate } from '@/data/types';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

type Draft = Omit<RxTemplate, 'id'> & { id?: string };

/** Saved prescriptions per department; applied with one tap when recording a visit. */
export default function RxTemplates() {
  const me = useMe()!;
  const templates = useStore((s) => s.rxTemplates);
  const save = useStore((s) => s.saveRxTemplate);
  const remove = useStore((s) => s.deleteRxTemplate);
  const showToast = useStore((s) => s.showToast);
  const canEdit = me.role !== 'intern';
  const [draft, setDraft] = useState<Draft | null>(null);

  const updMed = (i: number, k: keyof Medicine, v: string) =>
    draft && setDraft({ ...draft, medicines: draft.medicines.map((m, j) => (j === i ? { ...m, [k]: v } : m)) });

  const submit = () => {
    if (!draft) return;
    const medicines = draft.medicines.filter((m) => m.name.trim());
    if (!draft.name.trim() || !medicines.length) return showToast('Give the template a name and at least one medicine');
    save({ ...draft, name: draft.name.trim(), medicines });
    showToast('Template saved');
    setDraft(null);
  };

  return (
    <Screen maxWidth={900}>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <T variant="muted">{canEdit ? 'Used from "Apply template" when recording a visit.' : 'Apply these from the visit form. PGs and faculty manage templates.'}</T>
        {canEdit && (
          <Button small icon="add" title="New template" onPress={() => setDraft({ name: '', departmentId: me.departments[0] ?? 'opd', medicines: [], advice: '' })} />
        )}
      </Row>
      {templates.map((t) => (
        <Card key={t.id} onPress={canEdit ? () => setDraft({ ...t, medicines: t.medicines.map((m) => ({ ...m })) }) : undefined} style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="h3">{t.name}</T>
            <Badge text={deptById(t.departmentId).short} />
          </Row>
          {t.medicines.map((m, i) => (
            <T key={i} variant="small" style={{ color: C.text }}>
              ℞ {m.name} — {[m.dose, m.frequency, m.duration].filter(Boolean).join(' · ')}
            </T>
          ))}
          {t.advice && <T variant="small">Advice: {t.advice}</T>}
        </Card>
      ))}

      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit template' : 'New template'}>
        {draft && (
          <>
            <Input label="Name" required value={draft.name} onChangeText={(t) => setDraft({ ...draft, name: t })} placeholder="e.g. Post-extraction" />
            <ChipSelect label="Department" value={draft.departmentId} onChange={(v) => setDraft({ ...draft, departmentId: v })} options={DEPARTMENTS.map((d) => ({ value: d.id, label: d.short }))} />
            <T variant="label">Medicines</T>
            <Row wrap gap={6}>
              {COMMON_MEDICINES.map((m) => (
                <Chip key={m.name} icon="add" label={m.name} onPress={() => setDraft({ ...draft, medicines: [...draft.medicines, { ...m }] })} />
              ))}
              <Chip icon="add" label="Blank" onPress={() => setDraft({ ...draft, medicines: [...draft.medicines, { name: '', dose: '', frequency: '', duration: '' }] })} />
            </Row>
            {draft.medicines.map((m, i) => (
              <View key={i} style={{ gap: 6, padding: 10, borderRadius: 10, backgroundColor: '#F8FAFC' }}>
                <Row>
                  <TextInput value={m.name} onChangeText={(t) => updMed(i, 'name', t)} placeholder="Medicine" placeholderTextColor={C.faint} style={{ flex: 1, fontWeight: '600', color: C.text }} />
                  <Pressable onPress={() => setDraft({ ...draft, medicines: draft.medicines.filter((_, j) => j !== i) })} hitSlop={8}>
                    <Ionicons name="trash-outline" size={18} color={C.danger} />
                  </Pressable>
                </Row>
                <Row gap={6}>
                  {(['dose', 'frequency', 'duration'] as const).map((k) => (
                    <TextInput
                      key={k}
                      value={m[k]}
                      onChangeText={(t) => updMed(i, k, t)}
                      placeholder={k}
                      placeholderTextColor={C.faint}
                      style={{ flex: 1, minWidth: 0, borderWidth: 1, borderColor: C.border, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, color: C.text, backgroundColor: '#fff' }}
                    />
                  ))}
                </Row>
              </View>
            ))}
            <Input label="Advice" value={draft.advice ?? ''} onChangeText={(t) => setDraft({ ...draft, advice: t })} multiline />
            <Row gap={10} style={{ justifyContent: 'flex-end' }}>
              {draft.id && (
                <Button
                  variant="danger"
                  title="Delete"
                  onPress={() => {
                    remove(draft.id!);
                    setDraft(null);
                    showToast('Template deleted');
                  }}
                />
              )}
              <Button title="Save" icon="checkmark" onPress={submit} />
            </Row>
          </>
        )}
      </Sheet>
    </Screen>
  );
}

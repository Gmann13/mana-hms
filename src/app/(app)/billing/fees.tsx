import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { CustomFields } from '@/components/customFields';
import { askReason, Sheet } from '@/components/pickers';
import { confirmDelete } from '@/components/records';
import { Button, Chip, ChipSelect, FieldRow, Input, Row, Screen, SearchBox, Section, T } from '@/components/ui';
import type { DepartmentId, Procedure } from '@/data/types';
import { fmtMoney } from '@/lib/format';
import { cleanCustom, useDepartmentOptions, useFormSetup } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore, withReason } from '@/store';

/** Billing master: procedure price list. Admins and HODs can edit. */
export default function FeeMaster() {
  const me = useMe()!;
  const procedures = useStore((s) => s.procedures);
  const saveProcedure = useStore((s) => s.saveProcedure);
  const showToast = useStore((s) => s.showToast);
  const canEdit = me.role === 'admin' || me.role === 'hod';
  const setup = useFormSetup('procedure');
  const allDepartments = useStore((s) => s.departments);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Procedure | null>(null);
  const [isNew, setIsNew] = useState(false);

  const groups = useMemo(() => {
    const t = q.trim().toLowerCase();
    return allDepartments.map((d) => ({
      d,
      items: procedures.filter((p) => p.departmentId === d.id && (!t || p.name.toLowerCase().includes(t) || p.code.toLowerCase().includes(t))),
    })).filter((g) => g.items.length);
  }, [procedures, allDepartments, q]);

  const departments = useDepartmentOptions(editing?.departmentId);

  const startNew = () => {
    setIsNew(true);
    setEditing({ code: '', name: '', departmentId: me.departments[0] ?? 'opd', fee: 0 });
  };

  const save = async () => {
    if (!editing) return;
    const code = editing.code.trim().toUpperCase();
    if (!code || !editing.name.trim() || editing.fee <= 0) return showToast('Code, name and a fee are required');
    if (isNew && procedures.some((p) => p.code === code)) return showToast(`Code ${code} already exists`);
    const [missing] = setup.check({}, editing.custom);
    if (missing) return showToast(missing);
    const comment = isNew ? '' : await askReason({ title: `Save changes to ${editing.name}?` });
    if (comment === undefined) return;
    const write = () => saveProcedure({ ...editing, code, name: editing.name.trim(), custom: cleanCustom(editing.custom) });
    if (isNew) write();
    else withReason(comment, write);
    showToast(isNew ? 'Procedure added' : 'Fee updated');
    setEditing(null);
  };

  return (
    <Screen maxWidth={900}>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <T variant="muted">{canEdit ? me.role === 'admin' ? 'Tap a procedure to edit or delete it.' : 'Tap a procedure to change its fee.' : 'Read-only. Admins and HODs can change fees.'}</T>
        {canEdit && <Button small icon="add" title="Add procedure" onPress={startNew} />}
      </Row>
      <SearchBox value={q} onChangeText={setQ} placeholder="Search procedure or code" />
      {groups.map(({ d, items }) => (
        <Section key={d.id} title={d.name}>
          {items.map((p) => (
            <Pressable
              key={p.code}
              disabled={!canEdit}
              onPress={() => {
                setIsNew(false);
                setEditing({ ...p });
              }}>
              <Row gap={10}>
                <T variant="small" style={{ width: 52, fontWeight: '700', color: C.muted }}>
                  {p.code}
                </T>
                <View style={{ flex: 1 }}>
                  <T>{p.name}</T>
                  {p.perTooth && <T variant="small">per tooth</T>}
                </View>
                <T style={{ fontWeight: '700' }}>{fmtMoney(p.fee)}</T>
                {canEdit && <Ionicons name="create-outline" size={16} color={C.faint} />}
              </Row>
            </Pressable>
          ))}
        </Section>
      ))}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={isNew ? 'Add procedure' : `Edit ${editing?.code}`}>
        {editing && (
          <>
            <FieldRow>
              <Input label="Code" required value={editing.code} editable={isNew} onChangeText={(t) => setEditing({ ...editing, code: t })} autoCapitalize="characters" />
              <Input
                label="Fee (₹)"
                required
                value={editing.fee ? String(editing.fee) : ''}
                onChangeText={(t) => setEditing({ ...editing, fee: Number(t.replace(/\D/g, '')) || 0 })}
                keyboardType="number-pad"
              />
            </FieldRow>
            <Input label="Name" required value={editing.name} onChangeText={(t) => setEditing({ ...editing, name: t })} />
            <ChipSelect
              label="Department"
              value={editing.departmentId}
              onChange={(v: DepartmentId) => setEditing({ ...editing, departmentId: v })}
              options={departments}
            />
            <Row gap={6}>
              <Chip label="Charged per tooth" selected={!!editing.perTooth} onPress={() => setEditing({ ...editing, perTooth: !editing.perTooth })} />
            </Row>
            <CustomFields form="procedure" value={editing.custom} onChange={(custom) => setEditing({ ...editing, custom })} />
            <Row gap={10} style={{ justifyContent: 'flex-end' }}>
              {!isNew && me.role === 'admin' && (
                <Button
                  variant="danger"
                  title="Delete"
                  onPress={async () => {
                    if (await confirmDelete('procedures', editing.code, editing.name)) setEditing(null);
                  }}
                />
              )}
              <Button title="Save" icon="checkmark" onPress={save} />
            </Row>
          </>
        )}
      </Sheet>
    </Screen>
  );
}

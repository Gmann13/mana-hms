import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CustomDetails, CustomFields, CustomLine } from '@/components/customFields';
import { ItemForm } from '@/components/inventory';
import { askReason, Sheet } from '@/components/pickers';
import { RecordActions, RecordChanges } from '@/components/records';
import { Badge, Button, Card, ChipSelect, Columns, Empty, Field, FieldRow, Input, Row, Screen, Section, T } from '@/components/ui';
import { deptById, userById } from '@/data/master';
import type { CustomValues, DepartmentId, StockMove } from '@/data/types';
import { fmtDate, fmtDateTime, fmtMoney } from '@/lib/format';
import { isExpired, isExpiring, isLow, locationName } from '@/lib/inventory';
import { cleanCustom, useDepartmentOptions, useFormSetup } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe()!;
  const item = useStore((s) => s.inventory.find((i) => i.id === id));
  const moves = useStore((s) => s.stockMoves);
  const moveStock = useStore((s) => s.moveStock);
  const showToast = useStore((s) => s.showToast);
  const [type, setType] = useState<StockMove['type']>('out');
  const [qty, setQty] = useState('');
  const [dept, setDept] = useState<DepartmentId>('oms');
  const [note, setNote] = useState('');
  const setup = useFormSetup('stockMove');
  const [custom, setCustom] = useState<CustomValues>({});
  const departments = useDepartmentOptions(dept);
  const [editing, setEditing] = useState(false);
  const [move, setMove] = useState<{ m: StockMove; qty: string; note: string; dept?: DepartmentId } | null>(null);
  const updateRecord = useStore((s) => s.updateRecord);
  const canEdit = me.role === 'admin';

  if (!item) return <Empty title="Item not found" />;
  const history = moves.filter((m) => m.itemId === item.id);
  const n = Number(qty.replace(/[^\d-]/g, '')) || 0;

  const submit = () => {
    if (!n) return showToast('Enter a quantity');
    if (type === 'out' && n > item.stock) return showToast(`Only ${item.stock} ${item.unit} in stock`);
    const [missing] = setup.check({ note }, custom);
    if (missing) return showToast(missing);
    moveStock({ itemId: item.id, type, qty: type === 'adjust' ? n : Math.abs(n), departmentId: type === 'out' ? dept : undefined, note: note.trim() || undefined, custom: cleanCustom(custom) });
    showToast(type === 'in' ? `Received ${n} ${item.unit}` : type === 'out' ? `Issued ${n} ${item.unit} to ${deptById(dept).short}` : 'Stock adjusted');
    setQty('');
    setNote('');
    setCustom({});
  };

  const saveMove = async () => {
    if (!move) return;
    const q = Number(move.qty.replace(/[^\d-]/g, '')) || 0;
    const value = move.m.type === 'adjust' ? q : Math.abs(q);
    if (!value) return showToast('Enter a quantity');
    const sign = move.m.type === 'out' ? -1 : 1;
    if (item.stock + sign * (value - move.m.qty) < 0) return showToast('Stock would go below zero');
    const comment = await askReason({ title: 'Save changes to this movement?', text: 'The stock count is corrected to match.' });
    if (!comment) return;
    updateRecord('stockMoves', move.m.id, { qty: value, note: move.note.trim() || undefined, departmentId: move.dept }, comment);
    showToast('Movement updated');
    setMove(null);
  };

  return (
    <Screen maxWidth={1000}>
      <Stack.Screen options={{ title: item.name }} />
      <Columns>
        <Card style={{ gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }} wrap>
            <T variant="h2">{item.name}</T>
            {canEdit && <Button small variant="secondary" icon="create" title="Edit" onPress={() => setEditing(true)} />}
            <RecordActions k="inventory" id={item.id} name={item.name} back="/admin/inventory" />
          </Row>
          <Row gap={6} wrap>
            <Badge text={item.category} />
            {isLow(item) && <Badge text="Low stock" fg="#92400E" bg="#FEF3C7" icon="trending-down" />}
            {isExpired(item) && <Badge text="Expired" fg={C.danger} bg={C.dangerSoft} icon="close-circle" />}
            {isExpiring(item) && <Badge text="Expiring soon" fg="#9A3412" bg="#FFEDD5" icon="hourglass" />}
          </Row>
          <T style={{ fontSize: 34, fontWeight: '800' }}>
            {item.stock} <T variant="muted">{item.unit}</T>
          </T>
          <FieldRow basis={140}>
            <Field label="Reorder level" value={String(item.reorderLevel)} />
            <Field label="Unit cost" value={fmtMoney(item.unitCost)} />
            <Field label="Stock value" value={fmtMoney(item.unitCost * item.stock)} />
          </FieldRow>
          <FieldRow basis={140}>
            <Field label="Location" value={locationName(item.location)} />
            <Field label="Batch" value={item.batch} />
            <Field label="Expiry" value={item.expiry ? fmtDate(item.expiry) : undefined} />
          </FieldRow>
          <Field label="Supplier" value={item.supplier} />
        </Card>

        {canEdit ? (
          <Section title="Stock movement">
            <ChipSelect
              value={type}
              onChange={setType}
              options={[
                { value: 'out', label: 'Issue to department' },
                { value: 'in', label: 'Receive / purchase' },
                { value: 'adjust', label: 'Adjust (±)' },
              ]}
            />
            <Input label={type === 'adjust' ? 'Change (use − for loss/damage)' : `Quantity (${item.unit})`} value={qty} onChangeText={setQty} keyboardType="numbers-and-punctuation" />
            {type === 'out' && <ChipSelect label="Department" value={dept} onChange={setDept} options={departments} />}
            {setup.on('note') && (
              <Input label="Note" required={setup.req('note')} value={note} onChangeText={setNote} placeholder={type === 'in' ? 'Invoice no. / supplier' : type === 'adjust' ? 'Reason (expired, damaged, count correction)' : 'Requested by'} />
            )}
            <CustomFields form="stockMove" value={custom} onChange={setCustom} />
            <Button icon="checkmark" title="Record" onPress={submit} />
          </Section>
        ) : (
          <Card>
            <T variant="muted">Stock movements are recorded by the admin / store keeper.</T>
          </Card>
        )}
      </Columns>
      <CustomDetails form="item" value={item.custom} />

      <Section title={`History (${history.length})`}>
        {history.length === 0 && <T variant="muted">No movements yet.</T>}
        {history.map((m) => (
          <Row key={m.id} gap={10}>
            <Ionicons
              name={m.type === 'in' ? 'arrow-down-circle' : m.type === 'out' ? 'arrow-up-circle' : 'swap-vertical'}
              size={20}
              color={m.type === 'in' ? '#16A34A' : m.type === 'out' ? C.primary : '#D97706'}
            />
            <View style={{ flex: 1 }}>
              <T>
                {m.type === 'in' ? 'Received' : m.type === 'out' ? `Issued to ${m.departmentId ? deptById(m.departmentId).short : '—'}` : 'Adjusted'}
                {m.note ? <T variant="small"> · {m.note}</T> : null}
              </T>
              <T variant="small">
                {fmtDateTime(m.at)} · {userById(m.by)?.name}
              </T>
              <CustomLine form="stockMove" value={m.custom} />
            </View>
            <T style={{ fontWeight: '700' }}>
              {m.type === 'in' ? '+' : m.type === 'out' ? '−' : m.qty > 0 ? '+' : ''}
              {m.qty}
            </T>
            <RecordActions k="stockMoves" id={m.id} name={`movement ${m.id}`} onEdit={() => setMove({ m, qty: String(m.qty), note: m.note ?? '', dept: m.departmentId })} />
          </Row>
        ))}
      </Section>

      <RecordChanges k="inventory" id={item.id} />

      <Sheet open={!!move} onClose={() => setMove(null)} title="Edit stock movement">
        {move && (
          <>
            <Input label={move.m.type === 'adjust' ? 'Change (use − for loss/damage)' : `Quantity (${item.unit})`} required value={move.qty} onChangeText={(t) => setMove({ ...move, qty: t })} keyboardType="numbers-and-punctuation" />
            {move.m.type === 'out' && <ChipSelect label="Department" value={move.dept} onChange={(d: DepartmentId) => setMove({ ...move, dept: d })} options={departments} />}
            <Input label="Note" value={move.note} onChangeText={(t) => setMove({ ...move, note: t })} />
            <Button title="Save movement" icon="checkmark" onPress={saveMove} />
          </>
        )}
      </Sheet>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit item">
        <ItemForm value={item} onDone={() => setEditing(false)} />
      </Sheet>
    </Screen>
  );
}

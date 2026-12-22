import { useState } from 'react';

import { DEPARTMENTS } from '@/data/master';
import type { InventoryItem, ItemCategory } from '@/data/types';
import { useStore } from '@/store';
import { DateField } from './pickers';
import { Button, ChipSelect, FieldRow, Input, T } from './ui';

export const emptyItem = (): Omit<InventoryItem, 'id'> => ({
  name: '',
  category: 'Consumable',
  unit: 'box',
  stock: 0,
  reorderLevel: 10,
  unitCost: 0,
  location: 'Central store',
});

/** Create / edit an inventory item. */
export function ItemForm({ value, onDone }: { value: Omit<InventoryItem, 'id'> & { id?: string }; onDone: () => void }) {
  const saveItem = useStore((s) => s.saveItem);
  const showToast = useStore((s) => s.showToast);
  const [f, setF] = useState(value);
  const [error, setError] = useState('');
  const num = (t: string) => Number(t.replace(/[^\d]/g, '')) || 0;

  const save = () => {
    if (!f.name.trim() || !f.unit.trim()) return setError('Name and unit are required');
    saveItem({ ...f, name: f.name.trim() });
    showToast(f.id ? 'Item updated' : 'Item added');
    onDone();
  };

  return (
    <>
      {!!error && <T style={{ color: '#B91C1C' }}>{error}</T>}
      <Input label="Item name" required value={f.name} onChangeText={(t) => setF({ ...f, name: t })} />
      <ChipSelect
        label="Category"
        value={f.category}
        onChange={(c: ItemCategory) => setF({ ...f, category: c })}
        options={(['Medicine', 'Consumable', 'Instrument', 'Equipment'] as const).map((c) => ({ value: c, label: c }))}
      />
      <FieldRow basis={120}>
        <Input label="Unit" required value={f.unit} onChangeText={(t) => setF({ ...f, unit: t })} placeholder="box, strip…" />
        {!f.id && <Input label="Opening stock" value={String(f.stock || '')} onChangeText={(t) => setF({ ...f, stock: num(t) })} keyboardType="number-pad" />}
        <Input label="Reorder level" value={String(f.reorderLevel || '')} onChangeText={(t) => setF({ ...f, reorderLevel: num(t) })} keyboardType="number-pad" />
        <Input label="Unit cost (₹)" value={String(f.unitCost || '')} onChangeText={(t) => setF({ ...f, unitCost: num(t) })} keyboardType="number-pad" />
      </FieldRow>
      <ChipSelect
        label="Location"
        value={f.location}
        onChange={(l) => setF({ ...f, location: l })}
        options={[{ value: 'Central store' as const, label: 'Central store' }, ...DEPARTMENTS.map((d) => ({ value: d.id, label: d.short }))]}
      />
      <FieldRow>
        <Input label="Batch" value={f.batch ?? ''} onChangeText={(t) => setF({ ...f, batch: t || undefined })} />
        <Input label="Supplier" value={f.supplier ?? ''} onChangeText={(t) => setF({ ...f, supplier: t || undefined })} />
      </FieldRow>
      {(f.category === 'Medicine' || f.category === 'Consumable') && (
        <DateField label="Expiry" value={f.expiry} onChange={(d) => setF({ ...f, expiry: d })} clearable placeholder="No expiry" />
      )}
      <Button title="Save item" icon="checkmark" onPress={save} />
    </>
  );
}

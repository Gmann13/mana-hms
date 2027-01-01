import { useState } from 'react';

import type { InventoryItem, ItemCategory } from '@/data/types';
import { cleanCustom, useDepartmentOptions, useFormSetup, useOptions } from '@/lib/masters';
import { useStore, withReason } from '@/store';
import { CustomFields } from './customFields';
import { askReason, DateField } from './pickers';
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
  const setup = useFormSetup('item');
  const categories = useOptions('itemCategory', f.category);
  const departments = useDepartmentOptions(f.location === 'Central store' ? undefined : f.location);
  const expires = f.category !== 'Instrument' && f.category !== 'Equipment';
  const num = (t: string) => Number(t.replace(/[^\d]/g, '')) || 0;

  const save = async () => {
    if (!f.name.trim() || !f.unit.trim()) return setError('Name and unit are required');
    const [missing] = setup.check({ batch: f.batch, supplier: f.supplier, expiry: expires ? f.expiry : 'not needed' }, f.custom);
    if (missing) return setError(missing);
    const comment = f.id ? await askReason({ title: `Save changes to ${f.name}?` }) : '';
    if (comment === undefined) return;
    const write = () => saveItem({ ...f, name: f.name.trim(), custom: cleanCustom(f.custom) });
    if (f.id) withReason(comment, write);
    else write();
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
        options={categories}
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
        options={[{ value: 'Central store', label: 'Central store' }, ...departments]}
      />
      <FieldRow>
        {setup.on('batch') && <Input label="Batch" required={setup.req('batch')} value={f.batch ?? ''} onChangeText={(t) => setF({ ...f, batch: t || undefined })} />}
        {setup.on('supplier') && <Input label="Supplier" required={setup.req('supplier')} value={f.supplier ?? ''} onChangeText={(t) => setF({ ...f, supplier: t || undefined })} />}
      </FieldRow>
      {expires && setup.on('expiry') && (
        <DateField label="Expiry" required={setup.req('expiry')} value={f.expiry} onChange={(d) => setF({ ...f, expiry: d })} clearable placeholder="No expiry" />
      )}
      <CustomFields form="item" value={f.custom} onChange={(custom) => setF({ ...f, custom })} />
      <Button title="Save item" icon="checkmark" onPress={save} />
    </>
  );
}

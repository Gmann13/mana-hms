import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { ItemForm, emptyItem } from '@/components/inventory';
import { Sheet } from '@/components/pickers';
import { Badge, Button, Card, Chip, Empty, Row, Screen, SearchBox, Stat, T } from '@/components/ui';
import type { InventoryItem, ItemCategory } from '@/data/types';
import { fmtDate, fmtMoney } from '@/lib/format';
import { isExpired, isExpiring, isLow, locationName } from '@/lib/inventory';
import { useOptions } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

type Filter = 'all' | 'low' | 'expiring' | ItemCategory;

export default function Inventory() {
  const me = useMe()!;
  const items = useStore((s) => s.inventory);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const categories = useOptions('itemCategory', [...new Set(items.map((i) => i.category))]);
  const [adding, setAdding] = useState<Omit<InventoryItem, 'id'> | null>(null);
  const canEdit = me.role === 'admin';

  const stats = useMemo(
    () => ({
      low: items.filter(isLow).length,
      expiring: items.filter((i) => isExpiring(i) || isExpired(i)).length,
      value: items.reduce((s, i) => s + i.stock * i.unitCost, 0),
    }),
    [items],
  );

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items
      .filter((i) => (filter === 'all' ? true : filter === 'low' ? isLow(i) : filter === 'expiring' ? isExpiring(i) || isExpired(i) : i.category === filter))
      .filter((i) => !t || i.name.toLowerCase().includes(t) || (i.supplier ?? '').toLowerCase().includes(t))
      .sort((a, b) => Number(isLow(b)) - Number(isLow(a)) || a.name.localeCompare(b.name));
  }, [items, q, filter]);

  if (me.role !== 'admin' && me.role !== 'hod') return <Empty icon="lock-closed-outline" title="Admins and HODs only" />;

  return (
    <Screen maxWidth={1000}>
      <Row wrap gap={12}>
        <Stat label="Items" value={items.length} icon="cube" />
        <Stat label="Low stock" value={stats.low} icon="trending-down" tone="#D97706" onPress={() => setFilter('low')} />
        <Stat label="Expired / expiring ≤ 60 days" value={stats.expiring} icon="hourglass" tone="#DC2626" onPress={() => setFilter('expiring')} />
        <Stat label="Stock value" value={fmtMoney(stats.value)} icon="cash" tone="#16A34A" />
      </Row>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <Row wrap gap={6} style={{ flex: 1 }}>
          <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label={`Low stock (${stats.low})`} selected={filter === 'low'} onPress={() => setFilter('low')} />
          <Chip label={`Expiring (${stats.expiring})`} selected={filter === 'expiring'} onPress={() => setFilter('expiring')} />
          {categories.map((c) => (
            <Chip key={c.value} label={c.label} selected={filter === c.value} onPress={() => setFilter(c.value)} />
          ))}
        </Row>
        {canEdit && <Button small icon="add" title="Add item" onPress={() => setAdding(emptyItem())} />}
      </Row>
      <SearchBox value={q} onChangeText={setQ} placeholder="Search item or supplier" />
      {!canEdit && <T variant="muted">View only. Stock changes are made by the admin / store.</T>}

      {list.map((i) => {
        const pct = i.reorderLevel ? Math.min(100, (i.stock / (i.reorderLevel * 2)) * 100) : 100;
        return (
          <Card key={i.id} onPress={() => router.push(`/admin/inventory/${i.id}`)} style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }} wrap>
              <View style={{ flex: 1, minWidth: 200 }}>
                <T style={{ fontWeight: '700' }}>{i.name}</T>
                <T variant="small">
                  {i.category} · {locationName(i.location)}
                  {i.expiry ? ` · exp ${fmtDate(i.expiry)}` : ''}
                </T>
              </View>
              <Row gap={6}>
                {isLow(i) && <Badge text="Low stock" fg="#92400E" bg="#FEF3C7" icon="trending-down" />}
                {isExpired(i) && <Badge text="Expired" fg={C.danger} bg={C.dangerSoft} icon="close-circle" />}
                {isExpiring(i) && <Badge text="Expiring" fg="#9A3412" bg="#FFEDD5" icon="hourglass" />}
                <T style={{ fontWeight: '800', minWidth: 70, textAlign: 'right' }}>
                  {i.stock} <T variant="small">{i.unit}</T>
                </T>
              </Row>
            </Row>
            {i.reorderLevel > 0 && (
              <View style={{ gap: 3 }}>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: '#EEF2F6' }}>
                  <View style={{ height: 6, borderRadius: 3, width: `${pct}%`, backgroundColor: isLow(i) ? '#D97706' : C.primary }} />
                </View>
                <T variant="small">Reorder at {i.reorderLevel}</T>
              </View>
            )}
          </Card>
        );
      })}
      {list.length === 0 && <Empty icon="cube-outline" title="No items" />}

      <Sheet open={!!adding} onClose={() => setAdding(null)} title="Add item">
        {adding && <ItemForm value={adding} onDone={() => setAdding(null)} />}
      </Sheet>
    </Screen>
  );
}

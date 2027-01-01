import { useState } from 'react';
import { View } from 'react-native';

import { askReason } from '@/components/pickers';
import { Badge, Button, Card, Empty, Row, Screen, SearchBox, T } from '@/components/ui';
import type { TrashEntry } from '@/data/types';
import { RECORD_KEYS, RECORDS } from '@/lib/changeLog';
import { fmtDateTime } from '@/lib/format';
import { useMe, useStore } from '@/store';

/** Recycle bin: restore what was deleted, or erase it for good. Admins only. */
export default function DeletedRecords() {
  const me = useMe()!;
  const trash = useStore((s) => s.trash);
  const { restoreTrash, eraseTrash, showToast } = useStore();
  const [q, setQ] = useState('');
  if (me.role !== 'admin') return <Empty icon="lock-closed-outline" title="Admins only" />;

  const t = q.trim().toLowerCase();
  const list = trash.filter((x) => !t || [x.label, x.recordId, x.byName, x.comment, RECORDS[x.key].kind].some((s) => s.toLowerCase().includes(t)));

  const restore = async (x: TrashEntry) => {
    const comment = await askReason({ title: `Restore ${x.label}?`, action: 'Restore' });
    if (comment) showToast(restoreTrash(x.id, comment) ?? `${RECORDS[x.key].kind} restored`);
  };
  const erase = async (x: TrashEntry) => {
    const comment = await askReason({
      title: `Erase ${x.label} for good?`,
      text: 'This can’t be undone. The change log keeps its entries, including values recorded in them.',
      action: 'Erase for good',
      danger: true,
    });
    if (!comment) return;
    eraseTrash(x.id, comment);
    showToast('Erased for good');
  };

  return (
    <Screen maxWidth={900}>
      <T variant="muted">Deleted records stay here until you restore them or erase them for good.</T>
      {trash.length > 0 && <SearchBox value={q} onChangeText={setQ} placeholder="Search name, ID, person or comment" />}
      {list.map((x) => {
        const also = RECORD_KEYS.filter((k) => k !== x.key && x.records[k]?.length).map((k) => `${RECORDS[k].kind.toLowerCase()} × ${x.records[k]!.length}`);
        return (
          <Card key={x.id} style={{ gap: 8 }}>
            <Row gap={8} wrap>
              <Badge text={RECORDS[x.key].kind} />
              <T style={{ fontWeight: '700' }}>{x.label}</T>
              <T variant="small">{x.recordId}</T>
            </Row>
            {also.length > 0 && <T variant="small">Deleted with it: {also.join(', ')}</T>}
            <T>“{x.comment}”</T>
            <Row style={{ justifyContent: 'space-between' }} wrap>
              <T variant="small">
                {x.byName} · {fmtDateTime(x.at)}
              </T>
              <Row gap={8}>
                {x.key !== 'users' && <Button small variant="danger" icon="close" title="Erase for good" onPress={() => erase(x)} />}
                <Button small variant="secondary" icon="refresh" title="Restore" onPress={() => restore(x)} />
              </Row>
            </Row>
          </Card>
        );
      })}
      {list.length === 0 && (
        <View>
          <Empty icon="trash-outline" title={trash.length ? 'Nothing matches' : 'Nothing has been deleted'} />
        </View>
      )}
    </Screen>
  );
}

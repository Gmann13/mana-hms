/** Edit, delete and change history, the same on every record. */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { ChangeEntry, RecordKey } from '@/data/types';
import { CHANGE_LABEL, RECORD_KEYS, RECORDS } from '@/lib/changeLog';
import { fmtDateTime } from '@/lib/format';
import { C } from '@/lib/theme';
import { useMe, useStore, withDependents } from '@/store';
import { askReason } from './pickers';
import { Button, Row, Section, T, type IconName } from './ui';

/** Ask for a comment, then delete. Resolves to true once the record is gone. */
export async function confirmDelete(key: RecordKey, id: string, name: string) {
  const records = withDependents(useStore.getState(), key, id);
  const also = RECORD_KEYS.filter((k) => k !== key && records[k]?.length).map((k) => `${records[k]!.length} ${RECORDS[k].kind.toLowerCase()}${records[k]!.length === 1 ? '' : 's'}`);
  const comment = await askReason({
    title: `Delete ${name}?`,
    text: `${also.length ? `This also deletes ${also.join(', ')}. ` : ''}An admin can restore it from Deleted records.`,
    action: 'Delete',
    danger: true,
  });
  if (!comment) return false;
  const { deleteRecord, showToast } = useStore.getState();
  const problem = deleteRecord(key, id, comment);
  showToast(problem ?? `${RECORDS[key].kind} deleted`);
  return !problem;
}

/** Admin buttons for one record. After deleting, the app goes to `back`, unless the record was only a row in a list. */
export function RecordActions({ k, id, name, onEdit, back }: { k: RecordKey; id: string; name: string; onEdit?: () => void; back?: string }) {
  const me = useMe();
  if (me?.role !== 'admin') return null;
  return (
    <>
      {onEdit && <Button small variant="secondary" icon="create" title="Edit" onPress={onEdit} />}
      <Button
        small
        variant="danger"
        icon="trash-outline"
        title="Delete"
        onPress={async () => {
          if ((await confirmDelete(k, id, name)) && back) router.replace(back as any);
        }}
      />
    </>
  );
}

const ICON: Record<ChangeEntry['action'], IconName> = { create: 'add-circle-outline', update: 'create-outline', delete: 'trash-outline', restore: 'refresh-outline', erase: 'close-circle-outline' };
const PAGE = 15;

/** Who changed this record, what and why. For a patient, everything in their file. Hidden from interns. */
export function RecordChanges({ k, id }: { k: RecordKey; id: string }) {
  const me = useMe();
  const log = useStore((s) => s.changeLog);
  const [shown, setShown] = useState(PAGE);
  if (!me || me.role === 'intern') return null;
  const file = k === 'patients';
  const list = log.filter((e) => (file ? e.patientId === id : e.key === k && e.recordId === id));
  return (
    <Section title={`Change history (${list.length})`}>
      {list.length === 0 && <T variant="muted">No changes since change tracking was added.</T>}
      {list.slice(0, shown).map((e) => (
        <Row key={e.id} gap={10} style={{ alignItems: 'flex-start' }}>
          <Ionicons name={ICON[e.action]} size={18} color={e.action === 'delete' || e.action === 'erase' ? C.danger : C.primary} />
          <View style={{ flex: 1, gap: 2 }}>
            <T>
              <T style={{ fontWeight: '600' }}>{CHANGE_LABEL[e.action]}</T>
              {file ? ` ${e.kind.toLowerCase()} ${e.key === 'patients' ? '' : `${e.recordId} `}` : ' '}by {e.byName}
            </T>
            {e.changes?.map((c, i) => (
              <T key={i} variant="small" style={{ color: C.text }}>
                {c.field}: {c.from ?? 'empty'} → {c.to ?? 'empty'}
              </T>
            ))}
            {e.comment && <T style={{ color: C.primaryDark }}>“{e.comment}”</T>}
            <T variant="small">{fmtDateTime(e.at)}</T>
          </View>
        </Row>
      ))}
      {list.length > shown && <Button small variant="ghost" title={`Show more (${list.length - shown})`} onPress={() => setShown(shown + 30)} />}
    </Section>
  );
}

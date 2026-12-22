import { useMemo, useState } from 'react';

import { VisitCard } from '@/components/domain';
import { Chip, Empty, Row, Screen, T } from '@/components/ui';
import { deptById } from '@/data/master';
import type { Visit } from '@/data/types';
import { useVisibleIds } from '@/lib/access';
import { needsMyAction } from '@/lib/workflow';
import { useMe, useStore } from '@/store';

type Filter = 'action' | 'mine' | 'all';

/**
 * Sign-off inbox.
 *  PG          → intern records waiting for verification in their department(s)
 *  Faculty/HOD → verified records waiting for approval
 *  Intern      → their own records that were returned for correction
 */
export default function Inbox() {
  const me = useMe()!;
  const visits = useStore((s) => s.visits);
  const [filter, setFilter] = useState<Filter>('action');
  const visible = useVisibleIds();

  const lists = useMemo(() => {
    const sorted = [...visits].sort((a, b) => b.date.localeCompare(a.date));
    return {
      action: sorted.filter((v) => needsMyAction(me, v)),
      mine: sorted.filter((v) => v.doctorId === me.id),
      all: sorted.filter((v) => v.status !== 'approved' && me.departments.includes(v.departmentId) && visible.has(v.patientId)),
    };
  }, [visits, me, visible]);

  const list: Visit[] = lists[filter];
  const actionHint =
    me.role === 'pg'
      ? `Intern records in ${me.departments.map((d) => deptById(d).short).join(', ')} waiting for your verification.`
      : me.role === 'hod' || me.role === 'faculty'
        ? `PG-verified records in ${me.departments.map((d) => deptById(d).short).join(', ')} waiting for your approval.`
        : me.role === 'intern'
          ? 'Your records that a reviewer sent back for correction.'
          : 'Admins can see all pending records under "All pending".';

  return (
    <Screen maxWidth={900}>
      <Row gap={6} wrap>
        <Chip label={`Needs my action (${lists.action.length})`} selected={filter === 'action'} onPress={() => setFilter('action')} />
        <Chip label={`Recorded by me (${lists.mine.length})`} selected={filter === 'mine'} onPress={() => setFilter('mine')} />
        <Chip label={`All pending (${lists.all.length})`} selected={filter === 'all'} onPress={() => setFilter('all')} />
      </Row>
      {filter === 'action' && <T variant="muted">{actionHint}</T>}
      {list.length === 0 ? (
        <Empty icon="checkmark-done-circle-outline" title="Nothing here" text="You're all caught up." />
      ) : (
        list.map((v) => <VisitCard key={v.id} v={v} showPatient />)
      )}
    </Screen>
  );
}

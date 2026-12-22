import { useState } from 'react';

import type { DepartmentId, Procedure } from '@/data/types';
import { deptById } from '@/data/master';
import { fmtMoney } from '@/lib/format';
import { useStore } from '@/store';
import { Button, Chip, Row, T } from './ui';

/** Chips from the fee master for one department (or all); tap to add. */
export function ProcedurePicker({ dept, onPick }: { dept: DepartmentId; onPick: (p: Procedure) => void }) {
  const procedures = useStore((s) => s.procedures);
  const [all, setAll] = useState(false);
  const list = all ? procedures : procedures.filter((p) => p.departmentId === dept || (dept === 'opd' && (p.departmentId === 'omr' || p.departmentId === 'opd')));
  return (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="label">Add from fee list</T>
        <Button small variant="ghost" title={all ? `${deptById(dept).short} only` : 'All departments'} onPress={() => setAll(!all)} />
      </Row>
      <Row wrap gap={6}>
        {list.map((p) => (
          <Chip key={p.code} icon="add" label={`${p.name} · ${fmtMoney(p.fee)}`} onPress={() => onPick(p)} />
        ))}
        {list.length === 0 && <T variant="muted">No procedures for this department yet.</T>}
      </Row>
    </>
  );
}

/**
 * Access log: who opened, printed or downloaded which record.
 * Entries are added by the store's logAccess(); admins read them in the
 * "Access log" report. In the MVP the log lives on the device like all data.
 */
import { useEffect } from 'react';

import type { AccessEntry } from '@/data/types';
import { useMe, useStore } from '@/store';

export type AccessInput = Pick<AccessEntry, 'action' | 'kind' | 'recordId' | 'patientId' | 'patientName' | 'detail'>;

export const ACTION_LABEL: Record<AccessEntry['action'], string> = {
  view: 'Viewed',
  print: 'Printed',
  download: 'Downloaded',
  blocked: 'Blocked',
};

/** Log that the current user opened this record. Pass undefined while there is nothing to show. */
export function useLogView(entry: Omit<AccessInput, 'action'> | undefined, allowed = true) {
  const userId = useMe()?.id;
  const logAccess = useStore((s) => s.logAccess);
  const { kind, recordId, patientId, patientName, detail } = entry ?? {};
  useEffect(() => {
    if (!userId || !kind || !recordId) return;
    logAccess({ action: allowed ? 'view' : 'blocked', kind, recordId, patientId, patientName, detail });
  }, [logAccess, userId, kind, recordId, patientId, patientName, detail, allowed]);
}

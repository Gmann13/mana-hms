import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { deptById, userById } from '@/data/master';
import type { Patient, Visit } from '@/data/types';
import { visitTotal } from '@/lib/billing';
import { fmtDate, fmtMoney, fmtTime } from '@/lib/format';
import { C } from '@/lib/theme';
import { useStore } from '@/store';
import { Avatar, Badge, Card, Row, StatusBadge, T } from './ui';

export function PatientRow({ p }: { p: Patient }) {
  return (
    <Card onPress={() => router.push(`/patients/${p.id}`)} style={{ paddingVertical: 12 }}>
      <Row gap={12}>
        <Avatar name={p.name} />
        <View style={{ flex: 1, gap: 2 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="h3" numberOfLines={1} style={{ flex: 1 }}>
              {p.name}
            </T>
            <Badge text={deptById(p.departmentId).short} />
          </Row>
          <T variant="muted" numberOfLines={1}>
            ID {p.id} · {p.age} y · {p.gender} · {p.mobile}
          </T>
        </View>
        <Ionicons name="chevron-forward" size={18} color={C.faint} />
      </Row>
    </Card>
  );
}

export { visitTotal } from '@/lib/billing';

/** A visit summary, used in the patient timeline and the inbox. */
export function VisitCard({ v, showPatient }: { v: Visit; showPatient?: boolean }) {
  const patient = useStore((s) => s.patients.find((p) => p.id === v.patientId));
  const doctor = userById(v.doctorId);
  const total = visitTotal(v);
  return (
    <Card onPress={() => router.push(`/visits/${v.id}`)} style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <Row gap={6} wrap style={{ flex: 1 }}>
          <Badge text={deptById(v.departmentId).short} />
          <T variant="h3">{v.visitType}</T>
        </Row>
        <StatusBadge status={v.status} />
      </Row>
      {showPatient && patient && (
        <T style={{ fontWeight: '600' }}>
          {patient.name} <T variant="muted">· {patient.id}</T>
        </T>
      )}
      <T numberOfLines={2}>
        <T style={{ fontWeight: '600' }}>{v.diagnosis || v.chiefComplaint}</T>
      </T>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <T variant="small">
          {fmtDate(v.date)}, {fmtTime(v.date)} · {doctor?.name}
        </T>
        {total > 0 && <T variant="small" style={{ fontWeight: '700', color: C.text }}>{fmtMoney(total)}</T>}
      </Row>
      {v.referredTo.length > 0 && (
        <Row gap={4}>
          <Ionicons name="arrow-forward-circle" size={14} color={C.primary} />
          <T variant="small" style={{ color: C.primary }}>
            Referred to {v.referredTo.map((d) => deptById(d).short).join(', ')}
          </T>
        </Row>
      )}
    </Card>
  );
}

import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Avatar, Badge, Button, Card, Chip, Empty, Row, Screen, Stat, T } from '@/components/ui';
import { userById } from '@/data/master';
import { useVisiblePatients } from '@/lib/access';
import { ledgerFor } from '@/lib/billing';
import { dayKey, fmtDateTime, fmtMoney, isToday } from '@/lib/format';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

export default function Billing() {
  const me = useMe()!;
  const patients = useVisiblePatients();
  const visits = useStore((s) => s.visits);
  const payments = useStore((s) => s.payments);
  const [tab, setTab] = useState<'dues' | 'payments'>('dues');

  const d = useMemo(() => {
    const ids = new Set(patients.map((p) => p.id));
    const pays = payments.filter((p) => ids.has(p.patientId)).sort((a, b) => b.at.localeCompare(a.at));
    const month = dayKey(new Date()).slice(0, 7);
    const dues = patients
      .map((p) => ({ p, l: ledgerFor(p.id, visits, payments) }))
      .filter((x) => x.l.due > 0)
      .sort((a, b) => b.l.due - a.l.due);
    return {
      pays,
      dues,
      today: pays.filter((p) => isToday(p.at)).reduce((s, p) => s + p.amount, 0),
      month: pays.filter((p) => p.at.slice(0, 7) === month).reduce((s, p) => s + p.amount, 0),
      outstanding: dues.reduce((s, x) => s + x.l.due, 0),
    };
  }, [patients, visits, payments]);

  return (
    <Screen maxWidth={1000}>
      <Row wrap gap={12}>
        <Stat label="Collected today" value={fmtMoney(d.today)} icon="cash" tone="#16A34A" />
        <Stat label="This month" value={fmtMoney(d.month)} icon="trending-up" tone="#7C3AED" />
        <Stat label={`Outstanding · ${d.dues.length} patients`} value={fmtMoney(d.outstanding)} icon="alert-circle" tone="#D97706" />
      </Row>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <Row gap={6}>
          <Chip label={`Dues (${d.dues.length})`} selected={tab === 'dues'} onPress={() => setTab('dues')} />
          <Chip label={`Payments (${d.pays.length})`} selected={tab === 'payments'} onPress={() => setTab('payments')} />
        </Row>
        <Row gap={8}>
          <Button small variant="secondary" icon="pricetags" title="Fee master" onPress={() => router.push('/billing/fees')} />
          <Button small icon="add" title="Collect payment" onPress={() => router.push('/billing/collect')} />
        </Row>
      </Row>
      {me.role === 'intern' && <T variant="muted">Showing your patients only.</T>}

      {tab === 'dues' &&
        (d.dues.length === 0 ? (
          <Empty icon="checkmark-circle-outline" title="No dues" text="Every patient's account is settled." />
        ) : (
          d.dues.map(({ p, l }) => (
            <Card key={p.id} onPress={() => router.push(`/billing/collect?patientId=${p.id}`)}>
              <Row gap={12}>
                <Avatar name={p.name} size={38} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: '700' }}>{p.name}</T>
                  <T variant="small">
                    {p.id} · billed {fmtMoney(l.billed)} · paid {fmtMoney(l.paid)}
                  </T>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <T style={{ fontWeight: '800', color: '#B45309' }}>{fmtMoney(l.due)}</T>
                  <Badge text="Collect" icon="cash" />
                </View>
              </Row>
            </Card>
          ))
        ))}

      {tab === 'payments' &&
        (d.pays.length === 0 ? (
          <Empty icon="receipt-outline" title="No payments yet" />
        ) : (
          d.pays.slice(0, 60).map((pay) => {
            const p = patients.find((x) => x.id === pay.patientId);
            return (
              <Card key={pay.id} onPress={() => router.push(`/billing/receipt/${pay.id}`)}>
                <Row gap={12}>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontWeight: '700' }}>{p?.name}</T>
                    <T variant="small">
                      {pay.receiptNo} · {pay.mode} · {fmtDateTime(pay.at)} · by {userById(pay.receivedBy)?.name}
                    </T>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T style={{ fontWeight: '800', color: C.primaryDark }}>{fmtMoney(pay.amount)}</T>
                    {pay.concession > 0 && <T variant="small">+ {fmtMoney(pay.concession)} concession</T>}
                  </View>
                </Row>
              </Card>
            );
          })
        ))}
    </Screen>
  );
}

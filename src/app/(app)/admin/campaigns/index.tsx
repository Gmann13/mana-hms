import { router } from 'expo-router';
import { View } from 'react-native';

import { Badge, Button, Card, Empty, Row, Screen, T } from '@/components/ui';
import type { CampaignStatus } from '@/data/types';
import { CAMPAIGN_STATUS } from '@/lib/campaigns';
import { fmtDate, fmtMoney } from '@/lib/format';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';


export default function Campaigns() {
  const me = useMe()!;
  const campaigns = useStore((s) => s.campaigns);
  const patients = useStore((s) => s.patients);
  if (me.role !== 'admin' && me.role !== 'hod') return <Empty icon="lock-closed-outline" title="Admins and HODs only" />;
  const order: CampaignStatus[] = ['active', 'scheduled', 'draft', 'completed'];
  const sorted = [...campaigns].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || b.startDate.localeCompare(a.startDate));

  return (
    <Screen maxWidth={1000}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="muted">Dental camps, school screenings, awareness drives and patient recalls.</T>
        {me.role === 'admin' && <Button small icon="add" title="New campaign" onPress={() => router.push('/admin/campaigns/edit')} />}
      </Row>
      {sorted.map((c) => {
        const s = CAMPAIGN_STATUS[c.status];
        const registered = patients.filter((p) => p.source === c.id).length;
        const pct = c.target ? Math.min(100, Math.round((c.screened / c.target) * 100)) : 0;
        return (
          <Card key={c.id} onPress={() => router.push(`/admin/campaigns/${c.id}`)} style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }} wrap>
              <T variant="h3" style={{ flexShrink: 1 }}>
                {c.name}
              </T>
              <Badge text={s.label} fg={s.fg} bg={s.bg} />
            </Row>
            <T variant="small">
              {c.type} · {fmtDate(c.startDate)}
              {c.endDate !== c.startDate ? ` – ${fmtDate(c.endDate)}` : ''} · {c.location}
            </T>
            {c.target > 0 && (
              <View style={{ gap: 3 }}>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: '#EEF2F6' }}>
                  <View style={{ height: 6, borderRadius: 3, width: `${pct}%`, backgroundColor: C.primary }} />
                </View>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="small">
                    {c.screened} of {c.target} screened · {registered} registered as patients
                  </T>
                  {c.budget > 0 && <T variant="small">Budget {fmtMoney(c.budget)}</T>}
                </Row>
              </View>
            )}
          </Card>
        );
      })}
      {campaigns.length === 0 && <Empty icon="megaphone-outline" title="No campaigns yet" />}
    </Screen>
  );
}

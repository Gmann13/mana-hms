import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { askReason } from '@/components/pickers';
import { Avatar, Badge, Button, Card, Row, Screen, Section, T, type IconName } from '@/components/ui';
import { deptById, ROLE_LABEL } from '@/data/master';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

const TOOLS: { title: string; icon: IconName; text: string; href: string; roles?: string[] }[] = [
  { title: 'Reports', icon: 'bar-chart', text: 'OPD, collections, procedures, intern logbook', href: '/reports' },
  { title: 'Messages', icon: 'chatbubbles', text: 'SMS / WhatsApp reminders and history', href: '/sms' },
  { title: 'Billing', icon: 'wallet', text: 'Dues, payments and receipts', href: '/billing' },
  { title: 'Fee master', icon: 'pricetags', text: 'Procedure price list', href: '/billing/fees' },
  { title: 'Prescription templates', icon: 'medkit', text: 'Saved prescriptions per department', href: '/rx-templates' },
  { title: 'Admin settings', icon: 'settings', text: 'Download reports and manage the app', href: '/admin/settings', roles: ['admin'] },
  { title: 'Accounts', icon: 'people-circle', text: 'Logins for students and staff', href: '/admin/users', roles: ['admin'] },
  { title: 'Inventory', icon: 'cube', text: 'Medicines, consumables, instruments', href: '/admin/inventory', roles: ['admin', 'hod'] },
  { title: 'Campaigns', icon: 'megaphone', text: 'Camps, screenings, recalls', href: '/admin/campaigns', roles: ['admin', 'hod'] },
];

export default function More() {
  const me = useMe()!;
  const { logout, resetDemo, showToast } = useStore();

  return (
    <Screen maxWidth={900}>
      <Card>
        <Row gap={14}>
          <Avatar name={me.name} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="h2">{me.name}</T>
            <T variant="muted">{me.title}</T>
            <Row gap={6} wrap style={{ marginTop: 4 }}>
              <Badge text={ROLE_LABEL[me.role]} />
              {me.role !== 'intern' &&
                me.role !== 'admin' &&
                me.departments.map((d) => <Badge key={d} text={deptById(d).short} fg={C.muted} bg="#F1F5F9" />)}
            </Row>
          </View>
        </Row>
        <Row gap={10} wrap style={{ marginTop: 14 }}>
          <Button title="Switch user" icon="swap-horizontal" variant="secondary" onPress={() => { logout(); router.replace('/login'); }} />
          {me.role === 'admin' && (
            <Button
              title="Reset demo data"
              icon="refresh"
              variant="danger"
              onPress={async () => {
                const comment = await askReason({
                  title: 'Reset demo data?',
                  text: 'This replaces every record with the demo data and empties Deleted records. It can’t be undone. Masters and both logs are kept.',
                  action: 'Reset',
                  danger: true,
                });
                if (!comment) return;
                resetDemo(comment);
                showToast('Demo data reset');
              }}
            />
          )}
        </Row>
      </Card>

      <Section title="Tools">
        {TOOLS.filter((m) => !m.roles || m.roles.includes(me.role)).map((m) => (
          <Pressable key={m.title} onPress={() => router.push(m.href as any)}>
            <Row gap={12} style={{ paddingVertical: 6 }}>
              <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={m.icon} size={19} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '600' }}>{m.title}</T>
                <T variant="small">{m.text}</T>
              </View>
              <Ionicons name="chevron-forward" size={18} color={C.faint} />
            </Row>
          </Pressable>
        ))}
      </Section>

    </Screen>
  );
}

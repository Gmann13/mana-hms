import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, Empty, Row, Screen, T, type IconName } from '@/components/ui';
import { ADMIN_REPORTS, type ReportDef } from '@/lib/adminReports';
import { FORMS } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe } from '@/store';

interface Tile {
  title: string;
  text: string;
  icon: IconName;
  href: string;
}

const MANAGE: Tile[] = [
  { title: 'Accounts', text: 'Logins for students and staff', icon: 'people-circle', href: '/admin/users' },
  { title: 'Fee master', text: 'Procedure price list', icon: 'pricetags', href: '/billing/fees' },
  { title: 'Inventory', text: 'Medicines, consumables, instruments', icon: 'cube', href: '/admin/inventory' },
  { title: 'Campaigns', text: 'Camps, screenings, recalls', icon: 'megaphone', href: '/admin/campaigns' },
  { title: 'Messages', text: 'Reminders, history and templates', icon: 'chatbubbles', href: '/sms' },
  { title: 'Prescription templates', text: 'Saved prescriptions per department', icon: 'medkit', href: '/rx-templates' },
  { title: 'Deleted records', text: 'Restore deleted records or erase them', icon: 'trash', href: '/admin/trash' },
];
const GROUPS: ReportDef['group'][] = ['Main reports', 'Money', 'Clinical', 'Operations', 'Security'];

const MASTERS: Tile[] = [
  { title: 'Departments', text: 'Add, rename or hide departments', icon: 'business', href: '/admin/masters/departments' },
  ...FORMS.map((f) => ({ title: f.title, text: f.text, icon: f.icon, href: `/admin/masters/${f.id}` })),
];

/** Admin home: downloadable reports, form setup, then everything else the admin manages. */
export default function AdminSettings() {
  const me = useMe()!;
  if (me.role !== 'admin') return <Empty icon="lock-closed-outline" title="Admins only" />;

  return (
    <Screen>
      <View style={{ gap: 2 }}>
        <T variant="h2">Reports</T>
        <T variant="muted">Open a report to choose dates, preview it and download it as Excel or PDF.</T>
      </View>
      {GROUPS.map((g) => (
        <Tiles
          key={g}
          title={g}
          tiles={ADMIN_REPORTS.filter((r) => r.group === g).map((r) => ({ title: r.title, text: r.text, icon: r.icon, href: `/admin/reports/${r.id}` }))}
        />
      ))}
      <View style={{ height: 6 }} />
      <View style={{ gap: 2 }}>
        <T variant="h2">Masters</T>
        <T variant="muted">Choose a form to change its dropdown options, show or hide fields, and add your own.</T>
      </View>
      <Tiles tiles={MASTERS} />
      <View style={{ height: 6 }} />
      <T variant="h2">Manage</T>
      <Tiles tiles={MANAGE} />
    </Screen>
  );
}

function Tiles({ title, tiles }: { title?: string; tiles: Tile[] }) {
  return (
    <View style={{ gap: 8 }}>
      {title && <T variant="label">{title}</T>}
      <Row wrap gap={10} style={{ alignItems: 'stretch' }}>
        {tiles.map((t) => (
          <Card key={t.href} onPress={() => router.push(t.href as any)} style={{ flexGrow: 1, flexBasis: 300, paddingVertical: 12 }}>
            <Row gap={12}>
              <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={t.icon} size={19} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '600' }}>{t.title}</T>
                <T variant="small">{t.text}</T>
              </View>
              <Ionicons name="chevron-forward" size={18} color={C.faint} />
            </Row>
          </Card>
        ))}
      </Row>
    </View>
  );
}

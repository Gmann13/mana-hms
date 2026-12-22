import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Badge, Card, Row, T } from '@/components/ui';
import { ROLE_LABEL } from '@/data/master';
import type { Role } from '@/data/types';
import { C } from '@/lib/theme';
import { useHydrated, useMe, useStore } from '@/store';

const GROUPS: { role: Role[]; title: string; hint: string }[] = [
  { role: ['intern'], title: 'Interns', hint: 'See only their attached patients; register, record visits, book, collect fees' },
  { role: ['pg'], title: 'PG Students', hint: 'Verify intern records in their department' },
  { role: ['hod', 'faculty'], title: 'Faculty & HODs', hint: 'Final approval of clinical records' },
  { role: ['admin'], title: 'Administration', hint: 'Accounts, inventory, campaigns' },
];

/** Demo sign-in: pick any user to see the app as that role. */
export default function Login() {
  const hydrated = useHydrated();
  const me = useMe();
  const login = useStore((s) => s.login);
  const users = useStore((s) => s.users);
  const insets = useSafeAreaInsets();

  if (hydrated && me) return <Redirect href="/dashboard" />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ alignItems: 'center', paddingBottom: 40 }}>
      <View style={{ width: '100%', backgroundColor: C.sidebar, paddingTop: insets.top + 36, paddingBottom: 56, alignItems: 'center', paddingHorizontal: 20 }}>
        <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <Ionicons name="medkit" size={28} color="#fff" />
        </View>
        <T variant="h1" style={{ color: '#fff' }}>
          MANA Health
        </T>
        <T style={{ color: '#B7D7D3', textAlign: 'center' }}>Dental College & Hospital Management</T>
      </View>

      <View style={{ width: '100%', maxWidth: 760, paddingHorizontal: 14, marginTop: -32, gap: 14 }}>
        <Card style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }}>
          <Ionicons name="flask" size={20} color="#92400E" />
          <T style={{ flex: 1, color: '#92400E' }}>Prototype mode: pick any user below to sign in as that role. No password needed.</T>
        </Card>

        {GROUPS.map((g) => (
          <Card key={g.title} style={{ gap: 4 }}>
            <T variant="h3">{g.title}</T>
            <T variant="muted" style={{ marginBottom: 6 }}>
              {g.hint}
            </T>
            {users.filter((u) => u.active && g.role.includes(u.role)).map((u) => (
              <Pressable
                key={u.id}
                onPress={() => {
                  login(u.id);
                  router.replace('/dashboard');
                }}
                style={({ pressed, hovered }: any) => [
                  { paddingVertical: 10, paddingHorizontal: 8, borderRadius: 10 },
                  (pressed || hovered) && { backgroundColor: C.primarySoft },
                ]}>
                <Row gap={12}>
                  <Avatar name={u.name} size={38} />
                  <View style={{ flex: 1 }}>
                    <T style={{ fontWeight: '600' }}>{u.name}</T>
                    <T variant="small">{u.title}</T>
                  </View>
                  <Badge text={ROLE_LABEL[u.role]} />
                  <Ionicons name="chevron-forward" size={16} color={C.faint} />
                </Row>
              </Pressable>
            ))}
          </Card>
        ))}
      </View>
    </ScrollView>
  );
}

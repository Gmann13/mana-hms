import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ROLE_LABEL } from '@/data/master';
import { C, useLayout } from '@/lib/theme';
import { needsMyAction } from '@/lib/workflow';
import { useMe, useStore } from '@/store';
import { Avatar, type IconName } from './ui';

interface Item {
  href: string;
  label: string;
  icon: IconName;
  iconOn: IconName;
}

const ITEMS: (Item & { sidebarOnly?: boolean })[] = [
  { href: '/dashboard', label: 'Home', icon: 'home-outline', iconOn: 'home' },
  { href: '/patients', label: 'Patients', icon: 'people-outline', iconOn: 'people' },
  { href: '/schedule', label: 'Schedule', icon: 'calendar-outline', iconOn: 'calendar' },
  { href: '/inbox', label: 'Inbox', icon: 'checkmark-done-circle-outline', iconOn: 'checkmark-done-circle' },
  { href: '/billing', label: 'Billing', icon: 'wallet-outline', iconOn: 'wallet', sidebarOnly: true },
  { href: '/reports', label: 'Reports', icon: 'bar-chart-outline', iconOn: 'bar-chart', sidebarOnly: true },
  { href: '/sms', label: 'Messages', icon: 'chatbubbles-outline', iconOn: 'chatbubbles', sidebarOnly: true },
  { href: '/more', label: 'More', icon: 'grid-outline', iconOn: 'grid' },
];

/** Admin section of the sidebar (HODs get read access to inventory and campaigns). */
const ADMIN_ITEMS: (Item & { roles: string[] })[] = [
  { href: '/admin/settings', label: 'Admin settings', icon: 'settings-outline', iconOn: 'settings', roles: ['admin'] },
  { href: '/admin/users', label: 'Accounts', icon: 'people-circle-outline', iconOn: 'people-circle', roles: ['admin'] },
  { href: '/admin/inventory', label: 'Inventory', icon: 'cube-outline', iconOn: 'cube', roles: ['admin', 'hod'] },
  { href: '/admin/campaigns', label: 'Campaigns', icon: 'megaphone-outline', iconOn: 'megaphone', roles: ['admin', 'hod'] },
];

/** Jump to a top-level section, clearing any screens stacked on top. */
export function goSection(href: string) {
  if (router.canDismiss()) router.dismissAll();
  router.replace(href as any);
}

function useInboxCount() {
  const me = useMe();
  return useStore((s) => (me ? s.visits.filter((v) => needsMyAction(me, v)).length : 0));
}

const isActive = (path: string, href: string) =>
  path === href || path.startsWith(href + '/') || (href === '/admin/settings' && /^\/admin\/(reports\/|masters\/|trash)/.test(path));

export function BottomNav() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const count = useInboxCount();

  const tab = (it: Item) => {
    const on = isActive(path, it.href);
    return (
      <Pressable key={it.href} onPress={() => goSection(it.href)} style={s.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}>
        <View>
          <Ionicons name={on ? it.iconOn : it.icon} size={23} color={on ? C.primary : C.muted} />
          {it.href === '/inbox' && count > 0 && <Dot n={count} />}
        </View>
        <Text style={[s.tabText, on && { color: C.primary, fontWeight: '700' }]}>{it.label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[s.bottom, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      {ITEMS.filter((it) => !it.sidebarOnly).map(tab)}
    </View>
  );
}

export function SideNav() {
  const path = usePathname();
  const me = useMe()!;
  const count = useInboxCount();
  const { isDesktop } = useLayout();
  const insets = useSafeAreaInsets();
  const compact = !isDesktop; // tablets get an icon rail

  return (
    <View style={[s.side, { width: compact ? 76 : 240, paddingTop: insets.top + 16 }]}>
      <View style={[s.brand, compact && { justifyContent: 'center' }]}>
        <View style={s.logo}>
          <Ionicons name="medkit" size={18} color="#fff" />
        </View>
        {!compact && (
          <View>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>MANA Health</Text>
            <Text style={{ color: '#9CC9C3', fontSize: 11.5 }}>Dental College & Hospital</Text>
          </View>
        )}
      </View>

      <Pressable onPress={() => router.push('/patients/new')} style={[s.sideCta, compact && { paddingHorizontal: 0 }]}>
        <Ionicons name="person-add" size={18} color={C.sidebar} />
        {!compact && <Text style={{ color: C.sidebar, fontWeight: '700' }}>Register patient</Text>}
      </Pressable>

      <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 4, marginTop: 8 }} showsVerticalScrollIndicator={false}>
        {[...ITEMS, ...ADMIN_ITEMS.filter((a) => a.roles.includes(me.role))].map((it, idx) => {
          const on = isActive(path, it.href);
          return (
            <View key={it.href}>
            {idx === ITEMS.length && !compact && <Text style={s.group}>ADMIN</Text>}
            {idx === ITEMS.length && compact && <View style={{ height: 1, backgroundColor: '#ffffff22', marginVertical: 6 }} />}
            <Pressable
              onPress={() => goSection(it.href)}
              style={({ hovered }: any) => [s.sideItem, compact && { justifyContent: 'center' }, on && s.sideItemOn, hovered && !on && { backgroundColor: '#ffffff12' }]}>
              <View>
                <Ionicons name={on ? it.iconOn : it.icon} size={20} color={on ? '#fff' : '#B7D7D3'} />
                {compact && it.href === '/inbox' && count > 0 && <Dot n={count} />}
              </View>
              {!compact && <Text style={[s.sideText, on && { color: '#fff' }]}>{it.label === 'Home' ? 'Dashboard' : it.label}</Text>}
              {!compact && it.href === '/inbox' && count > 0 && (
                <View style={s.pill}>
                  <Text style={{ color: C.sidebar, fontSize: 12, fontWeight: '800' }}>{count}</Text>
                </View>
              )}
            </Pressable>
            </View>
          );
        })}
      </ScrollView>

      <View style={{ flex: 1 }} />
      <Pressable onPress={() => goSection('/more')} style={[s.me, compact && { justifyContent: 'center' }]}>
        <Avatar name={me.name} size={34} color="#5EEAD4" />
        {!compact && (
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontWeight: '600' }} numberOfLines={1}>
              {me.name}
            </Text>
            <Text style={{ color: '#9CC9C3', fontSize: 12 }}>{ROLE_LABEL[me.role]}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

function Dot({ n }: { n: number }) {
  return (
    <View style={s.dot}>
      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>{n > 99 ? '99+' : n}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  bottom: {
    flexDirection: 'row',
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderColor: C.border,
    paddingTop: 6,
  },
  tab: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2 },
  tabText: { fontSize: 11.5, color: C.muted, fontWeight: '500' },
  dot: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  side: { backgroundColor: C.sidebar, paddingHorizontal: 12, paddingBottom: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6, marginBottom: 20 },
  logo: { width: 34, height: 34, borderRadius: 9, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  sideCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#5EEAD4',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 9 },
  sideItemOn: { backgroundColor: '#ffffff22' },
  sideText: { color: '#B7D7D3', fontSize: 14.5, fontWeight: '600', flex: 1 },
  group: { color: '#7FB5AE', fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginTop: 12, marginBottom: 4, paddingHorizontal: 12 },
  pill: { backgroundColor: '#5EEAD4', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
  me: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 10, backgroundColor: '#ffffff10' },
});

/** Go back, or to a sensible section if this screen was opened directly (e.g. a web link). */
export function goBack(fallback = '/dashboard') {
  if (router.canGoBack()) router.back();
  else goSection(fallback);
}

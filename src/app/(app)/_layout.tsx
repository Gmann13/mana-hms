import { Redirect, Stack } from 'expo-router';
import { View } from 'react-native';

import { BottomNav, SideNav } from '@/components/nav';
import { ReasonHost } from '@/components/pickers';
import { C, useLayout } from '@/lib/theme';
import { useHydrated, useMe } from '@/store';

/**
 * Signed-in shell. Phones get bottom navigation; tablets and desktops get a
 * side rail / sidebar. Screens inside are a normal stack.
 */
export default function AppLayout() {
  const hydrated = useHydrated();
  const me = useMe();
  const { useSidebar } = useLayout();

  if (!hydrated) return null;
  if (!me) return <Redirect href="/login" />;

  return (
    <View style={{ flex: 1, flexDirection: useSidebar ? 'row' : 'column', backgroundColor: C.bg }}>
      {useSidebar && <SideNav />}
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: C.surface },
            headerTitleStyle: { fontWeight: '700', color: C.text },
            headerTintColor: C.primary,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: C.bg },
          }}>
          <Stack.Screen name="dashboard" options={{ title: 'Dashboard' }} />
          <Stack.Screen name="patients/index" options={{ title: 'Patients' }} />
          <Stack.Screen name="patients/new" options={{ title: 'Register Patient' }} />
          <Stack.Screen name="patients/[id]" options={{ title: 'Patient File' }} />
          <Stack.Screen name="visits/new" options={{ title: 'Record Visit' }} />
          <Stack.Screen name="visits/[id]" options={{ title: 'Visit Record' }} />
          <Stack.Screen name="inbox" options={{ title: 'Sign-off Inbox' }} />
          <Stack.Screen name="more" options={{ title: 'More' }} />
          <Stack.Screen name="schedule" options={{ title: 'Schedule' }} />
          <Stack.Screen name="appointments/new" options={{ title: 'Book Appointment' }} />
          <Stack.Screen name="billing/index" options={{ title: 'Billing' }} />
          <Stack.Screen name="billing/collect" options={{ title: 'Collect Payment' }} />
          <Stack.Screen name="billing/receipt/[id]" options={{ title: 'Receipt' }} />
          <Stack.Screen name="billing/fees" options={{ title: 'Fee Master' }} />
          <Stack.Screen name="files/new" options={{ title: 'Add Attachment' }} />
          <Stack.Screen name="files/[id]" options={{ title: 'Attachment' }} />
          <Stack.Screen name="consent/new" options={{ title: 'Consent Form' }} />
          <Stack.Screen name="consent/[id]" options={{ title: 'Consent' }} />
          <Stack.Screen name="plans/edit" options={{ title: 'Treatment Plan' }} />
          <Stack.Screen name="plans/[id]" options={{ title: 'Treatment Plan' }} />
          <Stack.Screen name="rx-templates" options={{ title: 'Prescription Templates' }} />
          <Stack.Screen name="reports" options={{ title: 'Reports' }} />
          <Stack.Screen name="sms/index" options={{ title: 'Messages' }} />
          <Stack.Screen name="sms/compose" options={{ title: 'Message' }} />
          <Stack.Screen name="admin/settings" options={{ title: 'Admin Settings' }} />
          <Stack.Screen name="admin/reports/[id]" options={{ title: 'Report' }} />
          <Stack.Screen name="admin/masters/[id]" options={{ title: 'Masters' }} />
          <Stack.Screen name="admin/trash" options={{ title: 'Deleted Records' }} />
          <Stack.Screen name="admin/users" options={{ title: 'Accounts' }} />
          <Stack.Screen name="admin/inventory/index" options={{ title: 'Inventory' }} />
          <Stack.Screen name="admin/inventory/[id]" options={{ title: 'Item' }} />
          <Stack.Screen name="admin/campaigns/index" options={{ title: 'Campaigns' }} />
          <Stack.Screen name="admin/campaigns/edit" options={{ title: 'Campaign' }} />
          <Stack.Screen name="admin/campaigns/[id]" options={{ title: 'Campaign' }} />
        </Stack>
      </View>
      {!useSidebar && <BottomNav />}
      <ReasonHost />
    </View>
  );
}

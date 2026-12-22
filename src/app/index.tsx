import { Redirect } from 'expo-router';

import { useHydrated, useMe } from '@/store';

export default function Index() {
  const hydrated = useHydrated();
  const me = useMe();
  if (!hydrated) return null;
  return <Redirect href={me ? '/dashboard' : '/login'} />;
}

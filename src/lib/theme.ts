import { useWindowDimensions } from 'react-native';

import type { VisitStatus } from '@/data/types';

export const C = {
  primary: '#0F766E',
  primaryDark: '#115E59',
  primarySoft: '#E6F4F1',
  bg: '#F4F6F8',
  surface: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  faint: '#94A3B8',
  border: '#E2E8F0',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  sidebar: '#0B3B37',
};

export const STATUS_COLORS: Record<VisitStatus, { fg: string; bg: string }> = {
  pending_verification: { fg: '#92400E', bg: '#FEF3C7' },
  pending_approval: { fg: '#1E40AF', bg: '#DBEAFE' },
  approved: { fg: '#166534', bg: '#DCFCE7' },
  returned: { fg: '#991B1B', bg: '#FEE2E2' },
};

export const R = { sm: 6, md: 10, lg: 14 };

/**
 * Layout breakpoints:
 *  phone   < 640   bottom navigation, single column
 *  tablet  640–1023  side rail, two columns where useful
 *  desktop >= 1024  full sidebar
 */
export function useLayout() {
  const { width } = useWindowDimensions();
  return {
    width,
    isPhone: width < 640,
    isTablet: width >= 640 && width < 1024,
    isDesktop: width >= 1024,
    useSidebar: width >= 640,
    twoCol: width >= 900,
  };
}

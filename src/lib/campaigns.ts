import type { CampaignStatus } from '@/data/types';

export const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; fg: string; bg: string }> = {
  draft: { label: 'Draft', fg: '#475569', bg: '#F1F5F9' },
  scheduled: { label: 'Scheduled', fg: '#1E40AF', bg: '#DBEAFE' },
  active: { label: 'Active', fg: '#166534', bg: '#DCFCE7' },
  completed: { label: 'Completed', fg: '#6B21A8', bg: '#F3E8FF' },
};

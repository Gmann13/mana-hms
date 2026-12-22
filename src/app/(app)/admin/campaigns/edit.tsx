import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { goBack } from '@/components/nav';
import { DateField } from '@/components/pickers';
import { Button, ChipSelect, FieldRow, FooterBar, Input, Screen, Section, T } from '@/components/ui';
import { DEPARTMENTS } from '@/data/master';
import type { Campaign, CampaignType } from '@/data/types';
import { dayKey } from '@/lib/format';
import { C } from '@/lib/theme';
import { useStore } from '@/store';

const TYPES: CampaignType[] = ['Dental camp', 'School screening', 'Awareness', 'Recall'];

export default function EditCampaign() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useStore((s) => s.campaigns.find((c) => c.id === id));
  const saveCampaign = useStore((s) => s.saveCampaign);
  const showToast = useStore((s) => s.showToast);
  const today = dayKey(new Date());
  const [f, setF] = useState<Omit<Campaign, 'id' | 'createdBy'>>(
    existing ?? {
      name: '',
      type: 'Dental camp',
      status: 'draft',
      startDate: today,
      endDate: today,
      location: '',
      budget: 0,
      target: 100,
      screened: 0,
      message: 'Free dental check-up camp by {hospital}: {campaign}, {date} at {place}. All are welcome.',
    },
  );
  const [error, setError] = useState('');
  const num = (t: string) => Number(t.replace(/\D/g, '')) || 0;

  const save = () => {
    if (!f.name.trim() || !f.location.trim()) return setError('Name and location are required');
    if (f.endDate < f.startDate) return setError('End date is before start date');
    const c = saveCampaign({ ...f, id: existing?.id, name: f.name.trim() });
    showToast(existing ? 'Campaign updated' : 'Campaign created');
    router.replace(`/admin/campaigns/${c.id}`);
  };

  return (
    <Screen
      maxWidth={820}
      footer={
        <FooterBar>
          <Button title="Cancel" variant="secondary" onPress={() => goBack('/admin/campaigns')} />
          <Button title="Save campaign" icon="checkmark" onPress={save} />
        </FooterBar>
      }>
      <Stack.Screen options={{ title: existing ? 'Edit Campaign' : 'New Campaign' }} />
      {!!error && (
        <View style={{ backgroundColor: C.dangerSoft, borderRadius: 10, padding: 12 }}>
          <T style={{ color: C.danger }}>• {error}</T>
        </View>
      )}
      <Section title="Campaign">
        <Input label="Name" required value={f.name} onChangeText={(t) => setF({ ...f, name: t })} placeholder="e.g. Rural dental camp – Mulshi" />
        <ChipSelect label="Type" value={f.type} onChange={(t: CampaignType) => setF({ ...f, type: t })} options={TYPES.map((t) => ({ value: t, label: t }))} />
        <Input label="Location" required value={f.location} onChangeText={(t) => setF({ ...f, location: t })} />
        <FieldRow>
          <DateField label="Start" value={f.startDate} onChange={(d) => d && setF({ ...f, startDate: d })} />
          <DateField label="End" value={f.endDate} onChange={(d) => d && setF({ ...f, endDate: d })} />
        </FieldRow>
        <ChipSelect label="Lead department" value={f.departmentId} onChange={(d) => setF({ ...f, departmentId: d })} options={DEPARTMENTS.map((d) => ({ value: d.id, label: d.short }))} />
        <ChipSelect
          label="Status"
          value={f.status}
          onChange={(s) => setF({ ...f, status: s })}
          options={(['draft', 'scheduled', 'active', 'completed'] as const).map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))}
        />
      </Section>
      <Section title="Targets & budget">
        <FieldRow basis={140}>
          <Input label="Target people" value={String(f.target || '')} onChangeText={(t) => setF({ ...f, target: num(t) })} keyboardType="number-pad" />
          <Input label="Budget (₹)" value={String(f.budget || '')} onChangeText={(t) => setF({ ...f, budget: num(t) })} keyboardType="number-pad" />
          {f.type === 'Recall' && (
            <Input label="Recall patients not seen for (months)" value={String(f.recallMonths ?? '')} onChangeText={(t) => setF({ ...f, recallMonths: num(t) || undefined })} keyboardType="number-pad" />
          )}
        </FieldRow>
      </Section>
      <Section title="Invitation message">
        <Input value={f.message ?? ''} onChangeText={(t) => setF({ ...f, message: t })} multiline />
        <T variant="small">Placeholders: {'{name} {campaign} {date} {place} {hospital}'}. Sent from the campaign page.</T>
      </Section>
      <Section title="Notes">
        <Input value={f.notes ?? ''} onChangeText={(t) => setF({ ...f, notes: t })} multiline placeholder="Team, outcomes, follow-up plan…" />
      </Section>
    </Screen>
  );
}

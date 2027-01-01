import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CustomSection } from '@/components/customFields';
import { goBack } from '@/components/nav';
import { askReason, DateField } from '@/components/pickers';
import { Button, ChipSelect, FieldRow, FooterBar, Input, Screen, Section, T } from '@/components/ui';
import type { Campaign, CampaignType } from '@/data/types';
import { dayKey } from '@/lib/format';
import { cleanCustom, useDefaultOption, useDepartmentOptions, useFormSetup, useOptions } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useStore, withReason } from '@/store';

export default function EditCampaign() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useStore((s) => s.campaigns.find((c) => c.id === id));
  const saveCampaign = useStore((s) => s.saveCampaign);
  const showToast = useStore((s) => s.showToast);
  const today = dayKey(new Date());
  const setup = useFormSetup('campaign');
  const firstType = useDefaultOption('campaignType', 'Dental camp');
  const [f, setF] = useState<Omit<Campaign, 'id' | 'createdBy'>>(
    existing ?? {
      name: '',
      type: firstType,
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
  const types = useOptions('campaignType', f.type);
  const departments = useDepartmentOptions(f.departmentId);
  const [error, setError] = useState('');
  const num = (t: string) => Number(t.replace(/\D/g, '')) || 0;

  const save = async () => {
    if (!f.name.trim() || !f.location.trim()) return setError('Name and location are required');
    if (f.endDate < f.startDate) return setError('End date is before start date');
    const [missing] = setup.check({ ...f }, f.custom);
    if (missing) return setError(missing);
    const comment = existing ? await askReason({ title: `Save changes to ${existing.name}?` }) : '';
    if (comment === undefined) return;
    const write = () => saveCampaign({ ...f, id: existing?.id, name: f.name.trim(), custom: cleanCustom(f.custom) });
    const c = existing ? withReason(comment, write) : write();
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
        <ChipSelect label="Type" value={f.type} onChange={(t: CampaignType) => setF({ ...f, type: t })} options={types} />
        <Input label="Location" required value={f.location} onChangeText={(t) => setF({ ...f, location: t })} />
        <FieldRow>
          <DateField label="Start" value={f.startDate} onChange={(d) => d && setF({ ...f, startDate: d })} />
          <DateField label="End" value={f.endDate} onChange={(d) => d && setF({ ...f, endDate: d })} />
        </FieldRow>
        {setup.on('departmentId') && (
          <ChipSelect label="Lead department" required={setup.req('departmentId')} value={f.departmentId} onChange={(d) => setF({ ...f, departmentId: d })} options={departments} />
        )}
        <ChipSelect
          label="Status"
          value={f.status}
          onChange={(s) => setF({ ...f, status: s })}
          options={(['draft', 'scheduled', 'active', 'completed'] as const).map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))}
        />
      </Section>
      {(setup.on('target') || setup.on('budget') || f.type === 'Recall') && (
        <Section title="Targets & budget">
          <FieldRow basis={140}>
            {setup.on('target') && <Input label="Target people" required={setup.req('target')} value={String(f.target || '')} onChangeText={(t) => setF({ ...f, target: num(t) })} keyboardType="number-pad" />}
            {setup.on('budget') && <Input label="Budget (₹)" required={setup.req('budget')} value={String(f.budget || '')} onChangeText={(t) => setF({ ...f, budget: num(t) })} keyboardType="number-pad" />}
            {f.type === 'Recall' && (
              <Input label="Recall patients not seen for (months)" value={String(f.recallMonths ?? '')} onChangeText={(t) => setF({ ...f, recallMonths: num(t) || undefined })} keyboardType="number-pad" />
            )}
          </FieldRow>
        </Section>
      )}
      {setup.on('message') && (
        <Section title={`Invitation message${setup.req('message') ? ' *' : ''}`}>
          <Input value={f.message ?? ''} onChangeText={(t) => setF({ ...f, message: t })} multiline />
          <T variant="small">Placeholders: {'{name} {campaign} {date} {place} {hospital}'}. Sent from the campaign page.</T>
        </Section>
      )}
      <CustomSection form="campaign" value={f.custom} onChange={(custom) => setF({ ...f, custom })} />
      {setup.on('notes') && (
        <Section title={`Notes${setup.req('notes') ? ' *' : ''}`}>
          <Input value={f.notes ?? ''} onChangeText={(t) => setF({ ...f, notes: t })} multiline placeholder="Team, outcomes, follow-up plan…" />
        </Section>
      )}
    </Screen>
  );
}

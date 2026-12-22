import { goBack } from '@/components/nav';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, ChipSelect, Columns, FieldRow, FooterBar, Input, Row, Screen, Section, T } from '@/components/ui';
import { DEPARTMENTS, MEDICAL_CONDITIONS } from '@/data/master';
import type { DepartmentId, Gender } from '@/data/types';
import { ageFromDob, makePatientId, parseDMY } from '@/lib/format';
import { C } from '@/lib/theme';
import { useStore } from '@/store';

export default function NewPatient() {
  const params = useLocalSearchParams<{ returnTo?: string; date?: string }>();
  const addPatient = useStore((s) => s.addPatient);
  const showToast = useStore((s) => s.showToast);
  const patients = useStore((s) => s.patients);
  const existingIds = patients.map((p) => p.id);
  const campaigns = useStore((s) => s.campaigns);
  const liveCampaigns = campaigns.filter((c) => c.status === 'active' || c.status === 'scheduled');

  const [f, setF] = useState({
    name: '',
    mobile: '',
    email: '',
    dob: '',
    age: '',
    gender: undefined as Gender | undefined,
    bloodGroup: undefined as string | undefined,
    address: '',
    departmentId: 'opd' as DepartmentId,
    medicalConditions: [] as string[],
    allergies: '',
    currentMedications: '',
    preferredLanguage: 'English',
    contactPreference: 'SMS' as 'SMS' | 'WhatsApp' | 'Call',
    consentGiven: false,
    source: 'walk-in',
  });
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const dobIso = parseDMY(f.dob);
  const age = dobIso ? ageFromDob(dobIso) : Number(f.age);

  const save = () => {
    const e: string[] = [];
    if (!f.name.trim()) e.push('Name is required');
    if (!/^\d{10}$/.test(f.mobile)) e.push('Mobile must be 10 digits');
    if (f.dob && !dobIso) e.push('Date of birth must be DD/MM/YYYY');
    if (!dobIso && !(age > 0 && age < 120)) e.push('Enter date of birth or age');
    if (!f.gender) e.push('Select gender');
    if (!f.consentGiven) e.push('Patient consent is required');
    setErrors(e);
    if (e.length) return;

    const p = addPatient({
      name: f.name.trim(),
      mobile: f.mobile,
      email: f.email.trim() || undefined,
      dob: dobIso,
      age,
      gender: f.gender!,
      bloodGroup: f.bloodGroup,
      address: f.address.trim() || undefined,
      departmentId: f.departmentId,
      medicalConditions: f.medicalConditions,
      allergies: f.allergies.trim() || undefined,
      currentMedications: f.currentMedications.trim() || undefined,
      preferredLanguage: f.preferredLanguage,
      contactPreference: f.contactPreference,
      consentGiven: true,
      consentAt: new Date().toISOString(),
      source: f.source,
    });
    showToast(`Registered ${p.name} · ID ${p.id}`);
    if (params.returnTo === 'appointment') {
      router.replace({ pathname: '/appointments/new', params: { patientId: p.id, ...(params.date ? { date: params.date } : {}) } });
    } else {
      router.replace(`/patients/${p.id}`);
    }
  };

  return (
    <Screen
      maxWidth={1000}
      footer={
        <FooterBar>
          <Button title="Cancel" variant="secondary" onPress={() => goBack('/patients')} />
          <Button title="Register patient" icon="checkmark" onPress={save} />
        </FooterBar>
      }>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <T variant="muted">Patient ID will be generated as</T>
        <T style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>{makePatientId(new Date(), existingIds)}</T>
      </Row>

      {errors.length > 0 && (
        <View style={{ backgroundColor: C.dangerSoft, borderRadius: 10, padding: 12, gap: 2 }}>
          {errors.map((e) => (
            <T key={e} style={{ color: C.danger }}>
              • {e}
            </T>
          ))}
        </View>
      )}

      <Columns>
        <Section title="Basic details">
          <Input label="Full name" required value={f.name} onChangeText={(t) => set('name', t)} placeholder="e.g. Aarav Sharma" autoCapitalize="words" />
          <FieldRow>
            <Input
              label="Mobile"
              required
              value={f.mobile}
              onChangeText={(t) => set('mobile', t.replace(/\D/g, '').slice(0, 10))}
              keyboardType="phone-pad"
              placeholder="10-digit number"
            />
            <Input label="Email" value={f.email} onChangeText={(t) => set('email', t)} keyboardType="email-address" autoCapitalize="none" placeholder="optional" />
          </FieldRow>
          <FieldRow>
            <Input label="Date of birth" value={f.dob} onChangeText={(t) => set('dob', t)} placeholder="DD/MM/YYYY" hint={dobIso ? `Age ${age} years` : undefined} />
            <Input
              label="Age"
              required={!dobIso}
              value={dobIso ? String(age) : f.age}
              editable={!dobIso}
              onChangeText={(t) => set('age', t.replace(/\D/g, '').slice(0, 3))}
              keyboardType="number-pad"
              placeholder="years"
            />
          </FieldRow>
          <ChipSelect
            label="Gender"
            required
            value={f.gender}
            onChange={(v) => set('gender', v)}
            options={(['Male', 'Female', 'Other'] as const).map((g) => ({ value: g, label: g }))}
          />
          <ChipSelect
            label="Blood group"
            value={f.bloodGroup}
            onChange={(v) => set('bloodGroup', v)}
            options={['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((g) => ({ value: g, label: g }))}
          />
          <Input label="Address" value={f.address} onChangeText={(t) => set('address', t)} multiline placeholder="optional" />
        </Section>

        <View style={{ gap: 14 }}>
          <Section title="Medical details">
            <ChipSelect
              label="Medical history"
              value={f.medicalConditions}
              onChange={(v) => set('medicalConditions', v)}
              options={MEDICAL_CONDITIONS.map((c) => ({ value: c, label: c }))}
            />
            <Input label="Allergies" value={f.allergies} onChangeText={(t) => set('allergies', t)} placeholder="e.g. Penicillin, latex" />
            <Input label="Current medications" value={f.currentMedications} onChangeText={(t) => set('currentMedications', t)} placeholder="optional" />
          </Section>

          <Section title="Routing & preferences">
            <ChipSelect
              label="Department"
              value={f.departmentId}
              onChange={(v) => set('departmentId', v)}
              options={DEPARTMENTS.map((d) => ({ value: d.id, label: d.short }))}
            />
            <ChipSelect
              label="Came from"
              value={f.source}
              onChange={(v) => set('source', v)}
              options={[
                { value: 'walk-in', label: 'Walk-in' },
                { value: 'referral', label: 'Referral' },
                ...liveCampaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <ChipSelect
              label="Preferred language"
              value={f.preferredLanguage}
              onChange={(v) => set('preferredLanguage', v)}
              options={['English', 'Hindi', 'Marathi'].map((l) => ({ value: l, label: l }))}
            />
            <ChipSelect
              label="Contact by"
              value={f.contactPreference}
              onChange={(v) => set('contactPreference', v)}
              options={(['SMS', 'WhatsApp', 'Call'] as const).map((l) => ({ value: l, label: l }))}
            />
          </Section>

          <Pressable
            onPress={() => set('consentGiven', !f.consentGiven)}
            style={{
              flexDirection: 'row',
              gap: 12,
              padding: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: f.consentGiven ? C.primary : C.border,
              backgroundColor: f.consentGiven ? C.primarySoft : C.surface,
            }}>
            <Ionicons name={f.consentGiven ? 'checkbox' : 'square-outline'} size={22} color={f.consentGiven ? C.primary : C.muted} />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '600' }}>
                General consent <T style={{ color: C.danger }}>*</T>
              </T>
              <T variant="muted">
                Patient agrees to examination and treatment by students under faculty supervision, and to records being used for teaching.
              </T>
            </View>
          </Pressable>
        </View>
      </Columns>
    </Screen>
  );
}

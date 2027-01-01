import { CustomSection } from '@/components/customFields';
import { goBack } from '@/components/nav';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { askReason } from '@/components/pickers';
import { Button, ChipSelect, Columns, Empty, FieldRow, FooterBar, Input, Row, Screen, Section, T } from '@/components/ui';
import type { CustomValues, DepartmentId, Gender, Patient } from '@/data/types';
import { ageFromDob, makePatientId, parseDMY, toDate } from '@/lib/format';
import { cleanCustom, useDefaultOption, useDepartmentOptions, useFormSetup, useOptions } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

const pad = (n: number) => String(n).padStart(2, '0');
/** A saved patient as form values. */
function editable(p: Patient) {
  const d = p.dob ? toDate(p.dob) : undefined;
  return {
    name: p.name,
    mobile: p.mobile,
    email: p.email ?? '',
    dob: d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : '',
    age: String(p.age),
    gender: p.gender,
    bloodGroup: p.bloodGroup,
    address: p.address ?? '',
    departmentId: p.departmentId,
    medicalConditions: p.medicalConditions,
    allergies: p.allergies ?? '',
    currentMedications: p.currentMedications ?? '',
    preferredLanguage: p.preferredLanguage ?? '',
    contactPreference: p.contactPreference ?? '',
    consentGiven: p.consentGiven,
    source: p.source,
  };
}

/** Register a patient, or with ?id=… correct their details (admins only). */
export default function NewPatient() {
  const params = useLocalSearchParams<{ returnTo?: string; date?: string; id?: string }>();
  const me = useMe()!;
  const updateRecord = useStore((s) => s.updateRecord);
  const addPatient = useStore((s) => s.addPatient);
  const showToast = useStore((s) => s.showToast);
  const patients = useStore((s) => s.patients);
  const existing = patients.find((p) => p.id === params.id);
  const existingIds = patients.map((p) => p.id);
  const campaigns = useStore((s) => s.campaigns);
  const liveCampaigns = campaigns.filter((c) => c.status === 'active' || c.status === 'scheduled' || c.id === existing?.source);

  const setup = useFormSetup('patient');
  const genders = useOptions('gender', existing?.gender);
  const bloodGroups = useOptions('bloodGroup', existing?.bloodGroup);
  const conditions = useOptions('medicalConditions', existing?.medicalConditions);
  const sources = useOptions('source', campaigns.some((c) => c.id === existing?.source) ? undefined : existing?.source);
  const languages = useOptions('language', existing?.preferredLanguage);
  const contacts = useOptions('contactPreference', existing?.contactPreference);
  const departments = useDepartmentOptions(existing?.departmentId);
  const firstLanguage = useDefaultOption('language', 'English');
  const firstContact = useDefaultOption('contactPreference', 'SMS');
  const firstSource = useDefaultOption('source', 'walk-in');
  const [custom, setCustom] = useState<CustomValues>(existing?.custom ?? {});

  const [f, setF] = useState({
    name: '',
    mobile: '',
    email: '',
    dob: '',
    age: '',
    gender: undefined as Gender | undefined,
    bloodGroup: undefined as string | undefined,
    address: '',
    departmentId: (departments.find((d) => d.value === 'opd') ?? departments[0]).value as DepartmentId,
    medicalConditions: [] as string[],
    allergies: '',
    currentMedications: '',
    preferredLanguage: firstLanguage,
    contactPreference: firstContact,
    consentGiven: false,
    source: firstSource as string | undefined,
    ...(existing && editable(existing)),
  });
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const dobIso = parseDMY(f.dob);
  const age = dobIso ? ageFromDob(dobIso) : Number(f.age);

  if (params.id && me.role !== 'admin') return <Empty icon="lock-closed-outline" title="Admins only" text="Ask an admin to correct a patient’s details." />;
  if (params.id && !existing) return <Empty title="Patient not found" />;

  const save = async () => {
    const e: string[] = [];
    if (!f.name.trim()) e.push('Name is required');
    if (!/^\d{10}$/.test(f.mobile)) e.push('Mobile must be 10 digits');
    if (f.dob && !dobIso) e.push('Date of birth must be DD/MM/YYYY');
    if (!dobIso && !(age > 0 && age < 120)) e.push('Enter date of birth or age');
    if (!f.gender) e.push('Select gender');
    if (!existing && !f.consentGiven) e.push('Patient consent is required');
    e.push(...setup.check(f, custom));
    setErrors(e);
    if (e.length) return;

    const values = {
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
      preferredLanguage: existing || setup.on('preferredLanguage') ? f.preferredLanguage : undefined,
      contactPreference: existing || setup.on('contactPreference') ? f.contactPreference : undefined,
      source: existing || setup.on('source') ? f.source : undefined,
      custom: cleanCustom(custom),
    };
    if (existing) {
      const comment = await askReason({ title: `Save changes to ${existing.name}?` });
      if (!comment) return;
      updateRecord('patients', existing.id, values, comment);
      showToast('Patient details updated');
      router.replace(`/patients/${existing.id}`);
      return;
    }
    const p = addPatient({ ...values, consentGiven: true, consentAt: new Date().toISOString() });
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
          <Button title="Cancel" variant="secondary" onPress={() => goBack(existing ? `/patients/${existing.id}` : '/patients')} />
          <Button title={existing ? 'Save changes' : 'Register patient'} icon="checkmark" onPress={save} />
        </FooterBar>
      }>
      <Stack.Screen options={{ title: existing ? 'Edit Patient' : 'Register Patient' }} />
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <T variant="muted">{existing ? 'Patient ID (can’t be changed)' : 'Patient ID will be generated as'}</T>
        <T style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>{existing?.id ?? makePatientId(new Date(), existingIds)}</T>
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
            {setup.on('email') && (
              <Input label="Email" required={setup.req('email')} value={f.email} onChangeText={(t) => set('email', t)} keyboardType="email-address" autoCapitalize="none" />
            )}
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
            options={genders}
          />
          {setup.on('bloodGroup') && (
            <ChipSelect label="Blood group" required={setup.req('bloodGroup')} value={f.bloodGroup} onChange={(v) => set('bloodGroup', v)} options={bloodGroups} />
          )}
          {setup.on('address') && <Input label="Address" required={setup.req('address')} value={f.address} onChangeText={(t) => set('address', t)} multiline />}
        </Section>

        <View style={{ gap: 14 }}>
          {(setup.on('medicalConditions') || setup.on('allergies') || setup.on('currentMedications')) && (
            <Section title="Medical details">
              {setup.on('medicalConditions') && (
                <ChipSelect
                  label="Medical history"
                  required={setup.req('medicalConditions')}
                  value={f.medicalConditions}
                  onChange={(v) => set('medicalConditions', v)}
                  options={conditions}
                />
              )}
              {setup.on('allergies') && (
                <Input label="Allergies" required={setup.req('allergies')} value={f.allergies} onChangeText={(t) => set('allergies', t)} placeholder="e.g. Penicillin, latex" />
              )}
              {setup.on('currentMedications') && (
                <Input label="Current medications" required={setup.req('currentMedications')} value={f.currentMedications} onChangeText={(t) => set('currentMedications', t)} />
              )}
            </Section>
          )}

          <Section title="Routing & preferences">
            <ChipSelect
              label="Department"
              value={f.departmentId}
              onChange={(v) => set('departmentId', v)}
              options={departments}
            />
            {setup.on('source') && (
              <ChipSelect
                label="Came from"
                required={setup.req('source')}
                value={f.source}
                onChange={(v) => set('source', v)}
                options={[...sources, ...liveCampaigns.map((c) => ({ value: c.id, label: c.name }))]}
              />
            )}
            {setup.on('preferredLanguage') && (
              <ChipSelect label="Preferred language" required={setup.req('preferredLanguage')} value={f.preferredLanguage} onChange={(v) => set('preferredLanguage', v)} options={languages} />
            )}
            {setup.on('contactPreference') && (
              <ChipSelect label="Contact by" required={setup.req('contactPreference')} value={f.contactPreference} onChange={(v) => set('contactPreference', v)} options={contacts} />
            )}
          </Section>

          <CustomSection form="patient" value={custom} onChange={setCustom} />

          {!existing && <Pressable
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
          </Pressable>}
        </View>
      </Columns>
    </Screen>
  );
}

import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BlockedForm } from '@/components/access';
import { CustomSection } from '@/components/customFields';
import { goBack } from '@/components/nav';
import { SignaturePad, SignatureView } from '@/components/signature';
import { askReason } from '@/components/pickers';
import { Button, Card, ChipSelect, Empty, FooterBar, Input, Row, Screen, Section, T } from '@/components/ui';
import type { Consent, CustomValues, Signature } from '@/data/types';
import { canSeePatient } from '@/lib/access';
import { cleanCustom, useDefaultOption, useFormSetup, useOptions } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

/** Sign a consent, or with ?id=… correct its details (admins only). What the patient signed never changes. */
export default function NewConsent() {
  const { patientId, template, id } = useLocalSearchParams<{ patientId?: string; template?: string; id?: string }>();
  const me = useMe()!;
  const existing = useStore((s) => s.consents.find((c) => c.id === id));
  const updateRecord = useStore((s) => s.updateRecord);
  const patient = useStore((s) => s.patients.find((p) => p.id === (existing?.patientId ?? patientId)));
  const addConsent = useStore((s) => s.addConsent);
  const showToast = useStore((s) => s.showToast);

  const setup = useFormSetup('consent');
  const forms = useStore((s) => s.masters.consentForms).filter((t) => !t.off);
  const [templateId, setTemplateId] = useState((forms.find((t) => t.id === (template ?? 'extraction')) ?? forms[0]).id);
  const tpl = existing ?? forms.find((t) => t.id === templateId) ?? forms[0];
  const firstLanguage = useDefaultOption('language', 'English');
  const [custom, setCustom] = useState<CustomValues>(existing?.custom ?? {});
  const minor = (patient?.age ?? 30) < 18;
  const [procedure, setProcedure] = useState(existing?.procedure ?? '');
  const [language, setLanguage] = useState(existing?.language ?? patient?.preferredLanguage ?? firstLanguage);
  const languages = useOptions('language', language);
  const [relation, setRelation] = useState<Consent['relation']>(existing?.relation ?? (minor ? 'Parent' : 'Self'));
  const relations = useOptions('relation', relation);
  const [signerName, setSignerName] = useState(existing?.signerName ?? (minor ? '' : (patient?.name ?? '')));
  const [explained, setExplained] = useState(false);
  const [signature, setSignature] = useState<Signature | undefined>();
  const [error, setError] = useState('');

  if (!patient) return <Empty title="Patient not found" />;
  if (!canSeePatient(me, patient)) return <BlockedForm patient={patient} form="Consent" />;

  if (id && me.role !== 'admin') return <Empty icon="lock-closed-outline" title="Admins only" />;

  const save = async () => {
    if (!signerName.trim()) return setError('Enter the name of the person signing');
    if (!existing && !explained) return setError('Confirm that the procedure was explained');
    const [missing] = setup.check({ procedure }, custom);
    if (missing) return setError(missing);
    if (existing) {
      const comment = await askReason({ title: 'Save changes to this consent?' });
      if (!comment) return;
      updateRecord('consents', existing.id, { procedure: procedure.trim() || existing.title, language, signerName: signerName.trim(), relation, custom: cleanCustom(custom) }, comment);
      showToast('Consent updated');
      router.replace(`/consent/${existing.id}`);
      return;
    }
    if (!signature) return setError('Signature is required');
    const c = addConsent({
      patientId: patient.id,
      templateId: tpl.id,
      title: tpl.title,
      procedure: procedure.trim() || tpl.title,
      body: tpl.body,
      language,
      signerName: signerName.trim(),
      relation,
      signature,
      custom: cleanCustom(custom),
    });
    showToast('Consent signed and saved');
    router.replace(`/consent/${c.id}`);
  };

  return (
    <Screen
      maxWidth={820}
      footer={
        <FooterBar>
          <Button title="Cancel" variant="secondary" onPress={() => goBack(`/patients/${patient.id}`)} />
          <Button title={existing ? 'Save changes' : 'Save consent'} icon="checkmark" onPress={save} />
        </FooterBar>
      }>
      {existing && <Stack.Screen options={{ title: 'Edit Consent' }} />}
      <T variant="muted">
        {patient.name} · {patient.id} · {patient.age} y
      </T>
      {!!error && (
        <View style={{ backgroundColor: C.dangerSoft, borderRadius: 10, padding: 12 }}>
          <T style={{ color: C.danger }}>• {error}</T>
        </View>
      )}
      <Section title="Consent form">
        {existing ? <T variant="muted">{existing.title}. The wording and the signature are what the patient signed, so they can’t be edited.</T> : <ChipSelect label="Form" value={tpl.id} onChange={setTemplateId} options={forms.map((t) => ({ value: t.id, label: t.title }))} />}
        {setup.on('procedure') && (
          <Input label="Procedure / tooth" required={setup.req('procedure')} value={procedure} onChangeText={setProcedure} placeholder={`e.g. ${tpl.title} wrt 38`} />
        )}
        <Card style={{ backgroundColor: '#F8FAFC' }}>
          <T style={{ lineHeight: 22 }}>{tpl.body}</T>
        </Card>
        <ChipSelect label="Explained in" value={language} onChange={setLanguage} options={languages} />
        {!existing && <Pressable onPress={() => setExplained(!explained)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Ionicons name={explained ? 'checkbox' : 'square-outline'} size={22} color={explained ? C.primary : C.muted} />
          <T style={{ flex: 1 }}>
            I have explained the nature, benefits, risks and alternatives of this procedure to the patient{minor ? '’s parent/guardian' : ''} in {language}, and
            their questions have been answered. — {me.name}
          </T>
        </Pressable>}
      </Section>
      <CustomSection form="consent" value={custom} onChange={setCustom} />
      <Section title="Signed by">
        <ChipSelect
          label="Relation to patient"
          value={relation}
          onChange={(r) => {
            setRelation(r);
            if (r === 'Self') setSignerName(patient.name);
            else if (signerName === patient.name) setSignerName('');
          }}
          options={relations}
        />
        <Input label="Name of person signing" required value={signerName} onChangeText={setSignerName} />
        {minor && <T variant="small">Patient is a minor; a parent or guardian must sign.</T>}
        {existing ? <SignatureView sig={existing.signature} /> : <SignaturePad onChange={setSignature} />}
        {!existing && <Row gap={6}>
          <Ionicons name="shield-checkmark" size={14} color={C.muted} />
          <T variant="small">Witnessed by {me.name} · date and time are recorded on save.</T>
        </Row>}
      </Section>
    </Screen>
  );
}

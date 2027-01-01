import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BlockedForm } from '@/components/access';
import { goBack } from '@/components/nav';
import { SignaturePad } from '@/components/signature';
import { Button, Card, ChipSelect, Empty, FooterBar, Input, Row, Screen, Section, T } from '@/components/ui';
import { CONSENT_TEMPLATES } from '@/data/master';
import type { Consent, Signature } from '@/data/types';
import { canSeePatient } from '@/lib/access';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

export default function NewConsent() {
  const { patientId, template } = useLocalSearchParams<{ patientId: string; template?: string }>();
  const me = useMe()!;
  const patient = useStore((s) => s.patients.find((p) => p.id === patientId));
  const addConsent = useStore((s) => s.addConsent);
  const showToast = useStore((s) => s.showToast);

  const [templateId, setTemplateId] = useState(template ?? 'extraction');
  const tpl = CONSENT_TEMPLATES.find((t) => t.id === templateId)!;
  const minor = (patient?.age ?? 30) < 18;
  const [procedure, setProcedure] = useState('');
  const [language, setLanguage] = useState(patient?.preferredLanguage ?? 'English');
  const [relation, setRelation] = useState<Consent['relation']>(minor ? 'Parent' : 'Self');
  const [signerName, setSignerName] = useState(minor ? '' : (patient?.name ?? ''));
  const [explained, setExplained] = useState(false);
  const [signature, setSignature] = useState<Signature | undefined>();
  const [error, setError] = useState('');

  if (!patient) return <Empty title="Patient not found" />;
  if (!canSeePatient(me, patient)) return <BlockedForm patient={patient} form="Consent" />;

  const save = () => {
    if (!signerName.trim()) return setError('Enter the name of the person signing');
    if (!explained) return setError('Confirm that the procedure was explained');
    if (!signature) return setError('Signature is required');
    const c = addConsent({
      patientId: patient.id,
      templateId,
      title: tpl.title,
      procedure: procedure.trim() || tpl.title,
      body: tpl.body,
      language,
      signerName: signerName.trim(),
      relation,
      signature,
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
          <Button title="Save consent" icon="checkmark" onPress={save} />
        </FooterBar>
      }>
      <T variant="muted">
        {patient.name} · {patient.id} · {patient.age} y
      </T>
      {!!error && (
        <View style={{ backgroundColor: C.dangerSoft, borderRadius: 10, padding: 12 }}>
          <T style={{ color: C.danger }}>• {error}</T>
        </View>
      )}
      <Section title="Consent form">
        <ChipSelect label="Form" value={templateId} onChange={setTemplateId} options={CONSENT_TEMPLATES.map((t) => ({ value: t.id, label: t.title }))} />
        <Input label="Procedure / tooth" value={procedure} onChangeText={setProcedure} placeholder={`e.g. ${tpl.title} wrt 38`} />
        <Card style={{ backgroundColor: '#F8FAFC' }}>
          <T style={{ lineHeight: 22 }}>{tpl.body}</T>
        </Card>
        <ChipSelect label="Explained in" value={language} onChange={setLanguage} options={['English', 'Hindi', 'Marathi'].map((l) => ({ value: l, label: l }))} />
        <Pressable onPress={() => setExplained(!explained)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Ionicons name={explained ? 'checkbox' : 'square-outline'} size={22} color={explained ? C.primary : C.muted} />
          <T style={{ flex: 1 }}>
            I have explained the nature, benefits, risks and alternatives of this procedure to the patient{minor ? '’s parent/guardian' : ''} in {language}, and
            their questions have been answered. — {me.name}
          </T>
        </Pressable>
      </Section>
      <Section title="Signed by">
        <ChipSelect
          label="Relation to patient"
          value={relation}
          onChange={(r) => {
            setRelation(r);
            if (r === 'Self') setSignerName(patient.name);
            else if (signerName === patient.name) setSignerName('');
          }}
          options={(['Self', 'Parent', 'Guardian', 'Spouse'] as const).map((r) => ({ value: r, label: r }))}
        />
        <Input label="Name of person signing" required value={signerName} onChangeText={setSignerName} />
        {minor && <T variant="small">Patient is a minor; a parent or guardian must sign.</T>}
        <SignaturePad onChange={setSignature} />
        <Row gap={6}>
          <Ionicons name="shield-checkmark" size={14} color={C.muted} />
          <T variant="small">Witnessed by {me.name} · date and time are recorded on save.</T>
        </Row>
      </Section>
    </Screen>
  );
}

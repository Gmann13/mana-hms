import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Platform, View } from 'react-native';

import { BlockedForm } from '@/components/access';
import { CustomFields } from '@/components/customFields';
import { goBack } from '@/components/nav';
import { askReason } from '@/components/pickers';
import { Button, Card, ChipSelect, Empty, FooterBar, Input, Row, Screen, Section, T } from '@/components/ui';
import type { AttachmentType, CustomValues } from '@/data/types';
import { canSeePatient } from '@/lib/access';
import { isImage, pickDocument, pickImage, takePhoto, type PickedFile } from '@/lib/files';
import { cleanCustom, useDefaultOption, useFormSetup, useOptions } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore } from '@/store';

/** Add an attachment, or with ?id=… correct its title and type (admins only). */
export default function UploadFile() {
  const params = useLocalSearchParams<{ patientId?: string; type?: AttachmentType; visitId?: string; id?: string }>();
  const me = useMe()!;
  const existing = useStore((s) => s.attachments.find((a) => a.id === params.id));
  const updateRecord = useStore((s) => s.updateRecord);
  const patient = useStore((s) => s.patients.find((p) => p.id === (existing?.patientId ?? params.patientId)));
  const addAttachment = useStore((s) => s.addAttachment);
  const showToast = useStore((s) => s.showToast);
  const setup = useFormSetup('attachment');
  const firstType = useDefaultOption('attachmentType', 'X-ray');
  const [type, setType] = useState<AttachmentType>(existing?.type ?? params.type ?? firstType);
  const types = useOptions('attachmentType', type);
  const [custom, setCustom] = useState<CustomValues>(existing?.custom ?? {});
  const [file, setFile] = useState<PickedFile | null>(existing ? { uri: existing.uri, name: existing.name, mimeType: existing.mimeType } : null);
  const [name, setName] = useState(existing?.name ?? '');
  const [error, setError] = useState('');

  if (!patient) return <Empty title="Patient not found" />;
  if (!canSeePatient(me, patient)) return <BlockedForm patient={patient} form="Attachment" />;

  const run = async (fn: () => Promise<PickedFile | null>) => {
    setError('');
    try {
      const f = await fn();
      if (f) {
        setFile(f);
        if (!name) setName(f.name.replace(/\.[a-z0-9]+$/i, ''));
      }
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (params.id && me.role !== 'admin') return <Empty icon="lock-closed-outline" title="Admins only" />;

  const save = async () => {
    if (!file) return setError('Choose a file first');
    const [missing] = setup.check({ name }, custom);
    if (missing) return setError(missing);
    if (existing) {
      const comment = await askReason({ title: 'Save changes to this attachment?' });
      if (!comment) return;
      updateRecord('attachments', existing.id, { type, name: name.trim() || existing.name, custom: cleanCustom(custom) }, comment);
      showToast('Attachment updated');
      router.replace(`/files/${existing.id}`);
      return;
    }
    addAttachment({ patientId: patient.id, visitId: params.visitId, type, name: name.trim() || file.name, uri: file.uri, mimeType: file.mimeType, custom: cleanCustom(custom) });
    showToast(`${type} added to ${patient.name}'s file`);
    goBack(`/patients/${patient.id}`);
  };

  return (
    <Screen
      maxWidth={760}
      footer={
        <FooterBar>
          <Button title="Cancel" variant="secondary" onPress={() => goBack(`/patients/${patient.id}`)} />
          <Button title={existing ? 'Save changes' : 'Save to file'} icon="checkmark" onPress={save} disabled={!file} />
        </FooterBar>
      }>
      <Stack.Screen options={{ title: existing ? 'Edit Attachment' : type === 'Case paper' ? 'Upload Case Paper' : 'Add Attachment' }} />
      <T variant="muted">
        {patient.name} · {patient.id}
      </T>
      {!!error && (
        <View style={{ backgroundColor: C.dangerSoft, borderRadius: 10, padding: 12 }}>
          <T style={{ color: C.danger }}>{error}</T>
        </View>
      )}
      <Section title="What is it?">
        <ChipSelect value={type} onChange={setType} options={types} />
        {setup.on('name') && <Input label="Title" required={setup.req('name')} value={name} onChangeText={setName} placeholder="e.g. OPG – pre-treatment" />}
        <CustomFields form="attachment" value={custom} onChange={setCustom} />
      </Section>
      <Section title="File">
        {!existing && <Row wrap gap={10}>
          {Platform.OS !== 'web' && <Button variant="secondary" icon="camera" title="Camera" onPress={() => run(takePhoto)} />}
          <Button variant="secondary" icon="image" title="Photo / image" onPress={() => run(pickImage)} />
          <Button variant="secondary" icon="document" title="PDF / document" onPress={() => run(pickDocument)} />
        </Row>}
        {file && (
          <Card style={{ gap: 10, backgroundColor: '#F8FAFC' }}>
            {isImage(file.mimeType, file.uri) ? (
              <Image source={{ uri: file.uri }} style={{ width: '100%', height: 260, borderRadius: 10 }} resizeMode="contain" />
            ) : (
              <Row gap={10}>
                <Ionicons name="document-text" size={32} color={C.danger} />
                <T style={{ flex: 1 }}>{file.name}</T>
              </Row>
            )}
          </Card>
        )}
        <T variant="small">Prototype: files are stored on this device only. Server storage comes with the backend in Phase 3.</T>
      </Section>
    </Screen>
  );
}


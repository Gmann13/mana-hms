import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image } from 'react-native';

import { NotYourPatient } from '@/components/access';
import { CustomDetails } from '@/components/customFields';
import { goBack } from '@/components/nav';
import { Badge, Button, Card, Empty, Row, Screen, T } from '@/components/ui';
import { userById } from '@/data/master';
import { canSeePatient } from '@/lib/access';
import { useLogView } from '@/lib/accessLog';
import { isImage, openDocument } from '@/lib/files';
import { fmtDateTime } from '@/lib/format';
import { C, useLayout } from '@/lib/theme';
import { useMe, useStore } from '@/store';

export default function ViewFile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe()!;
  const file = useStore((s) => s.attachments.find((a) => a.id === id));
  const patient = useStore((s) => s.patients.find((p) => p.id === file?.patientId));
  const removeAttachment = useStore((s) => s.removeAttachment);
  const showToast = useStore((s) => s.showToast);
  const logAccess = useStore((s) => s.logAccess);
  const { width } = useLayout();
  const [confirm, setConfirm] = useState(false);

  const entry = file && patient && ({ kind: 'Attachment', recordId: file.id, patientId: patient.id, patientName: patient.name, detail: `${file.type}: ${file.name}` } as const);
  useLogView(entry, !!patient && canSeePatient(me, patient));

  if (!file || !patient || !entry) return <Empty title="File not found" />;
  if (!canSeePatient(me, patient)) return <NotYourPatient />;
  const img = isImage(file.mimeType, file.uri);
  const canDelete = file.addedBy === me.id || me.role !== 'intern';

  return (
    <Screen maxWidth={1000}>
      <Stack.Screen options={{ title: file.name }} />
      <Card style={{ gap: 6 }}>
        <Row style={{ justifyContent: 'space-between' }} wrap>
          <T variant="h3">{file.name}</T>
          <Badge text={file.type} />
        </Row>
        <T variant="small">
          {patient.name} · added {fmtDateTime(file.addedAt)} by {userById(file.addedBy)?.name}
        </T>
      </Card>
      {img ? (
        <Card style={{ padding: 6 }}>
          <Image source={{ uri: file.uri }} style={{ width: '100%', height: Math.min(width * 1.1, 720), borderRadius: 10 }} resizeMode="contain" />
        </Card>
      ) : (
        <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 30 }}>
          <Ionicons name="document-text" size={48} color={C.danger} />
          <T>{file.mimeType ?? 'Document'}</T>
          <Button
            icon="open"
            title="Open document"
            onPress={() =>
              openDocument(file.uri)
                .then(() => logAccess({ ...entry, action: 'download' }))
                .catch(() => showToast('Could not open this file'))
            }
          />
        </Card>
      )}
      <CustomDetails form="attachment" value={file.custom} />
      <Row gap={10} wrap style={{ justifyContent: 'flex-end' }}>
        <Button variant="secondary" icon="folder-open" title="Patient file" onPress={() => router.push(`/patients/${patient.id}`)} />
        {canDelete &&
          (confirm ? (
            <Button
              variant="danger"
              icon="trash"
              title="Confirm delete"
              onPress={() => {
                removeAttachment(file.id);
                showToast('Attachment deleted');
                goBack(`/patients/${patient.id}`);
              }}
            />
          ) : (
            <Button variant="danger" icon="trash-outline" title="Delete" onPress={() => setConfirm(true)} />
          ))}
      </Row>
    </Screen>
  );
}

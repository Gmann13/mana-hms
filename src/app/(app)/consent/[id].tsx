import { router, Stack, useLocalSearchParams } from 'expo-router';

import { NotYourPatient } from '@/components/access';
import { CustomDetails } from '@/components/customFields';
import { signatureSvg, SignatureView } from '@/components/signature';
import { RecordActions, RecordChanges } from '@/components/records';
import { Button, Card, Divider, Empty, Field, FieldRow, Row, Screen, T } from '@/components/ui';
import { userById } from '@/data/master';
import { canSeePatient } from '@/lib/access';
import { useLogView } from '@/lib/accessLog';
import { fmtDateTime } from '@/lib/format';
import { esc, printHtml, printPage } from '@/lib/print';
import { useMe, useStore } from '@/store';

export default function ConsentView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe()!;
  const c = useStore((s) => s.consents.find((x) => x.id === id));
  const patient = useStore((s) => s.patients.find((p) => p.id === c?.patientId));
  const logAccess = useStore((s) => s.logAccess);
  const entry = c && patient && ({ kind: 'Consent', recordId: c.id, patientId: patient.id, patientName: patient.name, detail: c.title } as const);
  useLogView(entry, !!patient && canSeePatient(me, patient));

  if (!c || !patient || !entry) return <Empty title="Consent not found" />;
  if (!canSeePatient(me, patient)) return <NotYourPatient />;
  const witness = userById(c.witnessId);

  const print = () => {
    logAccess({ ...entry, action: 'print' });
    return printHtml(
      printPage(
        c.title,
        `<h2>Consent – ${esc(c.title)}</h2>
<div class="grid">
  <div><span class="muted">Patient</span><br><b>${esc(patient.name)}</b> · ${patient.id}</div>
  <div><span class="muted">Age / Gender</span><br>${patient.age} y · ${patient.gender}</div>
  <div><span class="muted">Procedure</span><br>${esc(c.procedure)}</div>
  <div><span class="muted">Explained in</span><br>${esc(c.language)}</div>
</div>
<p style="line-height:1.6">${esc(c.body)}</p>
<div class="sign">
  <div>${signatureSvg(c.signature)}<br>${esc(c.signerName)} (${c.relation})<br><span class="muted">${fmtDateTime(c.signedAt)}</span></div>
  <div style="align-self:flex-end">Witness: ${esc(witness?.name)}<br><span class="muted">${esc(witness?.title)}</span></div>
</div>`,
      ),
    );
  };

  return (
    <Screen maxWidth={760}>
      <Stack.Screen options={{ title: 'Consent' }} />
      <Card style={{ gap: 12 }}>
        <T variant="h2">{c.title}</T>
        <FieldRow>
          <Field label="Patient" value={`${patient.name} · ${patient.id}`} />
          <Field label="Procedure" value={c.procedure} />
        </FieldRow>
        <T style={{ lineHeight: 22 }}>{c.body}</T>
        <Divider />
        <FieldRow>
          <Field label="Signed by" value={`${c.signerName} (${c.relation})`} />
          <Field label="Signed at" value={fmtDateTime(c.signedAt)} />
        </FieldRow>
        <SignatureView sig={c.signature} />
        <T variant="small">
          Explained in {c.language} · witnessed by {witness?.name}
        </T>
      </Card>
      <CustomDetails form="consent" value={c.custom} />
      <Row gap={10} wrap style={{ justifyContent: 'flex-end' }}>
        <Button variant="secondary" icon="folder-open" title="Patient file" onPress={() => router.push(`/patients/${patient.id}`)} />
        <Button icon="print" title="Print / share" onPress={print} />
        <RecordActions k="consents" id={c.id} name={`consent: ${c.title}`} onEdit={() => router.push(`/consent/new?id=${c.id}`)} back={`/patients/${patient.id}`} />
      </Row>
      <RecordChanges k="consents" id={c.id} />
    </Screen>
  );
}

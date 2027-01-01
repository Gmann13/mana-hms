import { Empty, Screen } from '@/components/ui';
import type { Patient } from '@/data/types';
import { useLogView } from '@/lib/accessLog';

/** Shown instead of a record when an intern opens a patient who is not attached to them. */
export function NotYourPatient() {
  return (
    <Screen maxWidth={600}>
      <Empty
        icon="lock-closed-outline"
        title="Not one of your patients"
        text="This patient is not attached to you. Ask your PG or faculty to attach them if you are treating this patient."
      />
    </Screen>
  );
}

/** The same for entry forms (new visit, payment…), which are only logged when blocked. */
export function BlockedForm({ patient, form }: { patient: Patient; form: string }) {
  useLogView({ kind: 'Entry form', recordId: form, patientId: patient.id, patientName: patient.name }, false);
  return <NotYourPatient />;
}

/** Extra fields an admin added to a form (Admin settings → Masters). */
import type { CustomValues, FormId } from '@/data/types';
import { useCustomEntries } from '@/lib/masters';
import { useStore } from '@/store';
import { DateField } from './pickers';
import { ChipSelect, Field, FieldRow, Input, Section, T } from './ui';

interface Props {
  form: FormId;
  value: CustomValues | undefined;
  onChange: (v: CustomValues) => void;
}

export function CustomFields({ form, value, onChange }: Props) {
  const fields = useStore((s) => s.masters.fields).filter((f) => f.form === form && !f.off);
  return (
    <>
      {fields.map((f) => {
        const v = value?.[f.id];
        const text = typeof v === 'string' ? v : '';
        const set = (x: string | string[] | undefined) => {
          const next = { ...value };
          if (x === undefined) delete next[f.id];
          else next[f.id] = x;
          onChange(next);
        };
        if (f.type === 'date') return <DateField key={f.id} label={f.label} required={f.required} value={text || undefined} onChange={set} clearable />;
        if (f.type === 'choice' || f.type === 'multi' || f.type === 'yesno') {
          const offered = f.type === 'yesno' ? ['Yes', 'No'] : (f.options ?? []);
          const used = Array.isArray(v) ? v : v ? [v] : [];
          return (
            <ChipSelect
              key={f.id}
              label={f.label}
              required={f.required}
              value={f.type === 'multi' ? used : v}
              onChange={(x: string | string[]) => set(x === v ? undefined : x)}
              options={[...offered, ...used.filter((u) => !offered.includes(u))].map((o) => ({ value: o, label: o }))}
            />
          );
        }
        return (
          <Input
            key={f.id}
            label={f.label}
            required={f.required}
            value={text}
            onChangeText={(t) => set(f.type === 'number' ? t.replace(/[^\d.-]/g, '') : t)}
            multiline={f.type === 'multiline'}
            keyboardType={f.type === 'number' ? 'numbers-and-punctuation' : 'default'}
          />
        );
      })}
    </>
  );
}

/** The same in a titled section; nothing at all when the form has no extra fields. */
export function CustomSection(props: Props) {
  const any = useStore((s) => s.masters.fields.some((f) => f.form === props.form && !f.off));
  if (!any) return null;
  return (
    <Section title="Additional details">
      <CustomFields {...props} />
    </Section>
  );
}

/** Saved answers on a record's page. */
export function CustomDetails({ form, value }: Pick<Props, 'form' | 'value'>) {
  const entries = useCustomEntries(form, value);
  if (!entries.length) return null;
  return (
    <Section title="Additional details">
      <FieldRow>
        {entries.map(([id, label, text]) => (
          <Field key={id} label={label} value={text} />
        ))}
      </FieldRow>
    </Section>
  );
}

/** Saved answers on one line, for rows in a list. */
export function CustomLine({ form, value }: Pick<Props, 'form' | 'value'>) {
  const entries = useCustomEntries(form, value);
  if (!entries.length) return null;
  return <T variant="small">{entries.map(([, label, text]) => `${label}: ${text}`).join(' · ')}</T>;
}

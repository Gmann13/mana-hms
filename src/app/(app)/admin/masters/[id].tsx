import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { askReason, Sheet } from '@/components/pickers';
import { confirmDelete } from '@/components/records';
import { Badge, Button, Chip, ChipSelect, Divider, Empty, FieldRow, Input, Row, Screen, Section, T, type IconName } from '@/components/ui';
import type { ConsentForm, CustomField, Department, FormId, ListId, MasterOption, Masters, Medicine } from '@/data/types';
import { allOptions, FIELD_TYPES, formById, FORMS, LISTS } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore, withReason } from '@/store';

/** The comment for this visit to the page: asked for at the first change, then used for the rest. */
const pageComment: { text?: string } = {};
const forgetComment = () => {
  pageComment.text = undefined;
};

/** Change the masters with a comment. Resolves to false if the admin cancels. */
function useEditMasters() {
  const update = useStore((s) => s.updateMasters);
  return async (fn: (m: Masters) => Masters) => {
    const comment =
      pageComment.text ?? (await askReason({ title: 'Why are you changing this form?', text: 'Asked once. It is saved with every change you make until you leave this page.', action: 'Continue' }));
    if (!comment) return false;
    pageComment.text = comment;
    withReason(comment, () => update(fn));
    return true;
  };
}

/** Masters: set up one form (or the department list). Admins only. */
export default function MasterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe()!;
  const form = formById(id);
  useEffect(() => forgetComment, [id]);
  if (me.role !== 'admin') return <Empty icon="lock-closed-outline" title="Admins only" />;
  if (id === 'departments')
    return (
      <Screen maxWidth={900}>
        <Stack.Screen options={{ title: 'Masters · Departments' }} />
        <Departments />
      </Screen>
    );
  if (!form) return <Empty title="Form not found" />;

  return (
    <Screen maxWidth={900}>
      <Stack.Screen options={{ title: `Masters · ${form.title}` }} />
      <T variant="muted">Changes apply to the form straight away. Records already saved keep their answers.</T>
      <AddedFields form={form.id} />
      {form.lists.map((l) => (
        <OptionList key={l} id={l} form={form.id} />
      ))}
      {form.extras?.includes('medicines') && <Medicines />}
      {form.extras?.includes('consentForms') && <ConsentForms />}
      {form.fields.length > 0 && <StandardFields form={form.id} fields={form.fields} />}
      {form.extras?.includes('departments') && <LinkRow icon="business" title="Departments" text="Add, rename or hide departments on every form" href="/admin/masters/departments" />}
      {form.extras?.includes('procedures') && <LinkRow icon="pricetags" title="Procedures and fees" text="The procedure list is kept in the fee master" href="/billing/fees" />}
    </Screen>
  );
}

/* ---------- Shared bits ---------- */

function LinkRow({ icon, title, text, href }: { icon: IconName; title: string; text: string; href: string }) {
  return (
    <Section title={title} right={<Button small variant="secondary" icon={icon} title="Open" onPress={() => router.push(href as any)} />}>
      <T variant="muted">{text}</T>
    </Section>
  );
}

function IconBtn({ icon, label, onPress, disabled, danger }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} style={{ padding: 4, opacity: disabled ? 0.25 : 1 }}>
      <Ionicons name={icon} size={18} color={danger ? C.danger : C.muted} />
    </Pressable>
  );
}

function ItemRow({ off, children, actions }: { off?: boolean; children: ReactNode; actions: ReactNode }) {
  return (
    <Row gap={8} style={{ paddingVertical: 2 }}>
      <View style={{ flex: 1, opacity: off ? 0.5 : 1 }}>{children}</View>
      {off && <Badge text="Hidden" fg={C.muted} bg="#F1F5F9" />}
      {actions}
    </Row>
  );
}

const move = <X,>(list: X[], i: number, by: number) => {
  const next = [...list];
  [next[i], next[i + by]] = [next[i + by], next[i]];
  return next;
};
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}`;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/* ---------- Dropdown options ---------- */

function OptionList({ id, form }: { id: ListId; form: FormId }) {
  const masters = useStore((s) => s.masters);
  const updateMasters = useEditMasters();
  const showToast = useStore((s) => s.showToast);
  const [text, setText] = useState('');
  const def = LISTS[id];
  const list = allOptions(masters, id);
  const isTime = id === 'timeSlots';
  const alsoIn = FORMS.filter((f) => f.id !== form && f.lists.includes(id)).map((f) => f.title);
  const save = (next: MasterOption[]) => updateMasters((m) => ({ ...m, lists: { ...m.lists, [id]: next } }));
  const shown = list.filter((o) => !o.off).length;

  const add = async () => {
    let value = text.trim();
    if (!value) return;
    if (isTime) {
      const t = value.match(/^(\d{1,2}):(\d{2})$/);
      if (!t || Number(t[1]) > 23 || Number(t[2]) > 59) return showToast('Enter the time as HH:MM, e.g. 17:30');
      value = `${t[1].padStart(2, '0')}:${t[2]}`;
    }
    const clash = list.find((o) => same(o.label, value) || same(o.value, value));
    if (clash) return showToast(clash.off ? `“${clash.label}” is already in the list, but hidden` : `“${clash.label}” is already in the list`);
    const next = [...list, { value, label: value }];
    if (!(await save(isTime ? next.sort((a, b) => a.value.localeCompare(b.value)) : next))) return;
    setText('');
    showToast(`Added “${value}”`);
  };

  return (
    <Section title={`${def.label} options`} right={<T variant="small">{shown} shown</T>}>
      {def.hint && <T variant="small">{def.hint}</T>}
      {alsoIn.length > 0 && <T variant="small">Also used in: {alsoIn.join(', ')}.</T>}
      <View>
        {list.map((o, i) => {
          const locked = def.locked?.includes(o.value);
          const builtIn = def.options.some((x) => x.value === o.value);
          return (
            <ItemRow
              key={o.value}
              off={o.off}
              actions={
                <>
                  {!isTime && <IconBtn icon="arrow-up" label={`Move ${o.label} up`} disabled={i === 0} onPress={() => save(move(list, i, -1))} />}
                  {!isTime && <IconBtn icon="arrow-down" label={`Move ${o.label} down`} disabled={i === list.length - 1} onPress={() => save(move(list, i, 1))} />}
                  {locked ? (
                    <Badge text="Needed by the app" fg={C.muted} bg="#F1F5F9" icon="lock-closed" />
                  ) : (
                    <IconBtn
                      icon={o.off ? 'eye-off' : 'eye'}
                      label={`${o.off ? 'Show' : 'Hide'} ${o.label}`}
                      onPress={() => (!o.off && shown === 1 ? showToast('Keep at least one option') : save(list.map((x) => (x === o ? { ...o, off: !o.off } : x))))}
                    />
                  )}
                  {!builtIn && (
                    <IconBtn
                      icon="trash-outline"
                      danger
                      label={`Remove ${o.label}`}
                      onPress={() => (!o.off && shown === 1 ? showToast('Keep at least one option') : save(list.filter((x) => x !== o)))}
                    />
                  )}
                </>
              }>
              <T>{o.label}</T>
            </ItemRow>
          );
        })}
      </View>
      <Row gap={8} style={{ alignItems: 'flex-end' }}>
        <Input style={{ flex: 1 }} value={text} onChangeText={setText} onSubmitEditing={add} placeholder={isTime ? 'New time, e.g. 17:30' : 'New option'} />
        <Button icon="add" title="Add" variant="secondary" onPress={add} disabled={!text.trim()} />
      </Row>
    </Section>
  );
}

/* ---------- Standard fields ---------- */

function StandardFields({ form, fields }: { form: FormId; fields: [string, string][] }) {
  const builtIn = useStore((s) => s.masters.builtIn);
  const updateMasters = useEditMasters();
  const set = (key: string, patch: { off?: boolean; required?: boolean }) =>
    updateMasters((m) => ({ ...m, builtIn: { ...m.builtIn, [`${form}.${key}`]: { ...m.builtIn[`${form}.${key}`], ...patch } } }));
  return (
    <Section title="Standard fields">
      <T variant="small">Fields not listed here are always shown, because the app depends on them.</T>
      {fields.map(([key, label]) => {
        const rule = builtIn[`${form}.${key}`] ?? {};
        return (
          <ItemRow
            key={key}
            actions={
              <Row gap={6}>
                <Chip label="Shown" icon={rule.off ? 'square-outline' : 'checkbox'} selected={!rule.off} onPress={() => set(key, { off: !rule.off })} />
                {!rule.off && <Chip label="Required" icon={rule.required ? 'checkbox' : 'square-outline'} selected={!!rule.required} onPress={() => set(key, { required: !rule.required })} />}
              </Row>
            }>
            <T style={rule.off && { color: C.faint }}>{label}</T>
          </ItemRow>
        );
      })}
    </Section>
  );
}

/* ---------- Added fields ---------- */

type FieldDraft = Omit<CustomField, 'id' | 'options'> & { id?: string; options: string };

function AddedFields({ form }: { form: FormId }) {
  const all = useStore((s) => s.masters.fields);
  const records = useStore((s) => s[formById(form)!.records]) as { custom?: Record<string, unknown> }[];
  const updateMasters = useEditMasters();
  const showToast = useStore((s) => s.showToast);
  const [draft, setDraft] = useState<FieldDraft | null>(null);
  const [error, setError] = useState('');
  const fields = all.filter((f) => f.form === form);
  const save = (next: CustomField[]) => updateMasters((m) => ({ ...m, fields: [...m.fields.filter((f) => f.form !== form), ...next] }));
  const uses = (f: CustomField) => records.filter((r) => r.custom?.[f.id] !== undefined).length;
  const open = (d: FieldDraft) => {
    setError('');
    setDraft(d);
  };

  const submit = async () => {
    if (!draft) return;
    const label = draft.label.trim();
    if (!label) return setError('Give the field a name');
    if (fields.some((f) => f.id !== draft.id && same(f.label, label)) || formById(form)!.fields.some(([, l]) => same(l, label))) return setError(`This form already has a field called “${label}”`);
    const isChoice = draft.type === 'choice' || draft.type === 'multi';
    const options = draft.options.split('\n').map((o) => o.trim()).filter((o, i, xs) => o && xs.findIndex((y) => same(y, o)) === i);
    if (isChoice && options.length < 2) return setError('Enter at least two options, one per line');
    const field: CustomField = { id: draft.id ?? newId('f'), form, label, type: draft.type, required: draft.required, off: draft.off, ...(isChoice ? { options } : {}) };
    if (!(await save(draft.id ? fields.map((f) => (f.id === field.id ? field : f)) : [...fields, field]))) return;
    showToast(draft.id ? 'Field updated' : `“${label}” added to the form`);
    setDraft(null);
  };

  return (
    <Section title="Your fields" right={<Button small icon="add" title="Add field" onPress={() => open({ form, label: '', type: 'text', options: '' })} />}>
      {fields.length === 0 && <T variant="muted">No extra fields yet. Fields you add appear on the form, on the saved record and in the Excel reports that list these records.</T>}
      {fields.map((f, i) => (
        <ItemRow
          key={f.id}
          off={f.off}
          actions={
            <>
              <IconBtn icon="arrow-up" label={`Move ${f.label} up`} disabled={i === 0} onPress={() => save(move(fields, i, -1))} />
              <IconBtn icon="arrow-down" label={`Move ${f.label} down`} disabled={i === fields.length - 1} onPress={() => save(move(fields, i, 1))} />
              <IconBtn icon={f.off ? 'eye-off' : 'eye'} label={`${f.off ? 'Show' : 'Hide'} ${f.label}`} onPress={() => save(fields.map((x) => (x === f ? { ...f, off: !f.off } : x)))} />
              <IconBtn icon="create-outline" label={`Edit ${f.label}`} onPress={() => open({ ...f, options: (f.options ?? []).join('\n') })} />
            </>
          }>
          <T style={{ fontWeight: '600' }}>
            {f.label}
            {f.required ? <T style={{ color: C.danger }}> *</T> : null}
          </T>
          <T variant="small" numberOfLines={1}>
            {FIELD_TYPES.find((t) => t.value === f.type)!.label}
            {f.options ? `: ${f.options.join(', ')}` : ''}
          </T>
        </ItemRow>
      ))}

      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit field' : 'Add field'}>
        {draft && (
          <>
            {!!error && <T style={{ color: C.danger }}>{error}</T>}
            <Input label="Field name" required value={draft.label} onChangeText={(t) => setDraft({ ...draft, label: t })} placeholder="e.g. Aadhaar number" />
            {draft.id ? (
              <T variant="muted">Type: {FIELD_TYPES.find((t) => t.value === draft.type)!.label}. The type can’t change after a field is created.</T>
            ) : (
              <ChipSelect label="Type" required value={draft.type} onChange={(type: CustomField['type']) => setDraft({ ...draft, type })} options={FIELD_TYPES} />
            )}
            {(draft.type === 'choice' || draft.type === 'multi') && (
              <Input label="Options, one per line" required multiline value={draft.options} onChangeText={(t) => setDraft({ ...draft, options: t })} placeholder={'Option 1\nOption 2'} />
            )}
            <Row>
              <Chip label="Required" icon={draft.required ? 'checkbox' : 'square-outline'} selected={!!draft.required} onPress={() => setDraft({ ...draft, required: !draft.required })} />
            </Row>
            <FieldActions field={fields.find((f) => f.id === draft.id)} uses={uses} onDelete={async (f) => {
                if (!(await save(fields.filter((x) => x.id !== f.id)))) return;
                setDraft(null);
                showToast('Field deleted');
              }} onSave={submit} />
          </>
        )}
      </Sheet>
    </Section>
  );
}

function FieldActions({ field, uses, onDelete, onSave }: { field?: CustomField; uses: (f: CustomField) => number; onDelete: (f: CustomField) => void; onSave: () => void }) {
  const n = field ? uses(field) : 0;
  return (
    <>
      {n > 0 && <T variant="small">{n} saved record{n === 1 ? ' uses' : 's use'} this field, so it can be hidden but not deleted.</T>}
      <Row gap={10} style={{ justifyContent: 'flex-end' }}>
        {field && n === 0 && <Button variant="danger" title="Delete" onPress={() => onDelete(field)} />}
        <Button title="Save field" icon="checkmark" onPress={onSave} />
      </Row>
    </>
  );
}

/* ---------- Quick-add medicines ---------- */

function Medicines() {
  const list = useStore((s) => s.masters.medicines);
  const updateMasters = useEditMasters();
  const showToast = useStore((s) => s.showToast);
  const [draft, setDraft] = useState<(Medicine & { index: number }) | null>(null);
  const save = (medicines: Medicine[]) => updateMasters((m) => ({ ...m, medicines }));

  const submit = async () => {
    if (!draft) return;
    const { index, ...med } = draft;
    const clean = { ...med, name: med.name.trim() };
    if (!clean.name) return showToast('Enter the medicine name');
    if (list.some((m, i) => i !== index && same(m.name, clean.name))) return showToast(`“${clean.name}” is already in the list`);
    if (!(await save(index < 0 ? [...list, clean] : list.map((m, i) => (i === index ? clean : m))))) return;
    setDraft(null);
  };

  return (
    <Section title="Quick-add medicines" right={<Button small variant="secondary" icon="add" title="Add medicine" onPress={() => setDraft({ name: '', dose: '', frequency: '', duration: '', index: -1 })} />}>
      <T variant="small">Shown as one-tap buttons on visits and prescription templates.</T>
      {list.map((m, i) => (
        <ItemRow
          key={m.name}
          actions={
            <>
              <IconBtn icon="arrow-up" label={`Move ${m.name} up`} disabled={i === 0} onPress={() => save(move(list, i, -1))} />
              <IconBtn icon="create-outline" label={`Edit ${m.name}`} onPress={() => setDraft({ ...m, index: i })} />
              <IconBtn icon="trash-outline" danger label={`Remove ${m.name}`} onPress={() => save(list.filter((x) => x !== m))} />
            </>
          }>
          <T>{m.name}</T>
          <T variant="small">{[m.dose, m.frequency, m.duration].filter(Boolean).join(' · ')}</T>
        </ItemRow>
      ))}
      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft && draft.index >= 0 ? 'Edit medicine' : 'Add medicine'}>
        {draft && (
          <>
            <Input label="Medicine" required value={draft.name} onChangeText={(t) => setDraft({ ...draft, name: t })} placeholder="e.g. Cefixime 200 mg" />
            <FieldRow basis={110}>
              <Input label="Dose" value={draft.dose} onChangeText={(t) => setDraft({ ...draft, dose: t })} placeholder="1 tab" />
              <Input label="Frequency" value={draft.frequency} onChangeText={(t) => setDraft({ ...draft, frequency: t })} placeholder="BD" />
              <Input label="Duration" value={draft.duration} onChangeText={(t) => setDraft({ ...draft, duration: t })} placeholder="5 days" />
            </FieldRow>
            <Button title="Save medicine" icon="checkmark" onPress={submit} />
          </>
        )}
      </Sheet>
    </Section>
  );
}

/* ---------- Consent wording ---------- */

function ConsentForms() {
  const list = useStore((s) => s.masters.consentForms);
  const updateMasters = useEditMasters();
  const showToast = useStore((s) => s.showToast);
  const [draft, setDraft] = useState<ConsentForm | null>(null);
  const save = (consentForms: ConsentForm[]) => updateMasters((m) => ({ ...m, consentForms }));
  const shown = list.filter((f) => !f.off).length;

  const submit = async () => {
    if (!draft) return;
    const clean = { ...draft, title: draft.title.trim(), body: draft.body.trim() };
    if (!clean.title || !clean.body) return showToast('Enter a title and the consent wording');
    if (!(await save(clean.id ? list.map((f) => (f.id === clean.id ? clean : f)) : [...list, { ...clean, id: newId('cf') }]))) return;
    showToast('Consent form saved');
    setDraft(null);
  };

  return (
    <Section title="Consent wording" right={<Button small variant="secondary" icon="add" title="Add consent form" onPress={() => setDraft({ id: '', title: '', body: '' })} />}>
      <T variant="small">Consents already signed keep the wording the patient agreed to.</T>
      {list.map((f) => (
        <ItemRow
          key={f.id}
          off={f.off}
          actions={
            <>
              <IconBtn
                icon={f.off ? 'eye-off' : 'eye'}
                label={`${f.off ? 'Show' : 'Hide'} ${f.title}`}
                onPress={() => (!f.off && shown === 1 ? showToast('Keep at least one consent form') : save(list.map((x) => (x === f ? { ...f, off: !f.off } : x))))}
              />
              <IconBtn icon="create-outline" label={`Edit ${f.title}`} onPress={() => setDraft(f)} />
            </>
          }>
          <T>{f.title}</T>
          <T variant="small" numberOfLines={1}>{f.body}</T>
        </ItemRow>
      ))}
      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit consent form' : 'Add consent form'}>
        {draft && (
          <>
            <Input label="Title" required value={draft.title} onChangeText={(t) => setDraft({ ...draft, title: t })} placeholder="e.g. Dental implant" />
            <Input label="Wording shown to the patient" required multiline numberOfLines={8} value={draft.body} onChangeText={(t) => setDraft({ ...draft, body: t })} />
            <Button title="Save consent form" icon="checkmark" onPress={submit} />
          </>
        )}
      </Sheet>
    </Section>
  );
}

/* ---------- Departments ---------- */

function Departments() {
  const list = useStore((s) => s.departments);
  const users = useStore((s) => s.users);
  const saveDepartment = useStore((s) => s.saveDepartment);
  const showToast = useStore((s) => s.showToast);
  const [draft, setDraft] = useState<(Omit<Department, 'id'> & { id?: string }) | null>(null);

  const toggle = async (d: Department) => {
    const comment = await askReason({ title: `${d.off ? 'Show' : 'Hide'} ${d.name}?`, action: d.off ? 'Show' : 'Hide' });
    if (comment) withReason(comment, () => saveDepartment({ ...d, off: !d.off }));
  };
  const covered = (d: Department) => {
    const staff = users.filter((u) => u.active && u.departments.includes(d.id));
    return { pg: staff.some((u) => u.role === 'pg'), senior: staff.some((u) => u.role === 'faculty' || u.role === 'hod') };
  };

  const submit = async () => {
    if (!draft) return;
    const clean = { ...draft, name: draft.name.trim(), short: draft.short.trim() };
    if (!clean.name || !clean.short) return showToast('Enter a name and a short name');
    if (list.some((d) => d.id !== clean.id && (same(d.name, clean.name) || same(d.short, clean.short)))) return showToast('Another department already uses that name');
    const comment = clean.id ? await askReason({ title: `Save changes to ${clean.name}?` }) : '';
    if (comment === undefined) return;
    if (clean.id) withReason(comment, () => saveDepartment(clean));
    else saveDepartment(clean);
    showToast(clean.id ? 'Department updated' : `${clean.name} added`);
    setDraft(null);
  };

  return (
    <Section title={`Departments (${list.length})`} right={<Button small icon="add" title="Add department" onPress={() => setDraft({ name: '', short: '' })} />}>
      <T variant="small">Used on every form. Renaming updates past records too; hiding only removes a department from new ones. A department in use can’t be deleted. OPD can’t be hidden, because patients start there.</T>
      <Divider />
      {list.map((d) => {
        const c = covered(d);
        const gap = !c.pg && !c.senior ? 'No PG or faculty assigned' : !c.pg ? 'No PG assigned' : !c.senior ? 'No faculty or HOD assigned' : '';
        return (
          <ItemRow
            key={d.id}
            off={d.off}
            actions={
              <>
                {d.id !== 'opd' && (
                  <IconBtn icon={d.off ? 'eye-off' : 'eye'} label={`${d.off ? 'Show' : 'Hide'} ${d.name}`} onPress={() => toggle(d)} />
                )}
                <IconBtn icon="create-outline" label={`Edit ${d.name}`} onPress={() => setDraft(d)} />
                {d.id !== 'opd' && <IconBtn icon="trash-outline" danger label={`Delete ${d.name}`} onPress={() => confirmDelete('departments', d.id, d.name)} />}
              </>
            }>
            <T>
              {d.name} <T variant="muted">· {d.short}</T>
            </T>
            {!!gap && !d.off && <T variant="small" style={{ color: '#B45309' }}>{gap}. Its records can’t be signed off until you assign one in Accounts.</T>}
          </ItemRow>
        );
      })}
      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit department' : 'Add department'}>
        {draft && (
          <>
            <Input label="Name" required value={draft.name} onChangeText={(t) => setDraft({ ...draft, name: t })} placeholder="e.g. Oral Implantology" />
            <Input label="Short name" required value={draft.short} onChangeText={(t) => setDraft({ ...draft, short: t })} placeholder="e.g. Implant" hint="Shown on buttons and badges" />
            {!draft.id && <T variant="small">After adding it, assign a PG and a faculty member in Accounts, and add its procedures in the fee master.</T>}
            <Button title="Save department" icon="checkmark" onPress={submit} />
          </>
        )}
      </Sheet>
    </Section>
  );
}

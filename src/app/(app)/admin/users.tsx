import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { CustomFields } from '@/components/customFields';
import { askReason, Sheet } from '@/components/pickers';
import { confirmDelete, RecordChanges } from '@/components/records';
import { Avatar, Badge, Button, Card, Chip, ChipSelect, Empty, FieldRow, Input, Row, Screen, SearchBox, T } from '@/components/ui';
import { ROLE_LABEL } from '@/data/master';
import type { DepartmentId, Role, User } from '@/data/types';
import { fmtDate } from '@/lib/format';
import { cleanCustom, useDepartmentOptions, useFormSetup } from '@/lib/masters';
import { C } from '@/lib/theme';
import { useMe, useStore, withReason } from '@/store';

type Draft = Omit<User, 'id' | 'createdAt' | 'active'> & { id?: string; active?: boolean };
const ROLES: Role[] = ['intern', 'pg', 'faculty', 'hod', 'admin'];
const defaultTitle: Record<Role, string> = { intern: 'Intern', pg: 'PG · Year 1', faculty: 'MDS · Lecturer', hod: 'HOD', admin: 'Administrator' };

/** Admin: create and manage logins for students and staff. */
export default function Accounts() {
  const me = useMe()!;
  const users = useStore((s) => s.users);
  const { addUser, updateUser, bulkAddInterns, showToast } = useStore();
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role | 'all'>('all');
  const [showInactive, setShowInactive] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [bulk, setBulk] = useState<{ text: string; batch: string } | null>(null);
  const [error, setError] = useState('');
  const setup = useFormSetup('account');
  const allDepartments = useStore((s) => s.departments);
  const departments = useDepartmentOptions(draft?.departments);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return users
      .filter((u) => (role === 'all' || u.role === role) && (showInactive || u.active))
      .filter((u) => !t || u.name.toLowerCase().includes(t) || (u.mobile ?? '').includes(t) || (u.email ?? '').toLowerCase().includes(t));
  }, [users, q, role, showInactive]);

  if (me.role !== 'admin') return <Empty icon="lock-closed-outline" title="Admins only" />;

  const save = async () => {
    if (!draft) return;
    if (!draft.name.trim()) return setError('Name is required');
    if (draft.mobile && !/^\d{10}$/.test(draft.mobile)) return setError('Mobile must be 10 digits');
    if ((draft.role === 'pg' || draft.role === 'faculty' || draft.role === 'hod') && !draft.departments.length) return setError('Choose at least one department');
    const student = draft.role === 'intern' || draft.role === 'pg';
    const [missing] = setup.check({ mobile: draft.mobile, email: draft.email, batch: student ? draft.batch : 'not needed' }, draft.custom);
    if (missing) return setError(missing);
    const clean = { ...draft, custom: cleanCustom(draft.custom), name: draft.name.trim(), departments: draft.role === 'intern' || draft.role === 'admin' ? allDepartments.map((d) => d.id) : draft.departments };
    if (draft.id) {
      const id = draft.id;
      const comment = await askReason({ title: `Save changes to ${clean.name}?` });
      if (!comment) return;
      withReason(comment, () => updateUser(id, clean));
      showToast('Account updated');
    } else {
      const u = addUser(clean);
      showToast(`Account created for ${u.name}`);
    }
    setDraft(null);
  };

  const importBatch = () => {
    if (!bulk) return;
    const rows = bulk.text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [name, mobile] = l.split(/[,\t]/).map((x) => x.trim());
        return { name, mobile: mobile && /^\d{10}$/.test(mobile) ? mobile : undefined };
      });
    if (!rows.length) return setError('Paste at least one name');
    const n = bulkAddInterns(rows, bulk.batch.trim() || 'Intern batch');
    showToast(`${n} intern accounts created`);
    setBulk(null);
  };

  const counts = (r: Role) => users.filter((u) => u.role === r && u.active).length;

  return (
    <Screen maxWidth={1000}>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <T variant="muted">
          {users.filter((u) => u.active).length} active accounts · {users.filter((u) => !u.active).length} deactivated
        </T>
        <Row gap={8}>
          <Button small variant="secondary" icon="people" title="Add intern batch" onPress={() => { setError(''); setBulk({ text: '', batch: `Intern ${new Date().getFullYear()}` }); }} />
          <Button small icon="person-add" title="New account" onPress={() => { setError(''); setDraft({ name: '', role: 'intern', title: 'Intern', departments: [] }); }} />
        </Row>
      </Row>
      <SearchBox value={q} onChangeText={setQ} placeholder="Search name, mobile or email" />
      <Row wrap gap={6}>
        <Chip label="All" selected={role === 'all'} onPress={() => setRole('all')} />
        {ROLES.map((r) => (
          <Chip key={r} label={`${ROLE_LABEL[r]} (${counts(r)})`} selected={role === r} onPress={() => setRole(r)} />
        ))}
        <Chip label="Show deactivated" icon={showInactive ? 'checkbox' : 'square-outline'} selected={showInactive} onPress={() => setShowInactive(!showInactive)} />
      </Row>

      {list.map((u) => (
        <Card key={u.id} onPress={() => { setError(''); setDraft({ ...u }); }} style={{ opacity: u.active ? 1 : 0.6 }}>
          <Row gap={12}>
            <Avatar name={u.name} size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <Row gap={6} wrap>
                <T style={{ fontWeight: '700' }}>{u.name}</T>
                <Badge text={ROLE_LABEL[u.role]} />
                {!u.active && <Badge text="Deactivated" fg={C.danger} bg={C.dangerSoft} />}
              </Row>
              <T variant="small">
                {u.title}
                {u.batch && u.role === 'intern' ? ` · ${u.batch}` : ''}
                {u.mobile ? ` · ${u.mobile}` : ''}
                {u.createdAt ? ` · since ${fmtDate(u.createdAt)}` : ''}
              </T>
            </View>
          </Row>
        </Card>
      ))}
      {list.length === 0 && <Empty icon="people-outline" title="No accounts match" />}

      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit account' : 'New account'}>
        {draft && (
          <>
            {!!error && <T style={{ color: C.danger }}>{error}</T>}
            <Input label="Full name" required value={draft.name} onChangeText={(t) => setDraft({ ...draft, name: t })} autoCapitalize="words" />
            <ChipSelect
              label="Role"
              value={draft.role}
              onChange={(r: Role) => setDraft({ ...draft, role: r, title: draft.id ? draft.title : defaultTitle[r] })}
              options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
            />
            <Input label="Title / designation" value={draft.title} onChangeText={(t) => setDraft({ ...draft, title: t })} placeholder="e.g. PG · Year 2, Endodontics" />
            {(draft.role === 'pg' || draft.role === 'faculty' || draft.role === 'hod') && (
              <ChipSelect
                label="Departments they sign off for"
                required
                value={draft.departments}
                onChange={(d: DepartmentId[]) => setDraft({ ...draft, departments: d })}
                options={departments}
              />
            )}
            <FieldRow>
              {setup.on('mobile') && <Input label="Mobile" required={setup.req('mobile')} value={draft.mobile ?? ''} onChangeText={(t) => setDraft({ ...draft, mobile: t.replace(/\D/g, '').slice(0, 10) })} keyboardType="phone-pad" />}
              {setup.on('email') && <Input label="Email" required={setup.req('email')} value={draft.email ?? ''} onChangeText={(t) => setDraft({ ...draft, email: t })} keyboardType="email-address" autoCapitalize="none" />}
            </FieldRow>
            {(draft.role === 'intern' || draft.role === 'pg') && setup.on('batch') && (
              <Input label="Batch" required={setup.req('batch')} value={draft.batch ?? ''} onChangeText={(t) => setDraft({ ...draft, batch: t })} placeholder="e.g. Intern 2026" />
            )}
            <CustomFields form="account" value={draft.custom} onChange={(custom) => setDraft({ ...draft, custom })} />
            <T variant="small">With the backend, the user receives an invite by SMS/email to set their password.</T>
            <Row gap={10} style={{ justifyContent: 'flex-end' }}>
              {draft.id && draft.id !== me.id && (
                <Button
                  variant="danger"
                  icon="trash-outline"
                  title="Delete"
                  onPress={async () => {
                    if (await confirmDelete('users', draft.id!, draft.name)) setDraft(null);
                  }}
                />
              )}
              {draft.id && draft.id !== me.id && (
                <Button
                  variant="secondary"
                  title={draft.active ? 'Deactivate' : 'Reactivate'}
                  onPress={async () => {
                    const comment = await askReason({ title: `${draft.active ? 'Deactivate' : 'Reactivate'} ${draft.name}?`, action: draft.active ? 'Deactivate' : 'Reactivate' });
                    if (!comment) return;
                    withReason(comment, () => updateUser(draft.id!, { active: !draft.active }));
                    showToast(draft.active ? `${draft.name} can no longer sign in` : `${draft.name} reactivated`);
                    setDraft(null);
                  }}
                />
              )}
              <Button title="Save" icon="checkmark" onPress={save} />
            </Row>
            {draft.id && <RecordChanges k="users" id={draft.id} />}
          </>
        )}
      </Sheet>

      <Sheet open={!!bulk} onClose={() => setBulk(null)} title="Add intern batch">
        {bulk && (
          <>
            {!!error && <T style={{ color: C.danger }}>{error}</T>}
            <Input label="Batch name" value={bulk.batch} onChangeText={(t) => setBulk({ ...bulk, batch: t })} />
            <Input
              label="One intern per line: name, mobile (optional)"
              value={bulk.text}
              onChangeText={(t) => setBulk({ ...bulk, text: t })}
              multiline
              placeholder={'Aditi Kulkarni, 9876500001\nVarun Shah, 9876500002\nNeha Pillai'}
            />
            <T variant="small">{bulk.text.split('\n').filter((l) => l.trim()).length} interns will be created. Copy straight from a spreadsheet column.</T>
            <Button icon="people" title="Create accounts" onPress={importBatch} />
          </>
        )}
      </Sheet>
    </Screen>
  );
}

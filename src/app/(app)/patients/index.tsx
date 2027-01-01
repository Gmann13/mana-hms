import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';

import { PatientRow } from '@/components/domain';
import { Button, Chip, Empty, Row, SearchBox, T } from '@/components/ui';
import type { DepartmentId } from '@/data/types';
import { C, useLayout } from '@/lib/theme';
import { useVisiblePatients } from '@/lib/access';
import { useMe, useStore } from '@/store';

export default function Patients() {
  const patients = useVisiblePatients();
  const me = useMe()!;
  const departments = useStore((s) => s.departments);
  const [q, setQ] = useState('');
  const [dept, setDept] = useState<DepartmentId | 'all'>('all');
  const { isPhone, twoCol } = useLayout();

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return patients
      .filter((p) => dept === 'all' || p.departmentId === dept)
      .filter((p) => !term || p.name.toLowerCase().includes(term) || p.id.includes(term) || p.mobile.includes(term))
      .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
  }, [patients, q, dept]);

  const header = (
    <View style={{ gap: 12, marginBottom: 12 }}>
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <T variant="muted">
          {me.role === 'intern' ? `My patients · ${list.length} of ${patients.length}` : `${list.length} of ${patients.length} patients`}
        </T>
        <Button small title="Register" icon="person-add" onPress={() => router.push('/patients/new')} />
      </Row>
      <SearchBox value={q} onChangeText={setQ} placeholder="Search name, patient ID or mobile" />
      <Row wrap gap={6}>
        <Chip label="All" selected={dept === 'all'} onPress={() => setDept('all')} />
        {departments.map((d) => (
          <Chip key={d.id} label={d.short} selected={dept === d.id} onPress={() => setDept(d.id)} />
        ))}
      </Row>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center' }}>
      <FlatList
        style={{ width: '100%' }}
        contentContainerStyle={{ padding: isPhone ? 14 : 24, maxWidth: 1100, width: '100%', alignSelf: 'center' }}
        data={list}
        key={twoCol ? 'two' : 'one'}
        numColumns={twoCol ? 2 : 1}
        columnWrapperStyle={twoCol ? { gap: 10 } : undefined}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => (
          <View style={{ flex: 1 }}>
            <PatientRow p={item} />
          </View>
        )}
        ListEmptyComponent={
          <Empty
            icon="people-outline"
            title="No patients found"
            text={
              me.role === 'intern' && !q && dept === 'all'
                ? 'No patients are attached to you yet. Patients you register, treat or are booked with appear here; a PG or faculty member can also attach patients to you.'
                : 'Try a different name, ID or mobile number.'
            }
          />
        }
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}

import React, { useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  evaluateScheduleStatus,
  t,
  WEEKDAY_LABELS,
  type Weekday,
} from '@karobar/shared';
import { useApp } from '../context/AppContext';
import { apiClient } from '../services/api';
import { COLORS } from '../theme';

const WEEKDAYS: Array<'all' | 'late' | Weekday> = [
  'all',
  'late',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const PaymentScheduleScreen: React.FC = () => {
  const { snapshot, language, commitEntryWithOfflineFallback, refresh } = useApp();
  const [filter, setFilter] = useState<'all' | 'late' | Weekday>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [newPartyId, setNewPartyId] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newWeekday, setNewWeekday] = useState<Weekday>('friday');

  const todayIso = new Date().toISOString().slice(0, 10);
  const cur = snapshot?.organization.currency_symbol ?? 'Rs.';

  const evaluated = useMemo(() => {
    if (!snapshot) return [];
    const partyMap = new Map(snapshot.parties.map((p) => [p.id, p]));
    const bizMap = new Map(snapshot.businesses.map((b) => [b.id, b]));
    return snapshot.schedules
      .filter((s) => s.remaining_amount > 0 && s.status !== 'paid')
      .map((s) =>
        evaluateScheduleStatus(
          s,
          todayIso,
          partyMap.get(s.party_id),
          s.business_id ? bizMap.get(s.business_id) : null,
          language,
        ),
      );
  }, [snapshot, todayIso, language]);

  const filtered = useMemo(() => {
    if (filter === 'all') return evaluated;
    if (filter === 'late') return evaluated.filter((s) => s.is_overdue);
    return evaluated.filter((s) => s.weekday === filter);
  }, [evaluated, filter]);

  const handleSendReminder = async (scheduleId: string) => {
    try {
      const res = await apiClient.sendReminder(scheduleId, language);
      Alert.alert('Reminder Sent', res.message, [
        { text: 'OK' },
        ...(res.delivery.wa_me_link
          ? [
              {
                text: 'Open WhatsApp',
                onPress: () => Linking.openURL(res.delivery.wa_me_link),
              },
            ]
          : []),
      ]);
      await refresh();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to send reminder');
    }
  };

  const handleRecordPayment = async (scheduleId: string, partyId: string, amount: number, bizId: string | null) => {
    if (!snapshot) return;
    const targetBiz = bizId || snapshot.businesses[0]?.id;
    if (!targetBiz) return;
    await commitEntryWithOfflineFallback({
      org_id: snapshot.organization.id,
      business_id: targetBiz,
      party_id: partyId,
      schedule_id: scheduleId,
      created_by: snapshot.currentUser?.id ?? snapshot.profiles[0]?.id ?? '',
      entry_type: 'khata_receive',
      amount,
      payment_method: 'cash',
      reason_note: 'Scheduled payment received',
      source_type: 'manual',
    });
    Alert.alert('Wasooli Recorded', `${cur} ${amount.toLocaleString()} received.`);
  };

  const handleCreateSchedule = async () => {
    const pid = newPartyId || snapshot?.parties[0]?.id;
    const amt = Number(newAmount || 0);
    if (!pid || amt <= 0) {
      Alert.alert('Invalid', 'Select party and enter amount.');
      return;
    }
    await apiClient.upsertSchedule({
      party_id: pid,
      expected_amount: amt,
      schedule_type: 'weekly',
      weekday: newWeekday,
      direction: 'receivable',
    });
    setShowAdd(false);
    setNewAmount('');
    await refresh();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.body}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{t(language, 'payment_schedule')}</Text>
        <TouchableOpacity onPress={() => setShowAdd((v) => !v)}>
          <Text style={styles.addLink}>{showAdd ? 'Close' : '+ Schedule'}</Text>
        </TouchableOpacity>
      </View>

      {showAdd ? (
        <View style={styles.addCard}>
          <Text style={styles.label}>Party</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {(snapshot?.parties ?? []).map((p) => (
              <TouchableOpacity
                key={p.id}
                style={[styles.pill, (newPartyId || snapshot?.parties[0]?.id) === p.id && styles.pillActive]}
                onPress={() => setNewPartyId(p.id)}
              >
                <Text style={[(newPartyId || snapshot?.parties[0]?.id) === p.id && { color: '#FFF' }]}>
                  {p.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <Text style={styles.label}>Expected Amount ({cur})</Text>
          <TextInput
            value={newAmount}
            onChangeText={setNewAmount}
            keyboardType="numeric"
            placeholder="25000"
            style={styles.input}
          />
          <Text style={styles.label}>Weekly Day</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as Weekday[]).map(
              (wd) => (
                <TouchableOpacity
                  key={wd}
                  style={[styles.pill, newWeekday === wd && styles.pillActive]}
                  onPress={() => setNewWeekday(wd)}
                >
                  <Text style={[newWeekday === wd && { color: '#FFF' }]}>
                    {WEEKDAY_LABELS[wd][language]}
                  </Text>
                </TouchableOpacity>
              ),
            )}
          </ScrollView>
          <TouchableOpacity style={styles.saveBtn} onPress={handleCreateSchedule}>
            <Text style={styles.saveBtnText}>Save Weekly Schedule</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
        {WEEKDAYS.map((w) => (
          <TouchableOpacity
            key={w}
            style={[styles.pill, filter === w && styles.pillActive]}
            onPress={() => setFilter(w)}
          >
            <Text style={[styles.pillText, filter === w && { color: '#FFF' }]}>
              {w === 'all'
                ? 'All'
                : w === 'late'
                  ? `Late (${evaluated.filter((e) => e.is_overdue).length})`
                  : WEEKDAY_LABELS[w][language]}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filtered.map((s) => (
        <View
          key={s.id}
          style={[styles.card, s.is_overdue && { borderColor: COLORS.danger, borderWidth: 1.5 }]}
        >
          <View style={styles.rowBetween}>
            <Text style={styles.partyName}>{s.party_name}</Text>
            <Text style={styles.amount}>
              {cur} {s.remaining_amount.toLocaleString()}
            </Text>
          </View>
          <Text style={styles.meta}>
            {s.direction.toUpperCase()} •{' '}
            {s.weekday ? WEEKDAY_LABELS[s.weekday][language] : s.due_date ?? 'One-time'}
          </Text>
          {s.is_overdue ? (
            <Text style={styles.lateBadge}>
              {t(language, 'late_payment')}: {s.days_late} {t(language, 'days_late_label')}
            </Text>
          ) : s.is_due_today ? (
            <Text style={styles.dueBadge}>{t(language, 'due_today')}</Text>
          ) : null}

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.waBtn}
              onPress={() => handleSendReminder(s.id)}
            >
              <Text style={styles.waBtnText}>{t(language, 'send_whatsapp_reminder')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.payBtn}
              onPress={() =>
                handleRecordPayment(s.id, s.party_id, s.remaining_amount, s.business_id)
              }
            >
              <Text style={styles.payBtnText}>{t(language, 'record_payment')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  body: { padding: 16, paddingBottom: 36 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  addLink: { color: COLORS.primary, fontWeight: '700' },
  addCard: { backgroundColor: COLORS.card, padding: 12, borderRadius: 12, marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '600', marginTop: 8, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 8 },
  saveBtn: { backgroundColor: COLORS.primary, padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 10 },
  saveBtnText: { color: '#FFF', fontWeight: '700' },
  filterRow: { flexDirection: 'row', marginBottom: 12 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  partyName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  amount: { fontSize: 16, fontWeight: '800', color: COLORS.primary },
  meta: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
  lateBadge: {
    marginTop: 6,
    color: COLORS.danger,
    fontWeight: '700',
    fontSize: 12,
  },
  dueBadge: {
    marginTop: 6,
    color: COLORS.accent,
    fontWeight: '700',
    fontSize: 12,
  },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  waBtn: {
    flex: 1,
    backgroundColor: '#128C7E',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  waBtnText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  payBtn: {
    flex: 1,
    backgroundColor: COLORS.primarySoft,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  payBtnText: { color: COLORS.primaryDark, fontSize: 11, fontWeight: '700' },
});

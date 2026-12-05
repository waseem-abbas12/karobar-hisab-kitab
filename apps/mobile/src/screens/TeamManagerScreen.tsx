import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getLocalizedLabel, t, type UserRole } from '@karobar/shared';
import { useApp } from '../context/AppContext';
import { apiClient } from '../services/api';
import { COLORS } from '../theme';

export const TeamManagerScreen: React.FC = () => {
  const { snapshot, language, switchActor, refresh } = useApp();
  const [showAdd, setShowAdd] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [selectedBizIds, setSelectedBizIds] = useState<string[]>([]);
  const [canViewProfit, setCanViewProfit] = useState(false);
  const [canManagePayments, setCanManagePayments] = useState(false);

  const isSuperAdmin = snapshot?.currentUser?.role === 'super_admin';

  const handleAddMember = async () => {
    if (!fullName.trim()) {
      Alert.alert('Required', 'Enter team member name');
      return;
    }
    try {
      await apiClient.upsertTeamMember({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        role,
        is_active: true,
        business_access: selectedBizIds.map((bizId) => ({
          business_id: bizId,
          can_view: true,
          can_create: true,
          can_scan_ai: true,
          can_manage_payments: canManagePayments,
          can_view_profit: canViewProfit,
        })),
      });
      setFullName('');
      setPhone('');
      setShowAdd(false);
      await refresh();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save member');
    }
  };

  const toggleActive = async (member: NonNullable<typeof snapshot>['profiles'][number]) => {
    try {
      await apiClient.upsertTeamMember({
        id: member.id,
        full_name: member.full_name,
        phone: member.phone,
        role: member.role,
        is_active: !member.is_active,
      });
      await refresh();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.body}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{t(language, 'team_manager')}</Text>
        {isSuperAdmin ? (
          <TouchableOpacity onPress={() => setShowAdd((v) => !v)}>
            <Text style={styles.addLink}>{showAdd ? 'Close' : '+ Add Member'}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {showAdd && isSuperAdmin ? (
        <View style={styles.card}>
          <Text style={styles.label}>Full Name (Sub-Admin / Bacha)</Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="e.g. Bilal Bacha"
            style={styles.input}
          />
          <Text style={styles.label}>Phone</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="92300..."
            style={styles.input}
          />
          <Text style={styles.label}>Role</Text>
          <View style={styles.row}>
            {(['sub_admin', 'staff'] as UserRole[]).map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.pill, role === r && styles.pillActive]}
                onPress={() => setRole(r)}
              >
                <Text style={[role === r && { color: '#FFF' }]}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>Assign Businesses</Text>
          <View style={styles.wrapRow}>
            {(snapshot?.businesses ?? []).map((b) => {
              const active = selectedBizIds.includes(b.id);
              return (
                <TouchableOpacity
                  key={b.id}
                  style={[styles.pill, active && styles.pillActive]}
                  onPress={() =>
                    setSelectedBizIds((prev) =>
                      active ? prev.filter((id) => id !== b.id) : [...prev, b.id],
                    )
                  }
                >
                  <Text style={[active && { color: '#FFF' }]}>
                    {getLocalizedLabel(b, language)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Can View Profit (Munafa)</Text>
            <Switch value={canViewProfit} onValueChange={setCanViewProfit} />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Can Manage Payments</Text>
            <Switch value={canManagePayments} onValueChange={setCanManagePayments} />
          </View>

          <TouchableOpacity style={styles.saveBtn} onPress={handleAddMember}>
            <Text style={styles.saveBtnText}>Save Team Member</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Active & Archived Team (Tap "Switch Role" to Preview)</Text>
      {(snapshot?.profiles ?? []).map((m) => {
        const isCurrent = snapshot?.currentUser?.id === m.id;
        return (
          <View key={m.id} style={[styles.card, !m.is_active && { opacity: 0.55 }]}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.memberName}>{m.full_name}</Text>
                <Text style={styles.meta}>
                  {m.role} • {m.phone ?? 'No phone'} • {m.is_active ? 'Active' : 'Disabled'}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.switchRoleBtn, isCurrent && { backgroundColor: COLORS.primary }]}
                onPress={() => switchActor(m.id)}
              >
                <Text style={styles.switchRoleText}>
                  {isCurrent ? 'Current' : 'Preview Role'}
                </Text>
              </TouchableOpacity>
            </View>
            {isSuperAdmin && m.role !== 'super_admin' ? (
              <TouchableOpacity style={styles.archiveLink} onPress={() => toggleActive(m)}>
                <Text style={styles.archiveText}>
                  {m.is_active ? 'Deactivate / Remove' : 'Reactivate'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        );
      })}

      <Text style={styles.sectionTitle}>Recent Audit Logs</Text>
      {(snapshot?.auditLogs ?? []).slice(0, 12).map((log) => (
        <View key={log.id} style={styles.auditRow}>
          <Text style={styles.auditAction}>
            {log.action.toUpperCase()} • {log.entity_type}
          </Text>
          <Text style={styles.meta}>{new Date(log.created_at).toLocaleString()}</Text>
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
  sectionTitle: { fontSize: 14, fontWeight: '700', marginTop: 10, marginBottom: 8, color: COLORS.text },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  label: { fontSize: 12, fontWeight: '600', marginTop: 8, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 8 },
  row: { flexDirection: 'row', gap: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 4,
  },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  switchLabel: { fontSize: 13, color: COLORS.text },
  saveBtn: { backgroundColor: COLORS.primary, padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 12 },
  saveBtnText: { color: '#FFF', fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  memberName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  switchRoleBtn: { backgroundColor: COLORS.dark, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  switchRoleText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  archiveLink: { marginTop: 8 },
  archiveText: { color: COLORS.danger, fontSize: 12, fontWeight: '600' },
  auditRow: {
    backgroundColor: COLORS.card,
    padding: 10,
    borderRadius: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  auditAction: { fontSize: 12, fontWeight: '700', color: COLORS.text },
});

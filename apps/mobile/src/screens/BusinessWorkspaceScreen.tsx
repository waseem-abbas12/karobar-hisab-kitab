import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getLocalizedLabel, t, type Business } from '@karobar/shared';
import { useApp } from '../context/AppContext';
import { apiClient } from '../services/api';
import { COLORS } from '../theme';

interface BusinessWorkspaceScreenProps {
  business: Business;
  onBack: () => void;
  onOpenQuickEntry: (businessId: string) => void;
}

type WorkspaceTab = 'overview' | 'stock' | 'khata' | 'team';

export const BusinessWorkspaceScreen: React.FC<BusinessWorkspaceScreenProps> = ({
  business,
  onBack,
  onOpenQuickEntry,
}) => {
  const { snapshot, language, refresh } = useApp();
  const [tab, setTab] = useState<WorkspaceTab>('overview');

  const bizEntries = useMemo(
    () => (snapshot?.entries ?? []).filter((e) => e.business_id === business.id),
    [snapshot, business.id],
  );

  const bizItems = useMemo(
    () =>
      (snapshot?.items ?? []).filter(
        (i) => i.is_active && (!i.business_id || i.business_id === business.id),
      ),
    [snapshot, business.id],
  );

  const bizParties = useMemo(
    () =>
      (snapshot?.parties ?? []).filter(
        (p) => p.is_active && (!p.business_id || p.business_id === business.id),
      ),
    [snapshot, business.id],
  );

  const cur = snapshot?.organization.currency_symbol ?? 'Rs.';
  const isSuperAdmin = snapshot?.currentUser?.role === 'super_admin';

  const metrics = useMemo(() => {
    let sales = 0;
    let expenses = 0;
    let profit = 0;
    for (const e of bizEntries) {
      if (e.is_reversed) continue;
      if (e.entry_type === 'sale') sales += e.amount;
      if (e.entry_type === 'expense') expenses += e.amount;
      profit += e.profit_impact;
    }
    return { sales, expenses, profit };
  }, [bizEntries]);

  const handleReverse = (entryId: string) => {
    Alert.alert(
      'Reverse Entry',
      'Entry reverse karne se stock aur khata balance wapas pehle jaisa ho jayega. Confirm?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reverse',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.reverseEntry(entryId, 'Reversed from workspace');
              await refresh();
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Failed');
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{getLocalizedLabel(business, language)}</Text>
        <TouchableOpacity onPress={() => onOpenQuickEntry(business.id)}>
          <Text style={styles.addText}>+ Entry</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabRow}>
        {(
          [
            { key: 'overview', label: t(language, 'business_overview') },
            { key: 'stock', label: t(language, 'stock_ledger') },
            { key: 'khata', label: t(language, 'khata_payments') },
            { key: 'team', label: t(language, 'team_activity') },
          ] as Array<{ key: WorkspaceTab; label: string }>
        ).map((tb) => (
          <TouchableOpacity
            key={tb.key}
            style={[styles.tabBtn, tab === tb.key && styles.tabBtnActive]}
            onPress={() => setTab(tb.key)}
          >
            <Text style={[styles.tabText, tab === tb.key && styles.tabTextActive]}>
              {tb.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {tab === 'overview' && (
          <>
            <View style={styles.kpiRow}>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>{t(language, 'inflow_sales')}</Text>
                <Text style={styles.kpiVal}>
                  {cur} {metrics.sales.toLocaleString()}
                </Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>{t(language, 'expenses')}</Text>
                <Text style={[styles.kpiVal, { color: COLORS.danger }]}>
                  {cur} {metrics.expenses.toLocaleString()}
                </Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>{t(language, 'net_profit')}</Text>
                <Text style={[styles.kpiVal, { color: COLORS.primary }]}>
                  {cur} {metrics.profit.toLocaleString()}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Recent Ledger Entries</Text>
            {bizEntries.map((entry) => {
              const author = snapshot?.profiles.find((p) => p.id === entry.created_by);
              return (
                <View
                  key={entry.id}
                  style={[styles.card, entry.is_reversed && { opacity: 0.5 }]}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.entryType}>
                      {entry.entry_type.toUpperCase()} ({entry.payment_method})
                      {entry.is_reversed ? ' [REVERSED]' : ''}
                    </Text>
                    <Text style={styles.entryAmount}>
                      {cur} {entry.amount.toLocaleString()}
                    </Text>
                  </View>
                  {entry.reason_note ? (
                    <Text style={styles.noteText}>{entry.reason_note}</Text>
                  ) : null}
                  <View style={styles.rowBetween}>
                    <Text style={styles.metaText}>
                      By: {author?.full_name ?? 'Staff'} • {entry.source_type}
                    </Text>
                    {isSuperAdmin && !entry.is_reversed ? (
                      <TouchableOpacity onPress={() => handleReverse(entry.id)}>
                        <Text style={styles.reverseText}>Reverse</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </>
        )}

        {tab === 'stock' && (
          <>
            <Text style={styles.sectionTitle}>{t(language, 'remaining_stock')}</Text>
            {bizItems.map((item) => {
              const bal = snapshot?.stockBalances.find(
                (sb) => sb.business_id === business.id && sb.item_id === item.id,
              );
              const qty = bal?.quantity ?? 0;
              const isLow = qty <= item.low_stock_threshold;
              return (
                <View key={item.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.entryType}>{getLocalizedLabel(item, language)}</Text>
                    <Text style={[styles.entryAmount, isLow && { color: COLORS.danger }]}>
                      {qty} {item.default_unit}
                    </Text>
                  </View>
                  <Text style={styles.metaText}>
                    Cost: {cur} {item.cost_price} | Sale: {cur} {item.sale_price} | Low Alert ≤{' '}
                    {item.low_stock_threshold}
                  </Text>
                </View>
              );
            })}
          </>
        )}

        {tab === 'khata' && (
          <>
            <Text style={styles.sectionTitle}>{t(language, 'khata_payments')}</Text>
            {bizParties.map((party) => (
              <View key={party.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.entryType}>{party.name}</Text>
                  <Text
                    style={[
                      styles.entryAmount,
                      { color: party.current_balance >= 0 ? COLORS.info : COLORS.danger },
                    ]}
                  >
                    {party.current_balance >= 0 ? 'Lena: ' : 'Dena: '}
                    {cur} {Math.abs(party.current_balance).toLocaleString()}
                  </Text>
                </View>
                <Text style={styles.metaText}>
                  {party.party_type} • {party.phone ?? 'No phone'}
                </Text>
              </View>
            ))}
          </>
        )}

        {tab === 'team' && (
          <>
            <Text style={styles.sectionTitle}>{t(language, 'team_activity')}</Text>
            {(snapshot?.profiles ?? [])
              .filter((p) => p.is_active)
              .map((member) => {
                const count = bizEntries.filter((e) => e.created_by === member.id).length;
                const vol = bizEntries
                  .filter((e) => e.created_by === member.id && !e.is_reversed)
                  .reduce((s, e) => s + e.amount, 0);
                return (
                  <View key={member.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.entryType}>{member.full_name}</Text>
                      <Text style={styles.metaText}>{member.role}</Text>
                    </View>
                    <Text style={styles.metaText}>
                      Entries: {count} • Total Volume: {cur} {vol.toLocaleString()}
                    </Text>
                  </View>
                );
              })}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  backText: { color: COLORS.primary, fontWeight: '700', fontSize: 15 },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  addText: { color: COLORS.primary, fontWeight: '800', fontSize: 15 },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  tabBtnActive: { borderBottomWidth: 3, borderColor: COLORS.primary },
  tabText: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  tabTextActive: { color: COLORS.primary, fontWeight: '800' },
  body: { padding: 16, paddingBottom: 40 },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.card,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kpiLabel: { fontSize: 10, color: COLORS.textMuted },
  kpiVal: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 10, color: COLORS.text },
  card: {
    backgroundColor: COLORS.card,
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  entryType: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  entryAmount: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  noteText: { fontSize: 12, color: COLORS.text, marginTop: 4 },
  metaText: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
  reverseText: { fontSize: 12, color: COLORS.danger, fontWeight: '700' },
});

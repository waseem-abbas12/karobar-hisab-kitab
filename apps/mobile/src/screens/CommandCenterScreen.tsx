import React, { useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  buildDailyReportSummary,
  getLocalizedLabel,
  t,
  type Business,
  type SupportedLanguage,
} from '@karobar/shared';
import { useApp } from '../context/AppContext';
import { apiClient } from '../services/api';
import { COLORS } from '../theme';

interface CommandCenterScreenProps {
  onOpenBusiness: (biz: Business) => void;
  onOpenQuickEntry: (businessId?: string) => void;
  onOpenScanner: () => void;
  onOpenCustomization: () => void;
}

export const CommandCenterScreen: React.FC<CommandCenterScreenProps> = ({
  onOpenBusiness,
  onOpenQuickEntry,
  onOpenScanner,
  onOpenCustomization,
}) => {
  const {
    snapshot,
    language,
    setLanguage,
    isOfflineMode,
    offlineQueueCount,
    syncOfflineQueue,
    lockApp,
    refresh,
  } = useApp();
  const [sendingReport, setSendingReport] = useState(false);

  const summary = useMemo(() => {
    if (!snapshot) return null;
    return buildDailyReportSummary({
      organization: snapshot.organization,
      reportDate: new Date().toISOString().slice(0, 10),
      language,
      businesses: snapshot.businesses,
      profiles: snapshot.profiles,
      entries: snapshot.entries,
      items: snapshot.items,
      stockBalances: snapshot.stockBalances,
      parties: snapshot.parties,
      schedules: snapshot.schedules,
    });
  }, [snapshot, language]);

  const handleSendDailyReport = async () => {
    setSendingReport(true);
    try {
      const res = await apiClient.sendDailyWhatsAppReport(language);
      Alert.alert(
        'WhatsApp Report Ready',
        `Sent via ${res.delivery?.provider ?? 'preview'} to ${res.delivery?.to_phone ?? 'Admin'}`,
        [
          { text: 'OK' },
          ...(res.delivery?.wa_me_link
            ? [
                {
                  text: 'Open WhatsApp',
                  onPress: () => Linking.openURL(res.delivery!.wa_me_link),
                },
              ]
            : []),
        ],
      );
    } catch (err) {
      Alert.alert('Report Error', err instanceof Error ? err.message : 'Failed to send report');
    } finally {
      setSendingReport(false);
    }
  };

  if (!snapshot || !summary) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>Loading Karobar Hub...</Text>
      </View>
    );
  }

  const cur = snapshot.organization.currency_symbol;
  const isSuperAdmin = snapshot.currentUser?.role === 'super_admin';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Top Bar + 3-Language Switcher */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.orgName}>{snapshot.organization.name}</Text>
          <Text style={styles.userRole}>
            {snapshot.currentUser?.full_name} ({snapshot.currentUser?.role})
          </Text>
        </View>
        <TouchableOpacity style={styles.lockBtn} onPress={lockApp}>
          <Text style={styles.lockBtnText}>PIN Lock</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.langRow}>
        {(
          [
            { code: 'rom_ur', label: 'Roman Urdu' },
            { code: 'ur', label: 'اردو' },
            { code: 'en', label: 'English' },
          ] as Array<{ code: SupportedLanguage; label: string }>
        ).map((item) => (
          <TouchableOpacity
            key={item.code}
            style={[styles.langPill, language === item.code && styles.langPillActive]}
            onPress={() => setLanguage(item.code)}
          >
            <Text style={[styles.langText, language === item.code && styles.langTextActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Offline Queue Banner */}
      {(isOfflineMode || offlineQueueCount > 0) && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>
            {isOfflineMode ? 'Offline Mode • ' : ''}
            Pending Sync: {offlineQueueCount} entries
          </Text>
          {offlineQueueCount > 0 ? (
            <TouchableOpacity
              onPress={async () => {
                const res = await syncOfflineQueue();
                Alert.alert('Sync', `Synced: ${res.syncedCount}, Remaining: ${res.remainingCount}`);
              }}
            >
              <Text style={styles.syncLink}>Sync Now</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      {/* Consolidated KPIs */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>{t(language, 'inflow_sales')}</Text>
          <Text style={styles.kpiValue}>
            {cur} {summary.totals.inflow.toLocaleString()}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>{t(language, 'expenses')}</Text>
          <Text style={[styles.kpiValue, { color: COLORS.danger }]}>
            {cur} {summary.totals.expenses.toLocaleString()}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>{t(language, 'net_profit')}</Text>
          <Text style={[styles.kpiValue, { color: COLORS.primary }]}>
            {cur} {summary.totals.net_profit.toLocaleString()}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>{t(language, 'receivable')}</Text>
          <Text style={[styles.kpiValue, { color: COLORS.info }]}>
            {cur} {summary.totals.total_receivable.toLocaleString()}
          </Text>
        </View>
      </View>

      {/* Quick Action Bar */}
      <View style={styles.quickActions}>
        <TouchableOpacity style={styles.primaryAction} onPress={() => onOpenQuickEntry()}>
          <Text style={styles.primaryActionText}>{t(language, 'quick_entry')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.accentAction} onPress={onOpenScanner}>
          <Text style={styles.accentActionText}>{t(language, 'scan_parchi')}</Text>
        </TouchableOpacity>
      </View>

      {/* Businesses Section */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Karobar / Businesses ({summary.businesses.length})</Text>
        {isSuperAdmin ? (
          <TouchableOpacity onPress={onOpenCustomization}>
            <Text style={styles.linkText}>{t(language, 'add_business')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {snapshot.businesses
        .filter((b) => b.is_active)
        .map((biz) => {
          const slice = summary.businesses.find((s) => s.business_id === biz.id);
          return (
            <TouchableOpacity
              key={biz.id}
              style={styles.bizCard}
              onPress={() => onOpenBusiness(biz)}
            >
              <View style={styles.bizTop}>
                <Text style={styles.bizName}>{getLocalizedLabel(biz, language)}</Text>
                <Text style={styles.bizBadge}>{biz.module_type.toUpperCase()}</Text>
              </View>
              <View style={styles.bizMetrics}>
                <Text style={styles.bizMeta}>
                  Sale: {cur} {(slice?.inflow ?? 0).toLocaleString()}
                </Text>
                <Text style={styles.bizMeta}>
                  Kharche: {cur} {(slice?.expenses ?? 0).toLocaleString()}
                </Text>
                <Text style={[styles.bizMeta, { color: COLORS.primary, fontWeight: '700' }]}>
                  Munafa: {cur} {(slice?.net_profit ?? 0).toLocaleString()}
                </Text>
              </View>
              {slice && slice.low_stock_items.length > 0 ? (
                <Text style={styles.lowStockAlert}>
                  Low Stock: {slice.low_stock_items.map((i) => i.item_name).join(', ')}
                </Text>
              ) : null}
            </TouchableOpacity>
          );
        })}

      {/* Overdue Alert Card */}
      {summary.overdue.length > 0 ? (
        <View style={styles.lateCard}>
          <Text style={styles.lateTitle}>
            {t(language, 'late_payment')} ({summary.overdue.length})
          </Text>
          {summary.overdue.slice(0, 3).map((s) => (
            <Text key={s.id} style={styles.lateRow}>
              • {s.party_name} — {cur} {s.remaining_amount.toLocaleString()} ({s.days_late}{' '}
              {t(language, 'days_late_label')})
            </Text>
          ))}
        </View>
      ) : null}

      {/* Daily WhatsApp Report Trigger */}
      <TouchableOpacity
        disabled={sendingReport}
        style={styles.reportBtn}
        onPress={handleSendDailyReport}
      >
        <Text style={styles.reportBtnText}>
          {sendingReport ? 'Preparing Report...' : t(language, 'send_daily_report')}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.refreshBtn} onPress={refresh}>
        <Text style={styles.refreshText}>Refresh Data</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 32 },
  emptyBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { color: COLORS.textMuted },
  topRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  orgName: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  userRole: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  lockBtn: {
    backgroundColor: COLORS.dark,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  lockBtnText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  langRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  langPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  langPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  langText: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  langTextActive: { color: '#FFF' },
  offlineBanner: {
    backgroundColor: COLORS.accentSoft,
    padding: 10,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  offlineText: { color: '#92400E', fontWeight: '600', fontSize: 12 },
  syncLink: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  kpiCard: {
    width: '48%',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kpiLabel: { fontSize: 11, color: COLORS.textMuted, marginBottom: 4 },
  kpiValue: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  quickActions: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  primaryAction: {
    flex: 1,
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryActionText: { color: '#FFF', fontWeight: '700' },
  accentAction: {
    flex: 1,
    backgroundColor: COLORS.accent,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  accentActionText: { color: '#FFF', fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  linkText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  bizCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bizTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bizName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  bizBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  bizMetrics: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  bizMeta: { fontSize: 12, color: COLORS.textMuted },
  lowStockAlert: {
    marginTop: 8,
    fontSize: 11,
    color: COLORS.danger,
    fontWeight: '600',
  },
  lateCard: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
    marginBottom: 14,
  },
  lateTitle: { fontSize: 14, fontWeight: '700', color: COLORS.danger, marginBottom: 4 },
  lateRow: { fontSize: 12, color: '#7F1D1D', marginTop: 2 },
  reportBtn: {
    backgroundColor: '#128C7E',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  reportBtnText: { color: '#FFF', fontWeight: '700' },
  refreshBtn: { alignItems: 'center', padding: 12, marginTop: 6 },
  refreshText: { color: COLORS.textMuted, fontSize: 13 },
});

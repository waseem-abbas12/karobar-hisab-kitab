import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  getLocalizedLabel,
  t,
  type LedgerEntryType,
  type PaymentMethod,
} from '@karobar/shared';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme';

interface QuickEntryModalProps {
  visible: boolean;
  initialBusinessId?: string;
  onClose: () => void;
}

const ENTRY_TYPES: LedgerEntryType[] = [
  'sale',
  'purchase',
  'expense',
  'khata_receive',
  'khata_give',
  'stock_in',
  'stock_out',
  'adjustment',
];

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'bank', 'wallet', 'udhaar', 'none'];

export const QuickEntryModal: React.FC<QuickEntryModalProps> = ({
  visible,
  initialBusinessId,
  onClose,
}) => {
  const { snapshot, language, commitEntryWithOfflineFallback } = useApp();
  const activeBusinesses = useMemo(
    () => (snapshot?.businesses ?? []).filter((b) => b.is_active),
    [snapshot],
  );

  const [businessId, setBusinessId] = useState(
    initialBusinessId || activeBusinesses[0]?.id || '',
  );
  const [entryType, setEntryType] = useState<LedgerEntryType>('sale');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountText, setAmountText] = useState('');
  const [partyId, setPartyId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [itemQtyText, setItemQtyText] = useState('');
  const [reasonNote, setReasonNote] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, string | number | boolean | null>>(
    {},
  );
  const [submitting, setSubmitting] = useState(false);

  const effectiveBusinessId = businessId || activeBusinesses[0]?.id || '';

  const relevantItems = useMemo(
    () =>
      (snapshot?.items ?? []).filter(
        (i) => i.is_active && (!i.business_id || i.business_id === effectiveBusinessId),
      ),
    [snapshot, effectiveBusinessId],
  );

  const relevantCustomFields = useMemo(
    () =>
      (snapshot?.customFields ?? []).filter(
        (f) =>
          f.is_active &&
          (!f.business_id || f.business_id === effectiveBusinessId) &&
          (f.applies_to === 'all' || f.applies_to === 'transaction'),
      ),
    [snapshot, effectiveBusinessId],
  );

  const handleSave = async () => {
    if (!snapshot || !effectiveBusinessId) return;
    const amount = Number(amountText || 0);
    if (Number.isNaN(amount) || amount < 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid number.');
      return;
    }

    for (const cf of relevantCustomFields) {
      if (cf.is_required && !customValues[cf.field_key]) {
        Alert.alert('Required Field', getLocalizedLabel(cf, language));
        return;
      }
    }

    setSubmitting(true);
    try {
      const qty = Number(itemQtyText || 0);
      const items =
        selectedItemId && qty > 0
          ? [{ item_id: selectedItemId, quantity: qty }]
          : [];

      const res = await commitEntryWithOfflineFallback({
        org_id: snapshot.organization.id,
        business_id: effectiveBusinessId,
        party_id: partyId,
        created_by: snapshot.currentUser?.id ?? snapshot.profiles[0]?.id ?? '',
        entry_type: entryType,
        amount,
        payment_method: paymentMethod,
        reason_note: reasonNote.trim() || null,
        source_type: 'manual',
        custom_fields: customValues,
        items,
      });

      Alert.alert(
        res.queuedOffline ? t(language, 'offline_queued') : 'Saved',
        res.queuedOffline
          ? t(language, 'offline_queued')
          : `${entryType.toUpperCase()} — ${snapshot.organization.currency_symbol} ${amount}`,
      );
      setAmountText('');
      setItemQtyText('');
      setReasonNote('');
      setCustomValues({});
      onClose();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t(language, 'quick_entry')}</Text>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.closeText}>{t(language, 'cancel')}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <Text style={styles.label}>Karobar / Business</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {activeBusinesses.map((b) => (
              <TouchableOpacity
                key={b.id}
                style={[styles.chip, effectiveBusinessId === b.id && styles.chipActive]}
                onPress={() => setBusinessId(b.id)}
              >
                <Text
                  style={[
                    styles.chipText,
                    effectiveBusinessId === b.id && styles.chipTextActive,
                  ]}
                >
                  {getLocalizedLabel(b, language)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.label}>Entry Type</Text>
          <View style={styles.wrapRow}>
            {ENTRY_TYPES.map((type) => (
              <TouchableOpacity
                key={type}
                style={[styles.chip, entryType === type && styles.chipActive]}
                onPress={() => setEntryType(type)}
              >
                <Text style={[styles.chipText, entryType === type && styles.chipTextActive]}>
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Amount ({snapshot?.organization.currency_symbol ?? 'Rs.'})</Text>
          <TextInput
            value={amountText}
            onChangeText={setAmountText}
            keyboardType="numeric"
            placeholder="0"
            style={styles.input}
          />

          <Text style={styles.label}>Payment Method</Text>
          <View style={styles.wrapRow}>
            {PAYMENT_METHODS.map((pm) => (
              <TouchableOpacity
                key={pm}
                style={[styles.chip, paymentMethod === pm && styles.chipActive]}
                onPress={() => setPaymentMethod(pm)}
              >
                <Text style={[styles.chipText, paymentMethod === pm && styles.chipTextActive]}>
                  {pm}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Party (Optional)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            <TouchableOpacity
              style={[styles.chip, partyId === null && styles.chipActive]}
              onPress={() => setPartyId(null)}
            >
              <Text style={[styles.chipText, partyId === null && styles.chipTextActive]}>None</Text>
            </TouchableOpacity>
            {(snapshot?.parties ?? [])
              .filter((p) => p.is_active)
              .map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.chip, partyId === p.id && styles.chipActive]}
                  onPress={() => setPartyId(p.id)}
                >
                  <Text style={[styles.chipText, partyId === p.id && styles.chipTextActive]}>
                    {p.name}
                  </Text>
                </TouchableOpacity>
              ))}
          </ScrollView>

          <Text style={styles.label}>Item / Stock (+/- Optional)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            <TouchableOpacity
              style={[styles.chip, selectedItemId === null && styles.chipActive]}
              onPress={() => setSelectedItemId(null)}
            >
              <Text style={[styles.chipText, selectedItemId === null && styles.chipTextActive]}>
                No Stock Item
              </Text>
            </TouchableOpacity>
            {relevantItems.map((it) => (
              <TouchableOpacity
                key={it.id}
                style={[styles.chip, selectedItemId === it.id && styles.chipActive]}
                onPress={() => setSelectedItemId(it.id)}
              >
                <Text
                  style={[styles.chipText, selectedItemId === it.id && styles.chipTextActive]}
                >
                  {getLocalizedLabel(it, language)} ({it.default_unit})
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {selectedItemId ? (
            <TextInput
              value={itemQtyText}
              onChangeText={setItemQtyText}
              keyboardType="numeric"
              placeholder="Quantity (e.g. 50)"
              style={styles.input}
            />
          ) : null}

          <Text style={styles.label}>Wajah / Tafseel (Kya, Kaise, Kyun)</Text>
          <TextInput
            value={reasonNote}
            onChangeText={setReasonNote}
            placeholder="e.g. Subah atta sale / bijli kharcha"
            style={styles.input}
          />

          {/* Schema-Driven Dynamic Custom Fields */}
          {relevantCustomFields.map((cf) => {
            const val = customValues[cf.field_key];
            return (
              <View key={cf.id} style={styles.customFieldBlock}>
                <Text style={styles.label}>
                  {getLocalizedLabel(cf, language)} {cf.is_required ? '*' : ''}
                </Text>
                {cf.field_type === 'select' ? (
                  <View style={styles.wrapRow}>
                    {cf.options_json.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        style={[styles.chip, val === opt && styles.chipActive]}
                        onPress={() =>
                          setCustomValues((prev) => ({ ...prev, [cf.field_key]: opt }))
                        }
                      >
                        <Text style={[styles.chipText, val === opt && styles.chipTextActive]}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : cf.field_type === 'boolean' ? (
                  <Switch
                    value={Boolean(val)}
                    onValueChange={(b) =>
                      setCustomValues((prev) => ({ ...prev, [cf.field_key]: b }))
                    }
                  />
                ) : (
                  <TextInput
                    value={val !== undefined && val !== null ? String(val) : ''}
                    onChangeText={(txt) =>
                      setCustomValues((prev) => ({
                        ...prev,
                        [cf.field_key]: cf.field_type === 'number' ? Number(txt || 0) : txt,
                      }))
                    }
                    keyboardType={cf.field_type === 'number' ? 'numeric' : 'default'}
                    placeholder={cf.field_type === 'date' ? 'YYYY-MM-DD' : '...'}
                    style={styles.input}
                  />
                )}
              </View>
            );
          })}

          <TouchableOpacity
            disabled={submitting}
            style={[styles.saveBtn, submitting && { opacity: 0.6 }]}
            onPress={handleSave}
          >
            <Text style={styles.saveBtnText}>
              {submitting ? 'Saving...' : t(language, 'confirm_and_post')}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, paddingTop: 48 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  closeText: { color: COLORS.danger, fontWeight: '600', fontSize: 15 },
  body: { padding: 16, paddingBottom: 40 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
  },
  chipRow: { flexDirection: 'row', marginBottom: 4 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    marginRight: 8,
    marginBottom: 6,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, color: COLORS.text },
  chipTextActive: { color: '#FFF', fontWeight: '700' },
  customFieldBlock: { marginTop: 4 },
  saveBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
  },
  saveBtnText: { color: '#FFF', fontWeight: '700', fontSize: 16 },
});

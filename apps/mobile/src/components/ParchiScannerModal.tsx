import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  getLocalizedLabel,
  t,
  type LedgerEntryType,
  type ParsedParchiResult,
  type PaymentMethod,
} from '@karobar/shared';
import { useApp } from '../context/AppContext';
import { apiClient } from '../services/api';
import { compressParchiImage } from '../services/imageCompress';
import { COLORS } from '../theme';

interface ParchiScannerModalProps {
  visible: boolean;
  onClose: () => void;
}

export const ParchiScannerModal: React.FC<ParchiScannerModalProps> = ({ visible, onClose }) => {
  const { snapshot, language, commitEntryWithOfflineFallback } = useApp();
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [providerMode, setProviderMode] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedParchiResult | null>(null);

  // Editable human confirmation fields
  const [businessId, setBusinessId] = useState('');
  const [entryType, setEntryType] = useState<LedgerEntryType>('sale');
  const [amountText, setAmountText] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [reasonNote, setReasonNote] = useState('');
  const [saving, setSaving] = useState(false);

  const resetState = () => {
    setPreviewUri(null);
    setParsed(null);
    setProviderMode(null);
    setScanning(false);
    setSaving(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const processAsset = async (uri: string) => {
    setScanning(true);
    try {
      const compressed = await compressParchiImage(uri);
      setPreviewUri(compressed.uri);

      const res = await apiClient.parseParchi({
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
        language,
      });

      setParsed(res.parsed);
      setProviderMode(res.provider_mode);

      const matchedBiz =
        snapshot?.businesses.find((b) => b.code === res.parsed.suggested_business_code) ??
        snapshot?.businesses[0];

      setBusinessId(matchedBiz?.id ?? '');
      setEntryType(res.parsed.suggested_entry_type);
      setAmountText(String(res.parsed.amount ?? 0));
      setPaymentMethod(res.parsed.payment_method);
      setReasonNote(res.parsed.reason_note || '');
    } catch (err) {
      Alert.alert(
        'Scan Failed',
        err instanceof Error ? err.message : 'Could not scan parchi image.',
      );
    } finally {
      setScanning(false);
    }
  };

  const pickFromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Camera access is needed to scan parchis.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.9 });
    if (!result.canceled && result.assets[0]) {
      await processAsset(result.assets[0].uri);
    }
  };

  const pickFromGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Photo library access is needed.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.9 });
    if (!result.canceled && result.assets[0]) {
      await processAsset(result.assets[0].uri);
    }
  };

  const handleConfirmAndPost = async () => {
    if (!snapshot || !businessId) return;
    setSaving(true);
    try {
      const matchedParty = parsed?.party_name
        ? snapshot.parties.find((p) =>
            p.name.toLowerCase().includes(parsed.party_name!.toLowerCase()),
          )
        : undefined;

      const res = await commitEntryWithOfflineFallback({
        org_id: snapshot.organization.id,
        business_id: businessId,
        party_id: matchedParty?.id ?? null,
        created_by: snapshot.currentUser?.id ?? snapshot.profiles[0]?.id ?? '',
        entry_type: entryType,
        amount: Number(amountText || 0),
        payment_method: paymentMethod,
        reason_note: reasonNote.trim() || null,
        source_type: 'camera_ai',
      });

      Alert.alert(
        res.queuedOffline ? t(language, 'offline_queued') : 'Confirmed & Posted',
        `${snapshot.organization.currency_symbol} ${amountText} saved.`,
      );
      handleClose();
    } catch (err) {
      Alert.alert('Commit Error', err instanceof Error ? err.message : 'Failed to commit');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t(language, 'scan_parchi')}</Text>
          <TouchableOpacity onPress={handleClose}>
            <Text style={styles.cancelText}>{t(language, 'cancel')}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.captureBtn} onPress={pickFromCamera}>
              <Text style={styles.captureBtnText}>Camera Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.galleryBtn} onPress={pickFromGallery}>
              <Text style={styles.galleryBtnText}>Gallery Upload</Text>
            </TouchableOpacity>
          </View>

          {previewUri ? <Image source={{ uri: previewUri }} style={styles.preview} /> : null}

          {scanning ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.loadingText}>Gemini AI parchi parh raha hai...</Text>
            </View>
          ) : null}

          {parsed ? (
            <View style={styles.confirmCard}>
              <Text style={styles.reviewBanner}>{t(language, 'human_review_note')}</Text>
              <Text style={styles.metaText}>
                Confidence: {Math.round(parsed.confidence * 100)}% • Mode: {providerMode}
              </Text>

              <Text style={styles.label}>Karobar / Business</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {(snapshot?.businesses ?? [])
                  .filter((b) => b.is_active)
                  .map((b) => (
                    <TouchableOpacity
                      key={b.id}
                      style={[styles.chip, businessId === b.id && styles.chipActive]}
                      onPress={() => setBusinessId(b.id)}
                    >
                      <Text style={[styles.chipText, businessId === b.id && styles.chipTextActive]}>
                        {getLocalizedLabel(b, language)}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </ScrollView>

              <Text style={styles.label}>Entry Type</Text>
              <View style={styles.wrapRow}>
                {(['sale', 'purchase', 'expense', 'khata_receive', 'khata_give', 'stock_in', 'stock_out'] as LedgerEntryType[]).map(
                  (et) => (
                    <TouchableOpacity
                      key={et}
                      style={[styles.chip, entryType === et && styles.chipActive]}
                      onPress={() => setEntryType(et)}
                    >
                      <Text style={[styles.chipText, entryType === et && styles.chipTextActive]}>
                        {et}
                      </Text>
                    </TouchableOpacity>
                  ),
                )}
              </View>

              <Text style={styles.label}>Amount</Text>
              <TextInput
                value={amountText}
                onChangeText={setAmountText}
                keyboardType="numeric"
                style={styles.input}
              />

              <Text style={styles.label}>Payment Method</Text>
              <View style={styles.wrapRow}>
                {(['cash', 'bank', 'wallet', 'udhaar', 'none'] as PaymentMethod[]).map((pm) => (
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

              {parsed.items.length > 0 ? (
                <View style={styles.itemsBox}>
                  <Text style={styles.label}>Detected Items</Text>
                  {parsed.items.map((it, idx) => (
                    <Text key={idx} style={styles.itemRow}>
                      • {it.name}: {it.qty} {it.unit} @ {it.rate} = {it.amount}
                    </Text>
                  ))}
                </View>
              ) : null}

              <Text style={styles.label}>Tafseel / Note</Text>
              <TextInput
                value={reasonNote}
                onChangeText={setReasonNote}
                multiline
                style={[styles.input, { minHeight: 70 }]}
              />

              <TouchableOpacity
                disabled={saving}
                style={styles.confirmBtn}
                onPress={handleConfirmAndPost}
              >
                <Text style={styles.confirmBtnText}>
                  {saving ? 'Posting...' : t(language, 'confirm_and_post')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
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
    padding: 16,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  cancelText: { color: COLORS.danger, fontWeight: '600' },
  body: { padding: 16, paddingBottom: 40 },
  actionRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  captureBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  captureBtnText: { color: '#FFF', fontWeight: '700' },
  galleryBtn: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.primary,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  galleryBtnText: { color: COLORS.primary, fontWeight: '700' },
  preview: { width: '100%', height: 220, borderRadius: 12, marginBottom: 16 },
  loadingBox: { padding: 24, alignItems: 'center' },
  loadingText: { marginTop: 10, color: COLORS.textMuted },
  confirmCard: { backgroundColor: COLORS.card, padding: 16, borderRadius: 14 },
  reviewBanner: {
    backgroundColor: COLORS.accentSoft,
    color: '#92400E',
    padding: 10,
    borderRadius: 8,
    fontWeight: '600',
    marginBottom: 8,
  },
  metaText: { fontSize: 12, color: COLORS.textMuted, marginBottom: 8 },
  label: { fontSize: 13, fontWeight: '600', marginTop: 10, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    backgroundColor: '#FFF',
  },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 6,
    marginBottom: 6,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, color: COLORS.text },
  chipTextActive: { color: '#FFF', fontWeight: '700' },
  itemsBox: { backgroundColor: COLORS.bg, padding: 10, borderRadius: 8, marginTop: 10 },
  itemRow: { fontSize: 12, color: COLORS.text, marginTop: 2 },
  confirmBtn: {
    backgroundColor: COLORS.primary,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 18,
  },
  confirmBtnText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
});

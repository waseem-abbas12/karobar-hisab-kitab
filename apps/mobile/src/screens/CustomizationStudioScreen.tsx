import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  getLocalizedLabel,
  t,
  type BusinessModuleType,
  type CustomFieldType,
} from '@karobar/shared';
import { useApp } from '../context/AppContext';
import { apiClient } from '../services/api';
import { COLORS } from '../theme';

export const CustomizationStudioScreen: React.FC = () => {
  const { snapshot, language, setPinCode, refresh } = useApp();

  // Business form
  const [bizCode, setBizCode] = useState('');
  const [bizNameRom, setBizNameRom] = useState('');
  const [bizType, setBizType] = useState<BusinessModuleType>('custom');

  // Item form
  const [itemName, setItemName] = useState('');
  const [itemUnit, setItemUnit] = useState('kg');
  const [itemCost, setItemCost] = useState('');
  const [itemSale, setItemSale] = useState('');

  // Custom field form
  const [cfKey, setCfKey] = useState('');
  const [cfLabel, setCfLabel] = useState('');
  const [cfType, setCfType] = useState<CustomFieldType>('text');

  // Org Settings
  const [waPhone, setWaPhone] = useState(snapshot?.organization.whatsapp_target_phone ?? '');
  const [reportTime, setReportTime] = useState(snapshot?.organization.daily_report_time ?? '21:30');
  const [newPin, setNewPin] = useState('');

  const isSuperAdmin = snapshot?.currentUser?.role === 'super_admin';

  if (!isSuperAdmin) {
    return (
      <View style={styles.lockedBox}>
        <Text style={styles.lockedText}>
          Only Super Admin can customize businesses, items, custom fields, and WhatsApp schedules.
        </Text>
      </View>
    );
  }

  const handleAddBusiness = async () => {
    if (!bizCode.trim() || !bizNameRom.trim()) return;
    try {
      await apiClient.upsertBusiness({
        code: bizCode.trim().toLowerCase().replace(/\s+/g, '_'),
        name_rom_ur: bizNameRom.trim(),
        module_type: bizType,
      });
      setBizCode('');
      setBizNameRom('');
      await refresh();
      Alert.alert('Saved', 'New business added to Command Center.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleAddItem = async () => {
    if (!itemName.trim()) return;
    try {
      await apiClient.upsertItem({
        name_rom_ur: itemName.trim(),
        default_unit: itemUnit.trim() || 'kg',
        cost_price: Number(itemCost || 0),
        sale_price: Number(itemSale || 0),
      });
      setItemName('');
      setItemCost('');
      setItemSale('');
      await refresh();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleAddCustomField = async () => {
    if (!cfKey.trim() || !cfLabel.trim()) return;
    try {
      await apiClient.upsertCustomField({
        applies_to: 'transaction',
        field_key: cfKey.trim().toLowerCase().replace(/\s+/g, '_'),
        label_rom_ur: cfLabel.trim(),
        field_type: cfType,
      });
      setCfKey('');
      setCfLabel('');
      await refresh();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleSaveOrg = async () => {
    try {
      await apiClient.updateOrganization({
        whatsapp_target_phone: waPhone.trim() || null,
        daily_report_time: reportTime.trim(),
      });
      if (newPin.trim().length >= 4) {
        await setPinCode(newPin.trim());
        setNewPin('');
      }
      await refresh();
      Alert.alert('Updated', 'Organization settings & WhatsApp schedule updated.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.body}>
      <Text style={styles.title}>{t(language, 'customization_studio')}</Text>

      {/* 1. Add / Archive Businesses */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t(language, 'add_business')}</Text>
        <TextInput
          value={bizCode}
          onChangeText={setBizCode}
          placeholder="Code (e.g. cold_storage)"
          style={styles.input}
        />
        <TextInput
          value={bizNameRom}
          onChangeText={setBizNameRom}
          placeholder="Name (Roman Urdu e.g. Cold Storage)"
          style={styles.input}
        />
        <View style={styles.wrapRow}>
          {(['chakki', 'godam', 'merch', 'dukaan', 'custom'] as BusinessModuleType[]).map((mt) => (
            <TouchableOpacity
              key={mt}
              style={[styles.pill, bizType === mt && styles.pillActive]}
              onPress={() => setBizType(mt)}
            >
              <Text style={[bizType === mt && { color: '#FFF' }]}>{mt}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.btn} onPress={handleAddBusiness}>
          <Text style={styles.btnText}>+ Save Business</Text>
        </TouchableOpacity>

        {(snapshot?.businesses ?? []).map((b) => (
          <View key={b.id} style={styles.listRow}>
            <Text style={[styles.listText, !b.is_active && { textDecorationLine: 'line-through' }]}>
              {getLocalizedLabel(b, language)} ({b.code})
            </Text>
            <TouchableOpacity
              onPress={async () => {
                await apiClient.archiveBusiness(b.id, !b.is_active);
                await refresh();
              }}
            >
              <Text style={styles.archiveLink}>{b.is_active ? 'Archive' : 'Restore'}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* 2. Add / Archive Dynamic Custom Fields */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Dynamic Custom Fields (No Migration Needed)</Text>
        <TextInput
          value={cfKey}
          onChangeText={setCfKey}
          placeholder="Field Key (e.g. bilty_no)"
          style={styles.input}
        />
        <TextInput
          value={cfLabel}
          onChangeText={setCfLabel}
          placeholder="Label Roman Urdu (e.g. Bilty Number)"
          style={styles.input}
        />
        <View style={styles.wrapRow}>
          {(['text', 'number', 'select', 'date', 'boolean'] as CustomFieldType[]).map((ft) => (
            <TouchableOpacity
              key={ft}
              style={[styles.pill, cfType === ft && styles.pillActive]}
              onPress={() => setCfType(ft)}
            >
              <Text style={[cfType === ft && { color: '#FFF' }]}>{ft}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.btn} onPress={handleAddCustomField}>
          <Text style={styles.btnText}>+ Add Custom Field</Text>
        </TouchableOpacity>

        {(snapshot?.customFields ?? []).map((f) => (
          <View key={f.id} style={styles.listRow}>
            <Text style={styles.listText}>
              {getLocalizedLabel(f, language)} [{f.field_type}]
            </Text>
            <TouchableOpacity
              onPress={async () => {
                await apiClient.archiveCustomField(f.id, !f.is_active);
                await refresh();
              }}
            >
              <Text style={styles.archiveLink}>{f.is_active ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* 3. Items & Units */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Items & Units</Text>
        <TextInput
          value={itemName}
          onChangeText={setItemName}
          placeholder="Item Name (e.g. Makai Bori)"
          style={styles.input}
        />
        <View style={styles.row}>
          <TextInput
            value={itemUnit}
            onChangeText={setItemUnit}
            placeholder="Unit (kg/bori)"
            style={[styles.input, { flex: 1 }]}
          />
          <TextInput
            value={itemCost}
            onChangeText={setItemCost}
            keyboardType="numeric"
            placeholder="Cost"
            style={[styles.input, { flex: 1 }]}
          />
          <TextInput
            value={itemSale}
            onChangeText={setItemSale}
            keyboardType="numeric"
            placeholder="Sale"
            style={[styles.input, { flex: 1 }]}
          />
        </View>
        <TouchableOpacity style={styles.btn} onPress={handleAddItem}>
          <Text style={styles.btnText}>+ Add Item</Text>
        </TouchableOpacity>
      </View>

      {/* 4. WhatsApp & PIN Settings */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>WhatsApp Report & Security Settings</Text>
        <TextInput
          value={waPhone}
          onChangeText={setWaPhone}
          placeholder="Super Admin WhatsApp (92300...)"
          style={styles.input}
        />
        <TextInput
          value={reportTime}
          onChangeText={setReportTime}
          placeholder="Daily Report Time (21:30)"
          style={styles.input}
        />
        <TextInput
          value={newPin}
          onChangeText={setNewPin}
          keyboardType="number-pad"
          placeholder="New App Lock PIN (optional)"
          style={styles.input}
        />
        <TouchableOpacity style={styles.btn} onPress={handleSaveOrg}>
          <Text style={styles.btnText}>Save Settings</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  body: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginBottom: 12 },
  lockedBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  lockedText: { textAlign: 'center', color: COLORS.textMuted, fontSize: 14 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    backgroundColor: '#FFF',
  },
  row: { flexDirection: 'row', gap: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  btn: {
    backgroundColor: COLORS.primary,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  btnText: { color: '#FFF', fontWeight: '700' },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  listText: { fontSize: 13, color: COLORS.text },
  archiveLink: { color: COLORS.danger, fontWeight: '600', fontSize: 12 },
});

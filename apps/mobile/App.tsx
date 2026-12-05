import React, { useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { Business } from '@karobar/shared';
import { ParchiScannerModal } from './src/components/ParchiScannerModal';
import { PinLockGate } from './src/components/PinLockGate';
import { QuickEntryModal } from './src/components/QuickEntryModal';
import { AppProvider, useApp } from './src/context/AppContext';
import { BusinessWorkspaceScreen } from './src/screens/BusinessWorkspaceScreen';
import { CommandCenterScreen } from './src/screens/CommandCenterScreen';
import { CustomizationStudioScreen } from './src/screens/CustomizationStudioScreen';
import { PaymentScheduleScreen } from './src/screens/PaymentScheduleScreen';
import { TeamManagerScreen } from './src/screens/TeamManagerScreen';
import { COLORS } from './src/theme';

type MainTab = 'home' | 'payments' | 'team' | 'studio';

const MainShell: React.FC = () => {
  const { isLocked } = useApp();
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [entryModalVisible, setEntryModalVisible] = useState(false);
  const [entryBusinessId, setEntryBusinessId] = useState<string | undefined>(undefined);
  const [scannerVisible, setScannerVisible] = useState(false);

  if (isLocked) {
    return <PinLockGate />;
  }

  const openQuickEntry = (bizId?: string) => {
    setEntryBusinessId(bizId);
    setEntryModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.content}>
        {selectedBusiness ? (
          <BusinessWorkspaceScreen
            business={selectedBusiness}
            onBack={() => setSelectedBusiness(null)}
            onOpenQuickEntry={(id) => openQuickEntry(id)}
          />
        ) : activeTab === 'home' ? (
          <CommandCenterScreen
            onOpenBusiness={(biz) => setSelectedBusiness(biz)}
            onOpenQuickEntry={(id) => openQuickEntry(id)}
            onOpenScanner={() => setScannerVisible(true)}
            onOpenCustomization={() => setActiveTab('studio')}
          />
        ) : activeTab === 'payments' ? (
          <PaymentScheduleScreen />
        ) : activeTab === 'team' ? (
          <TeamManagerScreen />
        ) : (
          <CustomizationStudioScreen />
        )}
      </View>

      {/* Bottom Tab Bar */}
      {!selectedBusiness ? (
        <View style={styles.bottomNav}>
          {(
            [
              { key: 'home', label: 'Karobar' },
              { key: 'payments', label: 'Wasooli' },
              { key: 'team', label: 'Team' },
              { key: 'studio', label: 'A-Z Setup' },
            ] as Array<{ key: MainTab; label: string }>
          ).map((item) => (
            <TouchableOpacity
              key={item.key}
              style={styles.navItem}
              onPress={() => setActiveTab(item.key)}
            >
              <Text
                style={[styles.navText, activeTab === item.key && styles.navTextActive]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      <QuickEntryModal
        visible={entryModalVisible}
        initialBusinessId={entryBusinessId}
        onClose={() => setEntryModalVisible(false)}
      />

      <ParchiScannerModal
        visible={scannerVisible}
        onClose={() => setScannerVisible(false)}
      />
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  content: { flex: 1 },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
  },
  navItem: { flex: 1, alignItems: 'center' },
  navText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  navTextActive: { color: COLORS.primary, fontWeight: '800' },
});

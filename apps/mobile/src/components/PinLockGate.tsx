import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { t } from '@karobar/shared';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme';

export const PinLockGate: React.FC = () => {
  const { language, pinCode, unlockApp } = useApp();
  const [entered, setEntered] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handlePinCheck = () => {
    if (entered === pinCode) {
      setEntered('');
      setErrorMsg('');
      unlockApp();
    } else {
      setErrorMsg(language === 'en' ? 'Incorrect PIN' : 'Ghalat PIN code');
    }
  };

  const handleBiometric = async () => {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    if (!compatible) {
      setErrorMsg(language === 'en' ? 'Biometric not available' : 'Biometric available nahi');
      return;
    }
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: t(language, 'unlock_pin'),
    });
    if (res.success) {
      unlockApp();
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{t(language, 'unlock_pin')}</Text>
        <Text style={styles.subtitle}>
          {language === 'en'
            ? 'Enter PIN (default 1234) or use Biometric to view Super Admin & Khata'
            : 'Profit aur Khata dekhne ke liye PIN (default 1234) ya Fingerprint lagayein'}
        </Text>
        <TextInput
          value={entered}
          onChangeText={setEntered}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={6}
          placeholder="••••"
          style={styles.input}
        />
        {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}
        <TouchableOpacity style={styles.btnPrimary} onPress={handlePinCheck}>
          <Text style={styles.btnText}>Unlock</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnOutline} onPress={handleBiometric}>
          <Text style={styles.btnOutlineText}>Fingerprint / Face ID</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.dark,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginBottom: 20,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 20,
    textAlign: 'center',
    letterSpacing: 8,
    marginBottom: 12,
  },
  error: {
    color: COLORS.danger,
    textAlign: 'center',
    marginBottom: 10,
  },
  btnPrimary: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  btnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 15,
  },
  btnOutline: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnOutlineText: {
    color: COLORS.primary,
    fontWeight: '600',
  },
});

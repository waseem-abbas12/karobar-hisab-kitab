import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CommitEntryRequest, SupportedLanguage } from '@karobar/shared';
import { apiClient, type BootstrapPayload } from '../services/api';
import {
  enqueueOfflineCommit,
  flushOfflineQueue,
  getOfflineQueue,
} from '../services/offlineQueue';

const LANG_KEY = '@karobar_language_v1';
const SNAPSHOT_CACHE_KEY = '@karobar_snapshot_cache_v1';
const PIN_KEY = '@karobar_admin_pin_v1';

interface AppContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  snapshot: BootstrapPayload | null;
  loading: boolean;
  error: string | null;
  isOfflineMode: boolean;
  offlineQueueCount: number;
  pinCode: string;
  setPinCode: (pin: string) => Promise<void>;
  isLocked: boolean;
  unlockApp: () => void;
  lockApp: () => void;
  switchActor: (actorId: string) => Promise<void>;
  refresh: () => Promise<void>;
  commitEntryWithOfflineFallback: (
    payload: CommitEntryRequest,
  ) => Promise<{ queuedOffline: boolean }>;
  syncOfflineQueue: () => Promise<{ syncedCount: number; remainingCount: number }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<SupportedLanguage>('rom_ur');
  const [snapshot, setSnapshot] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [pinCode, setPinCodeState] = useState('1234');
  const [isLocked, setIsLocked] = useState(false);

  const refreshQueueCount = useCallback(async () => {
    const q = await getOfflineQueue();
    setOfflineQueueCount(q.length);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.bootstrap();
      setSnapshot(data);
      setIsOfflineMode(false);
      await AsyncStorage.setItem(SNAPSHOT_CACHE_KEY, JSON.stringify(data));
      await refreshQueueCount();
    } catch (err) {
      setIsOfflineMode(true);
      const cached = await AsyncStorage.getItem(SNAPSHOT_CACHE_KEY);
      if (cached) {
        setSnapshot(JSON.parse(cached) as BootstrapPayload);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to reach backend server');
      }
      await refreshQueueCount();
    } finally {
      setLoading(false);
    }
  }, [refreshQueueCount]);

  useEffect(() => {
    (async () => {
      const [savedLang, savedPin] = await Promise.all([
        AsyncStorage.getItem(LANG_KEY),
        AsyncStorage.getItem(PIN_KEY),
      ]);
      if (savedLang === 'rom_ur' || savedLang === 'ur' || savedLang === 'en') {
        setLanguageState(savedLang);
      }
      if (savedPin) {
        setPinCodeState(savedPin);
      }
      await refresh();
    })();
  }, [refresh]);

  const setLanguage = async (lang: SupportedLanguage) => {
    setLanguageState(lang);
    await AsyncStorage.setItem(LANG_KEY, lang);
  };

  const setPinCode = async (pin: string) => {
    setPinCodeState(pin);
    await AsyncStorage.setItem(PIN_KEY, pin);
  };

  const switchActor = async (actorId: string) => {
    apiClient.setActorId(actorId);
    await refresh();
  };

  const commitEntryWithOfflineFallback = async (
    payload: CommitEntryRequest,
  ): Promise<{ queuedOffline: boolean }> => {
    try {
      await apiClient.commitEntry(payload);
      await refresh();
      return { queuedOffline: false };
    } catch {
      const q = await enqueueOfflineCommit(payload);
      setOfflineQueueCount(q.length);
      setIsOfflineMode(true);
      return { queuedOffline: true };
    }
  };

  const syncOfflineQueue = async () => {
    const res = await flushOfflineQueue();
    setOfflineQueueCount(res.remainingCount);
    if (res.syncedCount > 0) {
      await refresh();
    }
    return res;
  };

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        snapshot,
        loading,
        error,
        isOfflineMode,
        offlineQueueCount,
        pinCode,
        setPinCode,
        isLocked,
        unlockApp: () => setIsLocked(false),
        lockApp: () => setIsLocked(true),
        switchActor,
        refresh,
        commitEntryWithOfflineFallback,
        syncOfflineQueue,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

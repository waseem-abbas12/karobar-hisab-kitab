import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CommitEntryRequest } from '@karobar/shared';
import { apiClient } from './api';

const QUEUE_KEY = '@karobar_offline_commit_queue_v1';

export interface QueuedEntryItem {
  local_id: string;
  queued_at: string;
  payload: CommitEntryRequest;
}

export async function getOfflineQueue(): Promise<QueuedEntryItem[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as QueuedEntryItem[];
  } catch {
    return [];
  }
}

export async function enqueueOfflineCommit(payload: CommitEntryRequest): Promise<QueuedEntryItem[]> {
  const existing = await getOfflineQueue();
  const next: QueuedEntryItem[] = [
    ...existing,
    {
      local_id: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      queued_at: new Date().toISOString(),
      payload,
    },
  ];
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}

export async function flushOfflineQueue(): Promise<{
  syncedCount: number;
  remainingCount: number;
}> {
  const queue = await getOfflineQueue();
  if (queue.length === 0) return { syncedCount: 0, remainingCount: 0 };

  const remaining: QueuedEntryItem[] = [];
  let syncedCount = 0;

  for (const item of queue) {
    try {
      await apiClient.commitEntry(item.payload);
      syncedCount += 1;
    } catch {
      remaining.push(item);
    }
  }

  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { syncedCount, remainingCount: remaining.length };
}

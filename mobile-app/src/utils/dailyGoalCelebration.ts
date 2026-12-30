import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const storageKey = 'daily-goal-celebrated-date';

export function getLocalDateKey(date = new Date()): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export async function getCelebratedDate(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof window === 'undefined' ? null : window.localStorage.getItem(storageKey);
  }
  return SecureStore.getItemAsync(storageKey);
}

export async function saveCelebratedDate(date: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(storageKey, date);
    return;
  }
  await SecureStore.setItemAsync(storageKey, date);
}

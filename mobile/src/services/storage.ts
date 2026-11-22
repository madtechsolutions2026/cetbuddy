import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'cetbuddy_auth_token';
const USER_KEY = 'cetbuddy_auth_user';

export async function saveSession(token: string, user: any): Promise<void> {
  const userJson = JSON.stringify(user);
  if (Platform.OS === 'web') {
    try {
      window.localStorage.setItem(TOKEN_KEY, token);
      window.localStorage.setItem(USER_KEY, userJson);
    } catch {}
    return;
  }
  await Promise.all([
    SecureStore.setItemAsync(TOKEN_KEY, token),
    AsyncStorage.setItem(USER_KEY, userJson)
  ]);
}

export async function loadSession(): Promise<{ token: string | null; user: any | null }> {
  if (Platform.OS === 'web') {
    try {
      const token = window.localStorage.getItem(TOKEN_KEY);
      const rawUser = window.localStorage.getItem(USER_KEY);
      return { token, user: rawUser ? JSON.parse(rawUser) : null };
    } catch {
      return { token: null, user: null };
    }
  }

  try {
    const [token, rawUser] = await Promise.all([
      SecureStore.getItemAsync(TOKEN_KEY),
      AsyncStorage.getItem(USER_KEY)
    ]);
    return { token, user: rawUser ? JSON.parse(rawUser) : null };
  } catch {
    return { token: null, user: null };
  }
}

export async function clearSession(): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(USER_KEY);
    } catch {}
    return;
  }

  await Promise.allSettled([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    AsyncStorage.removeItem(USER_KEY)
  ]);
}

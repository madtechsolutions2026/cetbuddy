import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const getApiBase = () => {
  // 1. Explicit environment variable (from EXPO_PUBLIC_API_URL or process.env)
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  // 2. Extra configuration in app.json
  const extraUrl = (Constants.expoConfig?.extra as any)?.apiUrl;
  if (extraUrl && typeof extraUrl === 'string' && extraUrl.trim()) {
    return extraUrl.trim().replace(/\/+$/, '');
  }

  // 3. Dynamic host from Expo Go / Metro development server
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    return `http://${ip}:5000/api`;
  }

  // 4. Web browser environment
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:5000/api`;
  }

  // 5. Default for standalone Android APK / production Railway backend:
  return 'https://cetbuddy-backend-production.up.railway.app/api';
};

export const getServerOrigin = () => getApiBase().replace(/\/api$/, '');

let authToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;

export const setToken = (token: string | null) => {
  authToken = token;
};

export const getToken = () => authToken;

export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorizedHandler = fn;
};

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status = 500, data: any = null) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const url = endpoint.startsWith('http') ? endpoint : `${getApiBase()}${endpoint}`;

  const controller = new AbortController();
  const timeoutMs = 12000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      signal: options.signal || controller.signal
    });
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw new ApiError(`Network request timed out connecting to ${url}. Please ensure your phone is connected to the same Wi-Fi as the server.`, 408);
    }
    if (err.message === 'Network request failed' || err instanceof TypeError) {
      throw new ApiError(`Network connection failed. Could not reach ${url}. Please verify your phone and computer are on the same Wi-Fi network and backend is running.`, 0);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = { success: false, message: `Unexpected server response (${response.status})` };
  }

  if (!response.ok) {
    const isAuthFailure =
      response.status === 401 ||
      (response.status === 403 && /invalid or expired token|user account not found|no token provided/i.test(data?.message || ''));
    if (isAuthFailure && authToken && onUnauthorizedHandler) {
      onUnauthorizedHandler();
    }
    throw new ApiError(data?.message || `API Error: ${response.status}`, response.status, data);
  }

  return data;
}

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

// Configurable base URL.
// Resolution order:
//   1. EXPO_PUBLIC_API_BASE_URL (explicit override)
//   2. Host derived from the Expo dev server (expoConfig.hostUri)
//   3. Fallback LAN IP below
// For Android Emulator use: http://10.0.2.2:4000/api
// For iOS Simulator / web use: http://localhost:4000/api
// For physical LAN device use: http://<YOUR_COMPUTER_IP>:4000/api
const FALLBACK_HOST = '192.168.1.185';
const API_PORT = 4000;

function resolveApiBaseUrl() {
  const override = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (override) return override;

  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.expoGoConfig?.debuggerHost ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost;

  const host = hostUri ? hostUri.split(':')[0] : FALLBACK_HOST;

  return `http://${host}:${API_PORT}/api`;
}

export const API_BASE_URL = resolveApiBaseUrl();

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('@bank:token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response && error.response.status === 401) {
      await AsyncStorage.removeItem('@bank:token');
      await AsyncStorage.removeItem('@bank:user');
    }
    return Promise.reject(error);
  }
);

export const setAuthToken = async (token) => {
  await AsyncStorage.setItem('@bank:token', token || '');
};

export const clearAuth = async () => {
  await AsyncStorage.removeItem('@bank:token');
  await AsyncStorage.removeItem('@bank:user');
};

export const getStoredUser = async () => {
  const raw = await AsyncStorage.getItem('@bank:user');
  return raw ? JSON.parse(raw) : null;
};

export const setStoredUser = async (user) => {
  await AsyncStorage.setItem('@bank:user', JSON.stringify(user));
};

export default api;

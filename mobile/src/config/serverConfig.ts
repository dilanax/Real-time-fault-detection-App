import AsyncStorage from '@react-native-async-storage/async-storage';

const SERVER_CONFIG_KEY = '@autodiagnose/server_config';

export interface ServerConfig {
  apiUrl: string;
  mlApiUrl: string;
}

const DEFAULT_CONFIG: ServerConfig = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api',
  mlApiUrl: process.env.EXPO_PUBLIC_ML_API_URL || 'http://localhost:8000',
};

let currentConfig: ServerConfig = { ...DEFAULT_CONFIG };

function normalizeUrl(url: string, fallback: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  return trimmed || fallback;
}

export function getServerConfig(): ServerConfig {
  return currentConfig;
}

export async function loadServerConfig(): Promise<ServerConfig> {
  try {
    const raw = await AsyncStorage.getItem(SERVER_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ServerConfig>;
      currentConfig = {
        apiUrl: normalizeUrl(parsed.apiUrl || '', DEFAULT_CONFIG.apiUrl),
        mlApiUrl: normalizeUrl(parsed.mlApiUrl || '', DEFAULT_CONFIG.mlApiUrl),
      };
    }
  } catch {
    currentConfig = { ...DEFAULT_CONFIG };
  }
  return currentConfig;
}

export async function saveServerConfig(next: ServerConfig): Promise<ServerConfig> {
  currentConfig = {
    apiUrl: normalizeUrl(next.apiUrl, DEFAULT_CONFIG.apiUrl),
    mlApiUrl: normalizeUrl(next.mlApiUrl, DEFAULT_CONFIG.mlApiUrl),
  };
  try {
    await AsyncStorage.setItem(SERVER_CONFIG_KEY, JSON.stringify(currentConfig));
  } catch {
    // Ignore storage error
  }
  return currentConfig;
}

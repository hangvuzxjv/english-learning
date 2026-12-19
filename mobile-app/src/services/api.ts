import axios, { AxiosError } from 'axios';

const fallbackApiUrl = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080').replace(/\/+$/, '');
let apiUrl = fallbackApiUrl;
let apiUrlPromise: Promise<string> | null = null;

export const api = axios.create({ baseURL: fallbackApiUrl, timeout: 15000 });

function normalizeApiUrl(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error('Public API config must contain a non-empty apiUrl.');
  }
  const parsed = new URL(value.trim());
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('API URL must use HTTP or HTTPS.');
  }
  return parsed.toString().replace(/\/+$/, '');
}

async function loadApiUrl(): Promise<string> {
  const configUrl = process.env.EXPO_PUBLIC_CONFIG_URL;
  if (!configUrl) return apiUrl;

  let timeout: ReturnType<typeof setTimeout> | null = null;
  try {
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), 5000);
    const url = new URL(configUrl);
    url.searchParams.set('t', String(Date.now()));
    const response = await fetch(url.toString(), { signal: controller.signal });
    if (!response.ok) throw new Error(`Public API config returned HTTP ${response.status}.`);
    const config: unknown = await response.json();
    if (!config || typeof config !== 'object' || !('apiUrl' in config)) {
      throw new Error('Public API config is missing apiUrl.');
    }

    apiUrl = normalizeApiUrl(config.apiUrl);
  } catch (error) {
    apiUrl = fallbackApiUrl;
    console.warn('Unable to load public API config; using EXPO_PUBLIC_API_URL.', error);
  } finally {
    if (timeout) clearTimeout(timeout);
  }

  api.defaults.baseURL = apiUrl;
  return apiUrl;
}

export function initializeApiUrl(): Promise<string> {
  if (!apiUrlPromise) apiUrlPromise = loadApiUrl();
  return apiUrlPromise;
}

let accessToken: string | null = null;
let onUnauthorized: () => void = () => {};

export function setApiToken(token: string | null) {
  accessToken = token;
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

api.interceptors.request.use(async (config) => {
  config.baseURL = await initializeApiUrl();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    if (error.response?.status === 401) {
      onUnauthorized();
    }
    return Promise.reject(error);
  },
);

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    if (!error.response) {
      return 'Không thể kết nối máy chủ. Hãy kiểm tra mạng, EXPO_PUBLIC_CONFIG_URL và EXPO_PUBLIC_API_URL.';
    }
    return error.response.data?.message || `Máy chủ trả về lỗi ${error.response.status}.`;
  }
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi. Vui lòng thử lại.';
}

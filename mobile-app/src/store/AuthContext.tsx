import * as SecureStore from 'expo-secure-store';
import { jwtDecode } from 'jwt-decode';
import { Platform } from 'react-native';
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { api, setApiToken, setUnauthorizedHandler } from '../services/api';
import { User } from '../types/api';

const TOKEN_KEY = 'english-learning-access-token';

async function readStoredToken(): Promise<string | null> {
  return Platform.OS === 'web'
    ? window.localStorage.getItem(TOKEN_KEY)
    : SecureStore.getItemAsync(TOKEN_KEY);
}

async function writeStoredToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    window.localStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

async function deleteStoredToken(): Promise<void> {
  if (Platform.OS === 'web') {
    window.localStorage.removeItem(TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

type AuthContextValue = {
  user: User | null;
  accessToken: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  updateUser: (user: User) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeUser(value: Partial<User> & { name?: string }): User {
  const displayName = value.display_name || value.name || '';
  return {
    id: value.id as string | number,
    email: value.email || '',
    name: value.name || displayName,
    display_name: displayName,
    avatar: value.avatar || null,
    role: value.role || 'learner',
  };
}

function tokenIsExpired(token: string): boolean {
  try {
    const payload = jwtDecode<{ exp?: number }>(token);
    return typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(async () => {
    setApiToken(null);
    setAccessToken(null);
    setUser(null);
    await deleteStoredToken();
  }, []);

  const signOut = useCallback(async () => {
    await clearSession();
  }, [clearSession]);

  const saveSession = useCallback(async (token: string, nextUser: User) => {
    await writeStoredToken(token);
    setApiToken(token);
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { void clearSession(); });
    return () => setUnauthorizedHandler(() => {});
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const token = await readStoredToken();
        if (!token || tokenIsExpired(token)) {
          await clearSession();
          return;
        }
        setApiToken(token);
        const response = await api.get('/api/auth/me');
        const responseUser = response.data.data?.user as Partial<User> | undefined;
        if (!responseUser) {
          await clearSession();
          return;
        }
        const currentUser = normalizeUser(responseUser);
        if (active) {
          setAccessToken(token);
          setUser(currentUser);
        }
      } catch {
        await clearSession();
      } finally {
        if (active) setLoading(false);
      }
    }
    restoreSession();
    return () => { active = false; };
  }, [clearSession]);

  useEffect(() => {
    if (!accessToken) return undefined;
    let expiry: number;
    try {
      const payload = jwtDecode<{ exp?: number }>(accessToken);
      expiry = payload.exp ? payload.exp * 1000 : 0;
    } catch {
      expiry = 0;
    }
    const timeout = setTimeout(() => { void signOut(); }, Math.max(0, expiry - Date.now()));
    return () => clearTimeout(timeout);
  }, [accessToken, signOut]);

  const signIn = useCallback(async (email: string, password: string) => {
    const response = await api.post('/api/auth/login', { email: email.trim(), password });
    const token = response.data.data?.accessToken as string | undefined;
    const responseUser = response.data.data?.user as Partial<User> | undefined;
    if (!token || !responseUser) throw new Error('Phản hồi đăng nhập không hợp lệ.');
    if (tokenIsExpired(token)) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng thử lại.');
    await saveSession(token, normalizeUser(responseUser));
  }, [saveSession]);

  const register = useCallback(async (name: string, email: string, password: string) => {
    await api.post('/api/auth/register', { name: name.trim(), email: email.trim(), password });
    await signIn(email, password);
  }, [signIn]);

  const updateUser = useCallback((nextUser: User) => setUser(normalizeUser(nextUser)), []);

  const value = useMemo(() => ({
    user,
    accessToken,
    loading,
    signIn,
    register,
    updateUser,
    signOut,
  }), [user, accessToken, loading, signIn, register, updateUser, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

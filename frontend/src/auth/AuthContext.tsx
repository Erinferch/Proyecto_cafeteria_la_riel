import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { api, TOKEN_KEY } from '../api/client';

export interface Usuario {
  id_usuario: number;
  nombre: string;
  apellido: string;
  correo: string;
  rol: 'ADMIN' | 'EMPLEADO';
  foto_url?: string | null;
}

interface AuthState {
  usuario: Usuario | null;
  cargando: boolean;
  login: (correo: string, password: string) => Promise<{ requiresCode: boolean; email?: string }>;
  loginWithToken: (token: string, usuario?: Usuario) => Promise<void>;
  logout: () => void;
  actualizarUsuario: (usuario: Usuario) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return setCargando(false);
    api.get<Usuario>('/auth/me')
      .then((r) => setUsuario(r.data))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setCargando(false));
  }, []);

  const login = async (correo: string, password: string) => {
    const { data } = await api.post<{ token?: string; usuario?: Usuario; requiresCode?: boolean; email?: string }>('/auth/login', { correo, password });
    if (data.requiresCode) {
      return { requiresCode: true, email: data.email || correo } as const;
    }
    if (data.token) {
      localStorage.setItem(TOKEN_KEY, data.token);
      setUsuario(data.usuario || null);
    }
    return { requiresCode: false } as const;
  };

  const loginWithToken = async (token: string, u?: Usuario) => {
    localStorage.setItem(TOKEN_KEY, token);
    if (u) { setUsuario(u); return; }
    const { data } = await api.get<Usuario>('/auth/me');
    setUsuario(data);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setUsuario(null);
  };
  const actualizarUsuario = (u: Usuario) => setUsuario(u);

  return <AuthContext.Provider value={{ usuario, cargando, login, loginWithToken, logout, actualizarUsuario }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}

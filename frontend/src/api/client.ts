import axios from 'axios';

export const TOKEN_KEY = 'cafe_riel_token';
export const apiBase = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
export const urlArchivo = (ruta?: string | null) => {
  if (!ruta) return '';
  if (/^https?:\/\//i.test(ruta)) return ruta;
  return `${apiBase.replace(/\/api$/, '')}${ruta.startsWith('/') ? ruta : `/${ruta}`}`;
};
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api', withCredentials: true });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err?.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      // Avoid redirect loop when already on login or when the 401 comes from the auth check itself
      const path = window.location.pathname;
      const url = String(err?.config?.url || '');
      const isAuthCheck = url.includes('/auth/me') || url.includes('/auth/login');
      if (path !== '/login' && !isAuthCheck) window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

export function mensajeError(err: unknown): string {
  const e = err as any;
  const msg = e?.response?.data?.message;
  if (Array.isArray(msg)) return msg[0];
  if (typeof msg === 'string') return msg;
  if (typeof e?.message === 'string') return e.message;
  return 'Ocurrió un error. Intenta de nuevo.';
}

import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import Cargando from '../components/Cargando';
import { useAuth } from './AuthContext';

// roles opcional: si se indica, solo esos roles pueden entrar
export default function ProtectedRoute({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { usuario, cargando } = useAuth();
  if (cargando) return <Cargando pantalla />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(usuario.rol)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

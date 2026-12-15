import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import LoginModal from '../components/auth/LoginModal';

export default function Login() {
  const { usuario, cargando } = useAuth();
  if (!cargando && usuario) return <Navigate to="/dashboard" replace />;
  return <LoginModal />;
}

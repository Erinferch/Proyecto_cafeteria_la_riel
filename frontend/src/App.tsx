import { ReactNode, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import Cargando from './components/Cargando';
import ProtectedRoute from './auth/ProtectedRoute';
import Layout from './layout/Layout';
import Categorias from './pages/Categorias';
import Insumos from './pages/Insumos';
import Inicio from './pages/Inicio';
import Productos from './pages/Productos';
import Login from './pages/Login';
import Ventas from './pages/Ventas';
import Ordenes from './pages/Ordenes';
import Reportes from './pages/Reportes';
import Usuarios from './pages/Usuarios';
import Menu from './pages/Menu';
import ResetPassword from './pages/ResetPassword';
import VerificarCorreo from './pages/VerificarCorreo';
import CopiarCodigo from './pages/CopiarCodigo';

// Muestra la animación al abrir la página, mientras se verifica la sesión (mínimo 1.4 s)
function Arranque({ children }: { children: ReactNode }) {
  const { cargando } = useAuth();
  const [espera, setEspera] = useState(true);
  useEffect(() => { const t = setTimeout(() => setEspera(false), 1400); return () => clearTimeout(t); }, []);
  if (espera || cargando) return <Cargando pantalla />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <Arranque>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verificar-correo" element={<VerificarCorreo />} />
          <Route path="/copiar-codigo" element={<CopiarCodigo />} />

          {/* Todas las páginas internas comparten el panel (menú lateral + barra superior) */}
          <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route path="/dashboard" element={<Inicio />} />
            <Route path="/ventas" element={<Ventas />} />
            <Route path="/ordenes" element={<Ordenes />} />
            <Route path="/productos" element={<Productos />} />
            <Route path="/insumos" element={<Insumos />} />
            <Route path="/reportes" element={<Reportes />} />
            {/* Solo administrador */}
            <Route path="/categorias" element={<ProtectedRoute roles={['ADMIN']}><Categorias /></ProtectedRoute>} />
            <Route path="/usuarios" element={<ProtectedRoute roles={['ADMIN']}><Usuarios /></ProtectedRoute>} />
            <Route path="/menu" element={<ProtectedRoute roles={['ADMIN']}><Menu /></ProtectedRoute>} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      </Arranque>
    </AuthProvider>
  );
}

import { FormEvent, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { api, mensajeError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import Modal from '../components/Modal';
import Icon from './Icon';
import { NAVEGACION } from './navegacion';
import SelectorCloudinary, { RecursoCloudinary } from '../components/SelectorCloudinary';
import AvatarUsuario from '../components/AvatarUsuario';

export default function Layout() {
  const { usuario, logout, actualizarUsuario } = useAuth();
  const [abierto, setAbierto] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setAbierto(false), [pathname]);
  const items = NAVEGACION.filter((i) => !i.roles || (usuario && i.roles.includes(usuario.rol)));
  const titulo = items.find((i) => pathname.startsWith(i.ruta))?.etiqueta ?? 'Inicio';
  const avatar = <AvatarUsuario nombre={usuario?.nombre} apellido={usuario?.apellido} foto={usuario?.foto_url} />;

  // Cambio de contraseña del usuario conectado
  const [cuenta, setCuenta] = useState(false);
  const [salir, setSalir] = useState(false);
  const [ajustes, setAjustes] = useState(false);
  const [perfil, setPerfil] = useState({ nombre: '', apellido: '', correo: '', foto_url: '' });
  const [selectorFoto, setSelectorFoto] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [pass, setPass] = useState({ actual: '', nueva: '', repetir: '' });
  const [errorPass, setErrorPass] = useState('');
  const [okPass, setOkPass] = useState('');
  const [guardandoPass, setGuardandoPass] = useState(false);

  const abrirCuenta = () => {
    setPass({ actual: '', nueva: '', repetir: '' });
    setErrorPass('');
    setOkPass('');
    setCuenta(true);
    setPerfil({ nombre: usuario?.nombre || '', apellido: usuario?.apellido || '', correo: usuario?.correo || '', foto_url: usuario?.foto_url || '' });
    setSelectorFoto(false);
  };
  const guardarPerfil = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/auth/profile', perfil);
      actualizarUsuario(data);
      setCuenta(false);
    } catch (err) { setErrorPass(mensajeError(err)); }
  };
  const subirFoto = async (file?: File) => {
    if (!file) return;
    setSubiendoFoto(true);
    try {
      const fd = new FormData();
      fd.append('foto', file);
      const { data } = await api.post('/auth/profile/photo', fd);
      actualizarUsuario(data);
      setPerfil((p) => ({ ...p, foto_url: data.foto_url || '' }));
    } catch (err) { setErrorPass(mensajeError(err)); }
    finally { setSubiendoFoto(false); }
  };

  const guardarPass = async (e: FormEvent) => {
    e.preventDefault();
    setErrorPass('');
    setOkPass('');

    if (pass.nueva !== pass.repetir) {
      setErrorPass('La nueva contraseña y su confirmación no coinciden.');
      return;
    }

    setGuardandoPass(true);
    try {
      await api.put('/auth/password', { actual: pass.actual, nueva: pass.nueva });
      setPass({ actual: '', nueva: '', repetir: '' });
      setOkPass('Contraseña actualizada correctamente.');
    } catch (err) {
      setErrorPass(mensajeError(err));
    } finally {
      setGuardandoPass(false);
    }
  };

  return (
    <div className="app-shell">
      {abierto && <div className="mobile-overlay" onClick={() => setAbierto(false)} />}
      <aside className={`sidebar ${abierto ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><img src="/brand/logo-light.png" alt="El Café de la Riel" /></div>
          <div><strong>El Café de la Riel</strong><span>Gestión de cafetería</span></div>
        </div>
        <div className="sidebar-label">MENÚ PRINCIPAL</div>
        <nav className="side-nav">
          {items.map((i) => <NavLink key={i.ruta} to={i.ruta} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}><Icon name={i.icono} /> <span>{i.etiqueta}</span></NavLink>)}
        </nav>
        <div className="sidebar-bottom">
           <div className="mini-profile"><div className="avatar">{avatar}</div><div><strong>{usuario?.nombre}</strong><span>{usuario?.rol === 'ADMIN' ? 'Administrador' : 'Empleado'}</span></div></div>
          <button className="logout-btn" onClick={abrirCuenta}><Icon name="lock" /><span>Mi cuenta</span></button>
          <button className="logout-btn" onClick={() => setSalir(true)}><Icon name="logout" /><span>Cerrar sesión</span></button>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setAbierto(true)} aria-label="Abrir menú"><Icon name="menu" /></button>
          <div className="top-title"><span>Panel</span><h1>{titulo}</h1></div>
          <div className="top-user"><div className="user-copy"><strong>{usuario?.nombre} {usuario?.apellido}</strong><span>{usuario?.rol === 'ADMIN' ? 'Administrador' : 'Empleado'}</span></div><div className="avatar">{avatar}</div><button className="gear-button" aria-label="Configuración" onClick={() => setAjustes(!ajustes)}><Icon name="settings" /></button>{ajustes && <div className="gear-menu"><button onClick={() => { setAjustes(false); abrirCuenta(); }}>Mi cuenta</button><button onClick={() => { setAjustes(false); setSalir(true); }}>Cerrar sesión</button></div>}</div>
        </header>
        <main className="page"><Outlet /></main>
      </div>

      {cuenta && (
        <Modal titulo="Mi cuenta" onCerrar={() => setCuenta(false)} ancho={480}>
          <div className="cuenta-head">
            <div className="avatar">{avatar}</div>
            <div>
              <strong>{usuario?.nombre} {usuario?.apellido}</strong>
              <span>{usuario?.correo} · {usuario?.rol === 'ADMIN' ? 'Administrador' : 'Empleado'}</span>
            </div>
          </div>

          <form onSubmit={guardarPerfil} className="form">
            <label>Nombre</label><input value={perfil.nombre} onChange={(e) => setPerfil({ ...perfil, nombre: e.target.value })} required />
            <label>Apellido</label><input value={perfil.apellido} onChange={(e) => setPerfil({ ...perfil, apellido: e.target.value })} />
            <label>Correo</label><input type="email" value={perfil.correo} onChange={(e) => setPerfil({ ...perfil, correo: e.target.value })} required />
            <label>Foto de perfil <span className="suave">(opcional)</span></label>
            <div className="perfil-foto-control">
              <div className="avatar"><AvatarUsuario nombre={perfil.nombre} apellido={perfil.apellido} foto={perfil.foto_url} /></div>
              <label className="btn-sec perfil-file-button">
                {subiendoFoto ? 'Subiendo…' : perfil.foto_url ? 'Cambiar foto' : 'Seleccionar archivo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => subirFoto(e.target.files?.[0])} disabled={subiendoFoto} />
              </label>
              {perfil.foto_url && <button type="button" className="btn-sec" onClick={() => setPerfil({ ...perfil, foto_url: '' })}>Quitar</button>}
            </div>
            {selectorFoto && (
              <div className="perfil-cloudinary-panel">
                <SelectorCloudinary
                  value={perfil.foto_url ? { public_id: '', secure_url: perfil.foto_url } : null}
                  onChange={(r: RecursoCloudinary | null) => {
                    setPerfil({ ...perfil, foto_url: r?.secure_url || '' });
                    setSelectorFoto(false);
                  }}
                />
              </div>
            )}
            <div className="form-pie"><button className="btn" disabled={!perfil.nombre || !perfil.correo}>Guardar perfil</button></div>
          </form>
          <form onSubmit={guardarPass} className="form">
            <hr />
            <h4>Cambiar contraseña</h4>
            <label>Contraseña actual</label>
            <input
              type="password"
              autoComplete="current-password"
              value={pass.actual}
              onChange={(e) => setPass({ ...pass, actual: e.target.value })}
              required
              autoFocus
            />

            <div className="fila-2">
              <div>
                <label>Nueva contraseña</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={pass.nueva}
                  onChange={(e) => setPass({ ...pass, nueva: e.target.value })}
                  required
                  placeholder="Mínimo 8 caracteres"
                />
              </div>
              <div>
                <label>Repetir nueva contraseña</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={pass.repetir}
                  onChange={(e) => setPass({ ...pass, repetir: e.target.value })}
                  required
                />
              </div>
            </div>

            {errorPass && <div className="alerta">{errorPass}</div>}
            {okPass && <div className="exito-banner compacto"><span>✓</span><p>{okPass}</p></div>}

            <div className="form-pie">
              <button type="button" className="btn-sec" onClick={() => setCuenta(false)}>Cerrar</button>
              <button className="btn" disabled={guardandoPass || !pass.actual || pass.nueva.length < 8}>
                {guardandoPass ? 'Guardando…' : 'Cambiar contraseña'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Panel de confirmación para cerrar la sesión */}
      {salir && (
        <Modal titulo="Cerrar sesión" onCerrar={() => setSalir(false)} ancho={420}>
          <div className="logout-panel">
            <div className="logout-icon"><Icon name="logout" /></div>
            <p>¿Quieres cerrar tu sesión? Tendrás que ingresar de nuevo con tu correo y contraseña.</p>
            <span>{usuario?.nombre} {usuario?.apellido} · {usuario?.correo}</span>
          </div>
          <div className="form-pie">
            <button className="btn-sec" onClick={() => setSalir(false)}>Cancelar</button>
            <button className="btn" onClick={() => { setSalir(false); logout(); }}>Sí, cerrar sesión</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

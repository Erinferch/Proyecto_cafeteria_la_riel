import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, mensajeError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import Modal from '../components/Modal';
import Cargando from '../components/Cargando';
import { fechaHora, iniciales } from '../utils/formato';

/* ============================ TIPOS ============================ */

interface Rol {
  id_rol: number;
  nom_rol: string;
  descripcion: string | null;
}

interface Usuario {
  id_usuario: number;
  nombre: string;
  apellido: string;
  correo: string;
  activo: boolean;
  fecha_registro: string;
  id_rol: number;
  rol: Rol;
}

interface Edit {
  id_usuario?: number;
  nombre: string;
  apellido: string;
  correo: string;
  password: string;
  id_rol: string;
  activo: boolean;
}

const etiquetaRol = (r?: string) => (r === 'ADMIN' ? 'Administrador' : 'Empleado');

/* ============================ PÁGINA ============================ */

export default function Usuarios() {
  const { usuario: yo } = useAuth();

  const [lista, setLista] = useState<Usuario[]>([]);
  const [roles, setRoles] = useState<Rol[]>([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);

  const [editando, setEditando] = useState<Edit | null>(null);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const [q, setQ] = useState('');
  const [rolFiltro, setRolFiltro] = useState('');

  /* -------------------- cargar -------------------- */

  const cargar = useCallback(() => {
    setCargando(true);
    Promise.all([
      api.get<Usuario[]>('/usuarios'),
      api.get<Rol[]>('/usuarios/roles'),
    ])
      .then(([u, r]) => {
        setLista(u.data);
        setRoles(r.data);
        setError('');
      })
      .catch((e) => setError(mensajeError(e)))
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  /* -------------------- filtros -------------------- */

  const filtrados = lista.filter((u) => {
    const texto = q.trim().toLowerCase();
    const coincideTexto =
      !texto ||
      `${u.nombre} ${u.apellido}`.toLowerCase().includes(texto) ||
      u.correo.toLowerCase().includes(texto);
    const coincideRol = !rolFiltro || String(u.id_rol) === rolFiltro;
    return coincideTexto && coincideRol;
  });

  /* -------------------- alta / edición -------------------- */

  const nuevo = () => {
    setErrorForm('');
    const rolPorDefecto = roles.find((r) => r.nom_rol === 'EMPLEADO') ?? roles[0];
    setEditando({
      nombre: '',
      apellido: '',
      correo: '',
      password: '',
      id_rol: String(rolPorDefecto?.id_rol ?? ''),
      activo: true,
    });
  };

  const editar = (u: Usuario) => {
    setErrorForm('');
    setEditando({
      id_usuario: u.id_usuario,
      nombre: u.nombre,
      apellido: u.apellido,
      correo: u.correo,
      password: '',
      id_rol: String(u.id_rol),
      activo: u.activo,
    });
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!editando || guardando) return;

    setGuardando(true);
    setErrorForm('');

    const base = {
      nombre: editando.nombre.trim(),
      apellido: editando.apellido.trim(),
      correo: editando.correo.trim(),
      id_rol: Number(editando.id_rol),
      activo: editando.activo,
    };

    try {
      if (editando.id_usuario) {
        await api.put(`/usuarios/${editando.id_usuario}`, {
          ...base,
          ...(editando.password ? { password: editando.password } : {}),
        });
      } else {
        await api.post('/usuarios', { ...base, password: editando.password });
      }
      setEditando(null);
      cargar();
    } catch (err) {
      setErrorForm(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  /* -------------------- activar / desactivar -------------------- */

  const cambiarEstado = async (u: Usuario) => {
    if (u.id_usuario === yo?.id_usuario) return;
    const accion = u.activo ? 'desactivar' : 'activar';
    if (!confirm(`¿${accion[0].toUpperCase()}${accion.slice(1)} a ${u.nombre} ${u.apellido}?`)) return;

    try {
      await api.patch(`/usuarios/${u.id_usuario}/estado`, { activo: !u.activo });
      setLista((actual) =>
        actual.map((x) => (x.id_usuario === u.id_usuario ? { ...x, activo: !u.activo } : x)),
      );
    } catch (err) {
      setError(mensajeError(err));
    }
  };

  /* -------------------- render -------------------- */

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">EQUIPO</span>
          <h2>Usuarios y roles</h2>
          <p>Da de alta al personal, asigna su rol y controla quién puede entrar al sistema.</p>
        </div>
        <button className="btn" onClick={nuevo} disabled={roles.length === 0}>+ Nuevo usuario</button>
      </div>

      {error && <div className="alerta">{error}<button className="alerta-cerrar" onClick={() => setError('')} aria-label="Cerrar">×</button></div>}

      <div className="product-toolbar">
        <div className="search-box">
          <span>⌕</span>
          <input placeholder="Buscar por nombre o correo…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select value={rolFiltro} onChange={(e) => setRolFiltro(e.target.value)}>
          <option value="">Todos los roles</option>
          {roles.map((r) => <option key={r.id_rol} value={r.id_rol}>{etiquetaRol(r.nom_rol)}</option>)}
        </select>
        <span className="result-count">{filtrados.length} de {lista.length}</span>
      </div>

      <section className="panel">
        {cargando ? (
          <Cargando />
        ) : filtrados.length === 0 ? (
          <p className="sub" style={{ margin: 0 }}>No hay usuarios que coincidan con el filtro.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Registro</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtrados.map((u) => {
                const soyYo = u.id_usuario === yo?.id_usuario;
                return (
                  <tr key={u.id_usuario} className={u.activo ? '' : 'inactivo'}>
                    <td>
                      <div className="celda-usuario">
                        <div className="avatar">{iniciales(u.nombre, u.apellido)}</div>
                        <div>
                          <strong>{u.nombre} {u.apellido}{soyYo && <span className="chip chip-admin" style={{ marginLeft: 8 }}>Tú</span>}</strong>
                          <div className="suave pequeno">ID #{u.id_usuario}</div>
                        </div>
                      </div>
                    </td>
                    <td className="suave">{u.correo}</td>
                    <td>
                      <span className={`chip ${u.rol?.nom_rol === 'ADMIN' ? 'chip-rol-admin' : 'chip-rol-empleado'}`}>
                        {etiquetaRol(u.rol?.nom_rol)}
                      </span>
                    </td>
                    <td className="suave">{fechaHora(u.fecha_registro)}</td>
                    <td>
                      <div className="estado-cuenta">
                        <button
                          className={`switch ${u.activo ? 'on' : ''}`}
                          onClick={() => cambiarEstado(u)}
                          disabled={soyYo}
                          title={soyYo ? 'No puedes desactivar tu propia cuenta' : u.activo ? 'Desactivar' : 'Activar'}
                        >
                          <span />
                        </button>
                        <span className="suave pequeno">{u.activo ? 'Activo' : 'Inactivo'}</span>
                      </div>
                    </td>
                    <td className="fila-acciones">
                      <button className="btn-sec" onClick={() => editar(u)}>Editar</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {editando && (
        <Modal
          titulo={editando.id_usuario ? 'Editar usuario' : 'Nuevo usuario'}
          onCerrar={() => setEditando(null)}
          ancho={560}
        >
          <form onSubmit={guardar} className="form">
            <div className="fila-2">
              <div>
                <label>Nombre</label>
                <input
                  value={editando.nombre}
                  onChange={(e) => setEditando({ ...editando, nombre: e.target.value })}
                  required
                  autoFocus
                  maxLength={60}
                />
              </div>
              <div>
                <label>Apellido</label>
                <input
                  value={editando.apellido}
                  onChange={(e) => setEditando({ ...editando, apellido: e.target.value })}
                  required
                  maxLength={60}
                />
              </div>
            </div>

            <label>Correo electrónico</label>
            <input
              type="email"
              value={editando.correo}
              onChange={(e) => setEditando({ ...editando, correo: e.target.value })}
              required
              maxLength={120}
            />

            <div className="fila-2">
              <div>
                <label>{editando.id_usuario ? 'Nueva contraseña (opcional)' : 'Contraseña'}</label>
                <input
                  type="password"
                  value={editando.password}
                  onChange={(e) => setEditando({ ...editando, password: e.target.value })}
                  required={!editando.id_usuario}
                  minLength={8}
                  placeholder={editando.id_usuario ? 'Dejar vacío para no cambiar' : 'Mínimo 8 caracteres'}
                />
              </div>
              <div>
                <label>Rol</label>
                <select
                  value={editando.id_rol}
                  onChange={(e) => setEditando({ ...editando, id_rol: e.target.value })}
                  required
                >
                  <option value="" disabled>Elige un rol…</option>
                  {roles.map((r) => (
                    <option key={r.id_rol} value={r.id_rol}>{etiquetaRol(r.nom_rol)}</option>
                  ))}
                </select>
              </div>
            </div>

            <label className="check">
              <input
                type="checkbox"
                checked={editando.activo}
                disabled={editando.id_usuario === yo?.id_usuario}
                onChange={(e) => setEditando({ ...editando, activo: e.target.checked })}
              />
              Usuario activo (puede iniciar sesión)
            </label>
            {editando.id_usuario === yo?.id_usuario && (
              <small className="suave pequeno">No puedes desactivar tu propia cuenta.</small>
            )}

            {errorForm && <div className="alerta">{errorForm}</div>}

            <div className="form-pie">
              <button type="button" className="btn-sec" onClick={() => setEditando(null)}>Cancelar</button>
              <button className="btn" disabled={guardando || !editando.id_rol}>
                {guardando ? 'Guardando…' : 'Guardar usuario'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

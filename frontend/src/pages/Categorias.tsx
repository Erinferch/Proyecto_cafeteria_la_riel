import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, mensajeError } from '../api/client';
import Modal from '../components/Modal';

interface Categoria { id_categoria: number; nom_categoria: string; descripcion: string | null }

export default function Categorias() {
  const [lista, setLista] = useState<Categoria[]>([]);
  const [error, setError] = useState('');
  const [editando, setEditando] = useState<Partial<Categoria> | null>(null);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(() => {
    api.get<Categoria[]>('/categorias').then((r) => setLista(r.data)).catch((e) => setError(mensajeError(e)));
  }, []);
  useEffect(cargar, [cargar]);

  const abrir = (c: Partial<Categoria>) => { setErrorForm(''); setEditando(c); };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    setGuardando(true); setErrorForm('');
    const body = { nom_categoria: editando.nom_categoria?.trim(), descripcion: editando.descripcion?.trim() ?? '' };
    try {
      if (editando.id_categoria) await api.put(`/categorias/${editando.id_categoria}`, body);
      else await api.post('/categorias', body);
      setEditando(null); cargar();
    } catch (err) { setErrorForm(mensajeError(err)); }
    finally { setGuardando(false); }
  };

  const eliminar = async (c: Categoria) => {
    if (!confirm(`¿Eliminar la categoría "${c.nom_categoria}"?`)) return;
    try { await api.delete(`/categorias/${c.id_categoria}`); cargar(); }
    catch (err) { setError(mensajeError(err)); }
  };

  return (
    <>
      <div className="acciones">
        <p className="sub" style={{ margin: 0 }}>{lista.length} {lista.length === 1 ? 'categoría' : 'categorías'}</p>
        <button className="btn" onClick={() => abrir({ nom_categoria: '', descripcion: '' })}>+ Nueva categoría</button>
      </div>
      {error && <div className="alerta">{error}</div>}

      <section className="panel">
        {lista.length === 0 ? <p className="sub">Aún no hay categorías.</p> : (
          <table>
            <thead><tr><th>Nombre</th><th>Descripción</th><th /></tr></thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id_categoria}>
                  <td><strong>{c.nom_categoria}</strong></td>
                  <td className="suave">{c.descripcion || '—'}</td>
                  <td className="fila-acciones">
                    <button className="btn-sec" onClick={() => abrir(c)}>Editar</button>
                    <button className="btn-peligro" onClick={() => eliminar(c)}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {editando && (
        <Modal titulo={editando.id_categoria ? 'Editar categoría' : 'Nueva categoría'} onCerrar={() => setEditando(null)}>
          <form onSubmit={guardar} className="form">
            <label>Nombre</label>
            <input value={editando.nom_categoria ?? ''} onChange={(e) => setEditando({ ...editando, nom_categoria: e.target.value })} required autoFocus maxLength={60} />
            <label>Descripción</label>
            <textarea rows={3} value={editando.descripcion ?? ''} onChange={(e) => setEditando({ ...editando, descripcion: e.target.value })} maxLength={200} />
            {errorForm && <div className="alerta">{errorForm}</div>}
            <div className="form-pie">
              <button type="button" className="btn-sec" onClick={() => setEditando(null)}>Cancelar</button>
              <button className="btn" disabled={guardando || !editando.nom_categoria?.trim()}>{guardando ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

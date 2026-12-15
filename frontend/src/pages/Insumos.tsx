import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, mensajeError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import Modal from '../components/Modal';

interface Insumo {
  id_insumo: number;
  nom_insumo: string;
  descripcion: string | null;
  unidad_medida: string;
  stock_actual: number;
  stock_minimo: number;
  activo: boolean;
  estado_manual: string;
}
type Edit = Omit<Partial<Insumo>, 'stock_actual' | 'stock_minimo'> & {
  stock_actual: string;
  stock_minimo: string;
};

const UNIDADES = ['kg', 'g', 'l', 'ml', 'unid', 'paquete'];
const ESTADOS = [
  { valor: 'AGOTADO', texto: 'Agotado' },
  { valor: 'POR_AGOTARSE', texto: 'Por agotarse' },
  { valor: 'COMPRADO', texto: 'Comprado' },
];

function estado(i: Insumo) {
  // El aviso del empleado y la compra del admin se muestran antes que el stock.
  if (i.estado_manual === 'COMPRADO') return { t: 'Comprado', c: 'chip-azul' };
  if (i.estado_manual === 'AGOTADO' || i.stock_actual === 0) return { t: 'Agotado', c: 'chip-rojo' };
  if (i.estado_manual === 'POR_AGOTARSE' || i.stock_actual <= i.stock_minimo) {
    return { t: 'Por agotarse', c: 'chip-naranja' };
  }
  return { t: 'Por agotarse', c: 'chip-naranja' };
}

export default function Insumos() {
  const esAdmin = useAuth().usuario?.rol === 'ADMIN';
  const [lista, setLista] = useState<Insumo[]>([]);
  const [filtro, setFiltro] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [editando, setEditando] = useState<Edit | null>(null);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const [reportando, setReportando] = useState<Insumo | null>(null);
  const [cantObservada, setCantObservada] = useState('');
  const [detalle, setDetalle] = useState('');
  const [errorReporte, setErrorReporte] = useState('');
  const [enviandoReporte, setEnviandoReporte] = useState(false);

  const cargar = useCallback(() => {
    api
      .get<Insumo[]>('/insumos', { params: filtro ? { estado: filtro } : {} })
      .then((r) => setLista(r.data))
      .catch((e) => setError(mensajeError(e)));
  }, [filtro]);
  useEffect(cargar, [cargar]);

  const nuevo = () => {
    setErrorForm('');
    setEditando({
      nom_insumo: '', descripcion: '', unidad_medida: 'kg',
      stock_actual: '0', stock_minimo: '0', activo: true, estado_manual: 'AGOTADO',
    });
  };

  const editar = (i: Insumo) => {
    setErrorForm('');
    setEditando({ ...i, stock_actual: String(i.stock_actual), stock_minimo: String(i.stock_minimo) });
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    setGuardando(true);
    setErrorForm('');
    const body = {
      nom_insumo: editando.nom_insumo?.trim(),
      descripcion: editando.descripcion?.trim() ?? '',
      unidad_medida: editando.unidad_medida?.trim(),
      stock_actual: Number(editando.stock_actual),
      stock_minimo: Number(editando.stock_minimo),
      activo: editando.activo ?? true,
      estado_manual: editando.estado_manual ?? 'AUTO',
    };
    try {
      if (editando.id_insumo) await api.put(`/insumos/${editando.id_insumo}`, body);
      else await api.post('/insumos', body);
      setEditando(null);
      setAviso('Insumo guardado. El estado se actualizó según lo indicado.');
      cargar();
    } catch (err) {
      setErrorForm(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  // Empleado marca el faltante; admin marca la compra.
  const marcar = async (i: Insumo, estadoManual: string) => {
    setError('');
    try {
      const { data } = await api.patch<Insumo>(`/insumos/${i.id_insumo}/estado`, { estado: estadoManual });
      setLista((actual) => actual.map((x) => (x.id_insumo === i.id_insumo ? data : x)));
      setAviso(
        estadoManual === 'POR_AGOTARSE'
          ? `${i.nom_insumo} marcado como "Por agotarse". El administrador ya puede verlo.`
          : `${i.nom_insumo} marcado como comprado. Actualiza el stock y elige el estado final.`,
      );
    } catch (err) {
      setError(mensajeError(err));
    }
  };

  const abrirReporte = (i: Insumo) => {
    setErrorReporte('');
    setCantObservada('');
    setDetalle('');
    setReportando(i);
  };

  const enviarReporte = async (e: FormEvent) => {
    e.preventDefault();
    if (!reportando || enviandoReporte) return;

    setEnviandoReporte(true);
    setErrorReporte('');

    try {
      await api.post('/reportes/insumos', {
        id_insumo: reportando.id_insumo,
        cant_observada: cantObservada === '' ? undefined : Number(cantObservada),
        descripcion: detalle.trim(),
      });
      setReportando(null);
      setAviso(`Reporte enviado: ${reportando.nom_insumo}. El administrador podrá revisarlo.`);
    } catch (err) {
      setErrorReporte(mensajeError(err));
    } finally {
      setEnviandoReporte(false);
    }
  };

  const solicitudes = lista.filter(
    (i) => i.estado_manual === 'POR_AGOTARSE' || i.estado_manual === 'COMPRADO',
  );

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">INVENTARIO</span>
          <h2>Insumos</h2>
          <p>
            {esAdmin
              ? 'Controla el stock, atiende los avisos del equipo y registra las compras.'
              : 'Consulta el inventario, marca lo que esté por agotarse y reporta faltantes.'}
          </p>
        </div>
        <div className="heading-acciones">
          <Link to="/reportes" className="btn-sec">Ver reportes</Link>
          {esAdmin && <button className="btn" onClick={nuevo}>＋ Nuevo insumo</button>}
        </div>
      </div>

      <div className="acciones">
        <select className="filtro" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="">Todos los insumos</option>
          <option value="bajo">Por agotarse</option>
          <option value="agotado">Agotados</option>
          <option value="solicitud">Con aviso del equipo</option>
        </select>
        <span className="result-count">{lista.length} insumos</span>
      </div>

      {error && <div className="alerta">{error}<button className="alerta-cerrar" onClick={() => setError('')} aria-label="Cerrar">×</button></div>}
      {aviso && <div className="exito-banner"><span>✓</span><p>{aviso}</p><button onClick={() => setAviso('')} aria-label="Cerrar">×</button></div>}

      {esAdmin && solicitudes.length > 0 && (
        <section className="panel solicitudes-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">AVISOS DEL EQUIPO</span>
              <h3>Solicitudes de compra</h3>
            </div>
            <span className="chip chip-naranja">{solicitudes.length}</span>
          </div>

          <div className="solicitudes-lista">
            {solicitudes.map((i) => (
              <div className="solicitud-row" key={i.id_insumo}>
                <div>
                  <strong>{i.nom_insumo}</strong>
                  <span>
                    {estado(i).t} · quedan {i.stock_actual} {i.unidad_medida} (mínimo {i.stock_minimo})
                  </span>
                </div>
                {i.estado_manual === 'POR_AGOTARSE' ? (
                  <button className="btn" onClick={() => marcar(i, 'COMPRADO')}>✓ Comprar</button>
                ) : (
                  <button className="btn-sec" onClick={() => editar(i)}>Actualizar stock y estado</button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="panel">
        {lista.length === 0 ? (
          <p className="sub">No hay insumos para mostrar.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Insumo</th><th>Stock actual</th><th>Mínimo</th><th>Estado</th><th /></tr>
            </thead>
            <tbody>
              {lista.map((i) => {
                const e = estado(i);
                return (
                  <tr key={i.id_insumo} className={i.activo ? '' : 'inactivo'}>
                    <td>
                      <strong>{i.nom_insumo}</strong>
                      {!i.activo && <span className="chip" style={{ marginLeft: 8 }}>Inactivo</span>}
                      <div className="suave pequeno">{i.descripcion}</div>
                    </td>
                    <td>{i.stock_actual} {i.unidad_medida}</td>
                    <td>{i.stock_minimo} {i.unidad_medida}</td>
                    <td>
                      <span className={`chip ${e.c}`}>{e.t}</span>
                      {i.estado_manual === 'POR_AGOTARSE' && <div className="suave pequeno">Aviso del equipo</div>}
                      {i.estado_manual === 'COMPRADO' && <div className="suave pequeno">Comprado · actualizar</div>}
                    </td>
                    <td className="fila-acciones">
                      {!esAdmin && (
                        i.estado_manual === 'COMPRADO' ? (
                          <span className="chip chip-azul">Comprado</span>
                        ) : i.estado_manual === 'POR_AGOTARSE' ? (
                          <span className="chip chip-naranja">Marcado</span>
                        ) : (
                          <button className="btn-sec" onClick={() => marcar(i, 'POR_AGOTARSE')}>
                            Marcar por agotarse
                          </button>
                        )
                      )}
                      {esAdmin && i.estado_manual === 'POR_AGOTARSE' && (
                        <button className="btn-sec" onClick={() => marcar(i, 'COMPRADO')}>Comprar</button>
                      )}
                      <button className="btn-sec" onClick={() => abrirReporte(i)}>Reportar</button>
                      {esAdmin && <button className="btn-sec" onClick={() => editar(i)}>Editar</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {editando && (
        <Modal titulo={editando.id_insumo ? 'Editar insumo' : 'Nuevo insumo'} onCerrar={() => setEditando(null)} ancho={560}>
          <form onSubmit={guardar} className="form">
            <label>Nombre</label>
            <input value={editando.nom_insumo ?? ''} onChange={(e) => setEditando({ ...editando, nom_insumo: e.target.value })} required autoFocus maxLength={100} />
            <label>Descripción</label>
            <input value={editando.descripcion ?? ''} onChange={(e) => setEditando({ ...editando, descripcion: e.target.value })} maxLength={200} />
            <div className="fila-2">
              <div>
                <label>Unidad de medida</label>
                <input list="unidades" value={editando.unidad_medida ?? ''} onChange={(e) => setEditando({ ...editando, unidad_medida: e.target.value })} required maxLength={20} />
                <datalist id="unidades">{UNIDADES.map((u) => <option key={u} value={u} />)}</datalist>
              </div>
              <div>
                <label>Stock actual</label>
                <input type="number" min="0" step="0.01" value={editando.stock_actual} onChange={(e) => setEditando({ ...editando, stock_actual: e.target.value })} required />
              </div>
              <div>
                <label>Stock mínimo</label>
                <input type="number" min="0" step="0.01" value={editando.stock_minimo} onChange={(e) => setEditando({ ...editando, stock_minimo: e.target.value })} required />
              </div>
              <div>
                <label>Estado</label>
                <select
                   value={editando.estado_manual ?? 'AGOTADO'}
                  onChange={(e) => setEditando({ ...editando, estado_manual: e.target.value })}
                >
                  {ESTADOS.map((op) => <option key={op.valor} value={op.valor}>{op.texto}</option>)}
                </select>
              </div>
            </div>
            <p className="sub pequeno estado-ayuda">
               El estado elegido se conserva. Actualiza también el stock para mantener consistente el inventario.
            </p>
            <label className="check"><input type="checkbox" checked={editando.activo ?? true} onChange={(e) => setEditando({ ...editando, activo: e.target.checked })} /> Insumo activo</label>
            {errorForm && <div className="alerta">{errorForm}</div>}
            <div className="form-pie">
              <button type="button" className="btn-sec" onClick={() => setEditando(null)}>Cancelar</button>
              <button className="btn" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </form>
        </Modal>
      )}

      {reportando && (
        <Modal titulo={`Reportar · ${reportando.nom_insumo}`} onCerrar={() => setReportando(null)}>
          <form onSubmit={enviarReporte} className="form">
            <p className="sub" style={{ marginTop: 0 }}>
              Avisa al administrador si este insumo falta, la cantidad no coincide o hay un problema de calidad.
            </p>

            <div className="reporte-insumo">
              <span>Stock registrado</span>
              <strong>{reportando.stock_actual} {reportando.unidad_medida}</strong>
            </div>

            <label>Cantidad observada (opcional)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={cantObservada}
              onChange={(e) => setCantObservada(e.target.value)}
              placeholder="Ej. 1.5"
            />

            <label>¿Qué falta o qué ocurre?</label>
            <textarea
              rows={3}
              maxLength={300}
              value={detalle}
              onChange={(e) => setDetalle(e.target.value)}
              placeholder="Describe el faltante o problema…"
              required
            />

            {errorReporte && <div className="alerta">{errorReporte}</div>}

            <div className="form-pie">
              <button type="button" className="btn-sec" onClick={() => setReportando(null)}>Cancelar</button>
              <button className="btn" disabled={enviandoReporte || !detalle.trim()}>
                {enviandoReporte ? 'Enviando…' : 'Enviar reporte'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

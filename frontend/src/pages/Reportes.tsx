import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { api, mensajeError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import Modal from '../components/Modal';
import Cargando from '../components/Cargando';
import { bs, fechaHora, fechaLarga, hoyISO, primerDiaMesISO } from '../utils/formato';

/* ============================ TIPOS ============================ */

interface Diario {
  fecha: string;
  total_dia: number;
  efectivo: number;
  qr: number;
  cantidad_ventas: number;
}

interface FilaRango {
  fecha: string;
  total: number;
  ventas: number;
  efectivo: number;
  qr: number;
}

interface TopProducto {
  id_producto: number;
  nom_producto: string;
  unidades: number;
  ingresos: number;
}

interface Critico {
  id_insumo: number;
  nom_insumo: string;
  unidad_medida: string;
  stock_actual: number;
  stock_minimo: number;
  situacion: 'AGOTADO' | 'POR_AGOTARSE';
}

interface Insumo {
  id_insumo: number;
  nom_insumo: string;
  unidad_medida: string;
  activo: boolean;
}

interface Observacion {
  id_reporte: number;
  cant_observada: number | null;
  descripcion: string | null;
  fec_reporte: string;
  estado: 'PENDIENTE' | 'REVISADO' | 'ATENDIDO' | string;
  insumo: { nom_insumo: string; unidad_medida: string };
  usuario: { nombre: string; apellido: string };
}

const ESTADOS = ['PENDIENTE', 'REVISADO', 'ATENDIDO'];
const etiquetaEstado: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  REVISADO: 'Revisado',
  ATENDIDO: 'Atendido',
};
const claseEstado: Record<string, string> = {
  PENDIENTE: 'chip-naranja',
  REVISADO: 'chip-azul',
  ATENDIDO: 'chip-verde',
};

const fechaCorta = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-BO', { day: '2-digit', month: 'short' });

/* ============================ PÁGINA ============================ */

export default function Reportes() {
  const { usuario } = useAuth();
  const esAdmin = usuario?.rol === 'ADMIN';

  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  /* --- estadísticas (solo admin) --- */
  const [fecha, setFecha] = useState(hoyISO());
  const [diario, setDiario] = useState<Diario | null>(null);

  const [desde, setDesde] = useState(primerDiaMesISO());
  const [hasta, setHasta] = useState(hoyISO());
  const [rango, setRango] = useState<FilaRango[]>([]);
  const [cargandoRango, setCargandoRango] = useState(false);

  const [top, setTop] = useState<TopProducto[]>([]);
  const [criticos, setCriticos] = useState<Critico[]>([]);
  const [cargandoResumen, setCargandoResumen] = useState(true);
  const [descargandoPdf, setDescargandoPdf] = useState(false);

  /* --- observaciones de insumos --- */
  const [obs, setObs] = useState<Observacion[]>([]);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [cargandoObs, setCargandoObs] = useState(true);

  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const insumosActivos = useMemo(() => insumos.filter((i) => i.activo), [insumos]);
  const [nueva, setNueva] = useState<{ id_insumo: string; cant_observada: string; descripcion: string } | null>(null);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);


  const descargarPdfDiario = async () => {
    setDescargandoPdf(true);
    try {
      const { data } = await api.get('/reportes/ventas-diarias/pdf', {
        params: { fecha },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `reporte-ventas-${fecha}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setDescargandoPdf(false);
    }
  };
  /* -------------------- cargar resumen -------------------- */

  useEffect(() => {
    if (!esAdmin) return;
    setCargandoResumen(true);
    Promise.all([
      api.get<TopProducto[]>('/reportes/productos-mas-vendidos', { params: { limite: 10 } }),
      api.get<Critico[]>('/reportes/insumos-criticos'),
    ])
      .then(([t, c]) => {
        setTop(t.data);
        setCriticos(c.data);
      })
      .catch((e) => setError(mensajeError(e)))
      .finally(() => setCargandoResumen(false));
  }, [esAdmin]);

  useEffect(() => {
    if (!esAdmin) return;
    api.get<Diario>('/reportes/ventas-diarias', { params: { fecha } })
      .then((r) => setDiario(r.data))
      .catch((e) => setError(mensajeError(e)));
  }, [esAdmin, fecha]);

  useEffect(() => {
    if (!esAdmin || !desde || !hasta || desde > hasta) return;
    setCargandoRango(true);
    api.get<FilaRango[]>('/reportes/ventas-rango', { params: { desde, hasta } })
      .then((r) => setRango(r.data))
      .catch((e) => setError(mensajeError(e)))
      .finally(() => setCargandoRango(false));
  }, [esAdmin, desde, hasta]);

  /* -------------------- cargar observaciones -------------------- */

  const cargarObs = useCallback(() => {
    setCargandoObs(true);
    api
      .get<Observacion[]>('/reportes/insumos')
      .then((r) => setObs(r.data))
      .catch((e) => setError(mensajeError(e)))
      .finally(() => setCargandoObs(false));
  }, []);

  useEffect(() => { cargarObs(); }, [cargarObs]);

  useEffect(() => {
    api.get<Insumo[]>('/insumos').then((r) => setInsumos(r.data)).catch(() => {});
  }, []);

  /* -------------------- crear observación -------------------- */

  const abrirNueva = () => {
    setErrorForm('');
    setNueva({ id_insumo: String(insumosActivos[0]?.id_insumo ?? ''), cant_observada: '', descripcion: '' });
  };

  const guardarObservacion = async (e: FormEvent) => {
    e.preventDefault();
    if (!nueva || guardando) return;

    setGuardando(true);
    setErrorForm('');

    try {
      await api.post('/reportes/insumos', {
        id_insumo: Number(nueva.id_insumo),
        cant_observada: nueva.cant_observada === '' ? undefined : Number(nueva.cant_observada),
        descripcion: nueva.descripcion.trim() || undefined,
      });
      setNueva(null);
      setAviso('Observación registrada. El administrador podrá revisarla.');
      cargarObs();
    } catch (err) {
      setErrorForm(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (o: Observacion, estado: string) => {
    try {
      await api.patch(`/reportes/insumos/${o.id_reporte}/estado`, { estado });
      setObs((actual) => actual.map((x) => (x.id_reporte === o.id_reporte ? { ...x, estado } : x)));
    } catch (err) {
      setError(mensajeError(err));
    }
  };

  /* -------------------- datos derivados -------------------- */

  const maxRango = useMemo(
    () => Math.max(1, ...rango.map((r) => Number(r.total))),
    [rango],
  );
  const maxTop = useMemo(
    () => Math.max(1, ...top.map((t) => Number(t.unidades))),
    [top],
  );
  const totalRango = useMemo(
    () => rango.reduce((s, r) => s + Number(r.total), 0),
    [rango],
  );
  const pendientes = useMemo(
    () => obs.filter((o) => o.estado === 'PENDIENTE').length,
    [obs],
  );
  const obsFiltradas = useMemo(
    () => (filtroEstado ? obs.filter((o) => o.estado === filtroEstado) : obs),
    [obs, filtroEstado],
  );

  /* -------------------- render -------------------- */

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">REPORTES</span>
          <h2>{esAdmin ? 'Rendimiento de la cafetería' : 'Reporte de insumos'}</h2>
          <p>
            {esAdmin
              ? 'Ventas por día, productos más vendidos, inventario crítico y observaciones del equipo.'
              : 'Comunica faltantes o problemas de inventario al administrador.'}
          </p>
        </div>
        <button className="btn" onClick={abrirNueva} disabled={insumosActivos.length === 0}>+ Nueva observación</button>
      </div>

      {error && <div className="alerta">{error}<button className="alerta-cerrar" onClick={() => setError('')} aria-label="Cerrar">×</button></div>}
      {aviso && <div className="exito-banner"><span>✓</span><p>{aviso}</p><button onClick={() => setAviso('')} aria-label="Cerrar">×</button></div>}

      {esAdmin && (
        <>
          {/* ================= resumen del día ================= */}
          <section className="section-heading">
            <div>
              <span className="eyebrow">RESUMEN DEL DÍA</span>
              <h3>Ventas de la jornada</h3>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <input type="date" className="input-fecha" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              <button className="btn-sec" onClick={() => void descargarPdfDiario()} disabled={descargandoPdf || cargandoResumen}>
                {descargandoPdf ? 'Generando PDF…' : 'Descargar PDF del día'}
              </button>
            </div>
          </section>

          <div className="stats-grid">
            <div className="stat-card featured">
              <span>Total vendido</span>
              <strong>{bs(diario?.total_dia ?? 0)}</strong>
              <small>{diario?.cantidad_ventas ?? 0} {diario?.cantidad_ventas === 1 ? 'venta' : 'ventas'}</small>
            </div>
            <div className="stat-card">
              <span>En efectivo</span>
              <strong>{bs(diario?.efectivo ?? 0)}</strong>
              <div className="stat-icon">Bs</div>
            </div>
            <div className="stat-card">
              <span>Por QR</span>
              <strong>{bs(diario?.qr ?? 0)}</strong>
              <div className="stat-icon">QR</div>
            </div>
            <div className={`stat-card ${criticos.length ? 'warning' : ''}`}>
              <span>Insumos en alerta</span>
              <strong>{criticos.length}</strong>
              <small>{pendientes} observaciones pendientes</small>
            </div>
          </div>

          {/* ================= rango y top ================= */}
          <div className="reportes-grid">
            <section className="panel">
              <div className="panel-head">
                <div><span className="eyebrow">EVOLUCIÓN</span><h3>Ventas por rango</h3></div>
                <div className="rango-fechas">
                  <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
                  <span>→</span>
                  <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
                </div>
              </div>

              {cargandoRango ? (
                <Cargando />
              ) : rango.length === 0 ? (
                <p className="sub" style={{ margin: 0 }}>No hay ventas completadas en ese rango.</p>
              ) : (
                <>
                  <div className="mini-chart">
                    {rango.map((r) => (
                      <div className="mini-bar-col" key={r.fecha} title={`${fechaLarga(r.fecha)} · ${bs(r.total)}`}>
                        <div className="mini-bar" style={{ height: `${Math.max(6, (Number(r.total) / maxRango) * 100)}%` }} />
                        <span>{fechaCorta(r.fecha)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="rango-resumen">
                    <div><span>Total del periodo</span><strong>{bs(totalRango)}</strong></div>
                    <div><span>Días con ventas</span><strong>{rango.length}</strong></div>
                    <div><span>Promedio diario</span><strong>{bs(totalRango / rango.length)}</strong></div>
                  </div>
                </>
              )}
            </section>

            <section className="panel">
              <div className="panel-head">
                <div><span className="eyebrow">FAVORITOS</span><h3>Más vendidos</h3></div>
              </div>

              {cargandoResumen ? (
                <Cargando />
              ) : top.length === 0 ? (
                <p className="sub" style={{ margin: 0 }}>Aún no hay ventas registradas.</p>
              ) : (
                <div className="top-list">
                  {top.map((t, i) => (
                    <div className="top-row" key={t.id_producto}>
                      <span className="top-rank">{i + 1}</span>
                      <div className="top-info">
                        <div><strong>{t.nom_producto}</strong><span>{t.unidades} u. · {bs(t.ingresos)}</span></div>
                        <div className="top-track"><div style={{ width: `${(Number(t.unidades) / maxTop) * 100}%` }} /></div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* ================= insumos críticos ================= */}
          <section className="panel" style={{ marginTop: 16 }}>
            <div className="panel-head">
              <div><span className="eyebrow">INVENTARIO</span><h3>Insumos críticos</h3></div>
              <span className="chip chip-admin">{criticos.length} en alerta</span>
            </div>
            {cargandoResumen ? (
              <Cargando />
            ) : criticos.length === 0 ? (
              <div className="empty-state">✨ Todo el inventario está sobre el mínimo.</div>
            ) : (
              <div className="inventory-list">
                {criticos.map((c) => (
                  <div className="inventory-row" key={c.id_insumo}>
                    <div className="inventory-icon">{c.situacion === 'AGOTADO' ? '!' : '~'}</div>
                    <div><strong>{c.nom_insumo}</strong><span>{c.stock_actual} {c.unidad_medida} · mínimo {c.stock_minimo}</span></div>
                    <span className={`chip ${c.situacion === 'AGOTADO' ? 'chip-rojo' : 'chip-naranja'}`}>
                      {c.situacion === 'AGOTADO' ? 'Agotado' : 'Por agotarse'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* ================= observaciones ================= */}
      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-head">
          <div>
            <span className="eyebrow">OBSERVACIONES DE INSUMOS</span>
            <h3>{esAdmin ? 'Reportes del equipo' : 'Mis reportes'}</h3>
          </div>
          <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="">Todos los estados</option>
            {ESTADOS.map((e) => <option key={e} value={e}>{etiquetaEstado[e]}</option>)}
          </select>
        </div>

        {cargandoObs ? (
          <Cargando />
        ) : obsFiltradas.length === 0 ? (
          <p className="sub" style={{ margin: 0 }}>No hay observaciones registradas.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Cantidad</th>
                <th>Observación</th>
                {esAdmin && <th>Reportó</th>}
                <th>Fecha</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {obsFiltradas.map((o) => (
                <tr key={o.id_reporte}>
                  <td><strong>{o.insumo?.nom_insumo ?? '—'}</strong></td>
                  <td>{o.cant_observada != null ? `${o.cant_observada} ${o.insumo?.unidad_medida ?? ''}` : '—'}</td>
                  <td className="suave">{o.descripcion || '—'}</td>
                  {esAdmin && <td className="suave">{o.usuario ? `${o.usuario.nombre} ${o.usuario.apellido}` : '—'}</td>}
                  <td className="suave">{fechaHora(o.fec_reporte)}</td>
                  <td>
                    {esAdmin ? (
                      <select
                        className={`estado-select ${o.estado.toLowerCase()}`}
                        value={o.estado}
                        onChange={(e) => cambiarEstado(o, e.target.value)}
                      >
                        {ESTADOS.map((e) => <option key={e} value={e}>{etiquetaEstado[e]}</option>)}
                      </select>
                    ) : (
                      <span className={`chip ${claseEstado[o.estado] ?? 'chip-admin'}`}>{etiquetaEstado[o.estado] ?? o.estado}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* ================= modal nueva observación ================= */}
      {nueva && (
        <Modal titulo="Nueva observación de insumo" onCerrar={() => setNueva(null)}>
          <form onSubmit={guardarObservacion} className="form">
            <p className="sub" style={{ marginTop: 0 }}>
              Avisa al administrador si falta un insumo, la cantidad no coincide o hay un problema de calidad.
            </p>

            <label>Insumo</label>
            <select
              value={nueva.id_insumo}
              onChange={(e) => setNueva({ ...nueva, id_insumo: e.target.value })}
              required
            >
              {insumosActivos.map((i) => (
                <option key={i.id_insumo} value={i.id_insumo}>
                  {i.nom_insumo} ({i.unidad_medida})
                </option>
              ))}
            </select>

            <label>Cantidad observada (opcional)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={nueva.cant_observada}
              onChange={(e) => setNueva({ ...nueva, cant_observada: e.target.value })}
              placeholder="Ej. 2.5"
            />

            <label>Observación</label>
            <textarea
              rows={3}
              maxLength={300}
              value={nueva.descripcion}
              onChange={(e) => setNueva({ ...nueva, descripcion: e.target.value })}
              placeholder="Describe el faltante o problema…"
              required
            />

            {errorForm && <div className="alerta">{errorForm}</div>}

            <div className="form-pie">
              <button type="button" className="btn-sec" onClick={() => setNueva(null)}>Cancelar</button>
              <button className="btn" disabled={guardando || !nueva.descripcion.trim()}>
                {guardando ? 'Enviando…' : 'Registrar observación'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

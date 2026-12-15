import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { api, mensajeError, urlArchivo } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import Modal from '../components/Modal';
import Cargando from '../components/Cargando';
import { bs, fechaLarga, hoyISO, imagenFallback } from '../utils/formato';
import ImagenProducto from '../components/ImagenProducto';

interface Categoria {
  id_categoria: number;
  nom_categoria: string;
}

interface Producto {
  id_producto: number;
  nom_producto: string;
  precio_producto: number;
  imagen: string | null;
  disponible: boolean;
  id_categoria: number;
  puedePedido?: boolean;
}

interface DetalleOrden {
  id_detalle_orden: number;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  producto?: Producto | null;
}

interface Orden {
  id_orden: number;
  cliente: string | null;
  nota: string | null;
  estado: 'PENDIENTE' | 'POR_COBRAR' | 'COBRADA' | 'ANULADA' | string;
  total: number;
  id_venta: number | null;
  metodo_pago?: string | null;
  id_usuario: number;
  fec_creacion: string;
  usuario?: { nombre: string; apellido: string } | null;
  detalles: DetalleOrden[];
}

interface ItemCarrito {
  producto: Producto;
  cantidad: number;
}

type MetodoPago = 'EFECTIVO' | 'QR';
type FiltroMetodo = 'TODAS' | 'EFECTIVO' | 'QR';

const COLUMNAS = [
  { estado: 'PENDIENTE', titulo: 'Pendientes' },
  { estado: 'POR_COBRAR', titulo: 'Por cobrar' },
  { estado: 'COBRADA', titulo: 'Cobradas hoy' },
];

const esDeHoy = (valor: string) => new Date(valor).toLocaleDateString('en-CA') === hoyISO();

const horaOrden = (valor: string) =>
  new Date(valor).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });

export default function Ordenes() {
  const { usuario } = useAuth();
  const esAdmin = usuario?.rol === 'ADMIN';

  const [ordenes, setOrdenes] = useState<Orden[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  const [productos, setProductos] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(true);

  // Nueva orden
  const [nueva, setNueva] = useState(false);
  const [cliente, setCliente] = useState('');
  const [nota, setNota] = useState('');
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [q, setQ] = useState('');
  const [catSel, setCatSel] = useState('');
  const [errorForm, setErrorForm] = useState('');
  const [creando, setCreando] = useState(false);

  // Cobro
  const [cobrando, setCobrando] = useState<Orden | null>(null);
  const [metodo, setMetodo] = useState<MetodoPago>('EFECTIVO');
  const [montoRecibido, setMontoRecibido] = useState('');
  const [errorCobro, setErrorCobro] = useState('');
  const [cobrandoEnvio, setCobrandoEnvio] = useState(false);

  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true);
    try {
      const { data } = await api.get<Orden[]>('/ordenes');
      setOrdenes(data);
      setError('');
    } catch (e) {
      if (!silencioso) setError(mensajeError(e));
    } finally {
      if (!silencioso) setCargando(false);
    }
  }, []);

  const cargarCatalogo = useCallback(() => {
    setCargandoProductos(true);
    Promise.all([
      api.get<Producto[]>('/productos', { params: { disponible: 'true' } }),
      api.get<Categoria[]>('/categorias'),
    ])
      .then(([p, c]) => {
        setProductos(p.data);
        setCategorias(c.data);
      })
      .catch((e) => setError(mensajeError(e)))
      .finally(() => setCargandoProductos(false));
  }, []);

  useEffect(() => {
    cargar();
    cargarCatalogo();
  }, [cargar, cargarCatalogo]);

  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') cargar(true);
    }, 5000);
    return () => clearInterval(t);
  }, [cargar]);

  // Derivados
  const cobradasHoy = useMemo(
    () => ordenes.filter((o) => o.estado === 'COBRADA' && esDeHoy(o.fec_creacion)),
    [ordenes],
  );
  const canceladasHoy = useMemo(
    () => ordenes.filter((o) => o.estado === 'ANULADA' && esDeHoy(o.fec_creacion)),
    [ordenes],
  );
  const totalCobradoHoy = cobradasHoy.reduce((t, o) => t + Number(o.total), 0);

  const productosFiltrados = useMemo(() => {
    const texto = q.trim().toLowerCase();
    return productos.filter((p) => {
      const coincideTexto = !texto || p.nom_producto.toLowerCase().includes(texto);
      const coincideCat = !catSel || String(p.id_categoria) === catSel;
      return coincideTexto && coincideCat;
    });
  }, [productos, q, catSel]);

  const totalNueva = useMemo(
    () => carrito.reduce((t, i) => t + Number(i.producto.precio_producto) * i.cantidad, 0),
    [carrito],
  );

  const puedeCancelar = (o: Orden) =>
    esAdmin || (o.id_usuario === usuario?.id_usuario && o.estado !== 'COBRADA' && o.estado !== 'ANULADA');

  // Acciones del carrito
  const agregar = (p: Producto) => {
    setCarrito((actual) => {
      const existe = actual.find((i) => i.producto.id_producto === p.id_producto);
      if (existe) {
        return actual.map((i) =>
          i.producto.id_producto === p.id_producto ? { ...i, cantidad: i.cantidad + 1 } : i,
        );
      }
      return [...actual, { producto: p, cantidad: 1 }];
    });
  };

  const cambiarCantidad = (id: number, delta: number) => {
    setCarrito((actual) =>
      actual
        .map((i) => (i.producto.id_producto === id ? { ...i, cantidad: i.cantidad + delta } : i))
        .filter((i) => i.cantidad > 0),
    );
  };

  const quitar = (id: number) => setCarrito((actual) => actual.filter((i) => i.producto.id_producto !== id));

  const abrirNueva = () => {
    setCliente('');
    setNota('');
    setCarrito([]);
    setQ('');
    setCatSel('');
    setErrorForm('');
    setNueva(true);
  };

  // Acciones de órdenes
  const reemplazar = (o: Orden) =>
    setOrdenes((actual) => actual.map((x) => (x.id_orden === o.id_orden ? o : x)));

  const crearOrden = async (e: FormEvent) => {
    e.preventDefault();
    if (!carrito.length || creando) return;

    setCreando(true);
    setErrorForm('');
    try {
      const { data } = await api.post<Orden>('/ordenes', {
        cliente: cliente.trim() || undefined,
        nota: nota.trim() || undefined,
        items: carrito.map((i) => ({ id_producto: i.producto.id_producto, cantidad: i.cantidad })),
      });
      setOrdenes((actual) => [data, ...actual]);
      setNueva(false);
      setExito(`Orden #${data.id_orden} creada por ${bs(data.total)}.`);
    } catch (err) {
      setErrorForm(mensajeError(err));
    } finally {
      setCreando(false);
    }
  };

  const marcarPorCobrar = async (o: Orden) => {
    try {
      const { data } = await api.patch<Orden>(`/ordenes/${o.id_orden}/estado`, { estado: 'POR_COBRAR' });
      reemplazar(data);
      setExito(`Orden #${o.id_orden} pasa a por cobrar.`);
    } catch (err) {
      setError(mensajeError(err));
    }
  };

  const cancelar = async (o: Orden) => {
    if (!confirm(`¿Anular la orden #${o.id_orden}?`)) return;
    try {
      const { data } = await api.patch<Orden>(`/ordenes/${o.id_orden}/estado`, { estado: 'ANULADA' });
      reemplazar(data);
      setExito(`Orden #${o.id_orden} anulada.`);
    } catch (err) {
      setError(mensajeError(err));
    }
  };

  const abrirCobro = (o: Orden) => {
    setMetodo('EFECTIVO');
    setMontoRecibido('');
    setErrorCobro('');
    setCobrando(o);
  };

  const confirmarCobro = async () => {
    if (!cobrando || cobrandoEnvio) return;
    setCobrandoEnvio(true);
    setErrorCobro('');
    try {
      const payload: Record<string, unknown> = { metodo_pago: metodo };
      if (metodo === 'EFECTIVO' && montoRecibido !== '') payload.monto_recibido = Number(montoRecibido);
      const { data } = await api.post<Orden>(`/ordenes/${cobrando.id_orden}/cobrar`, payload);
      reemplazar(data);
      setCobrando(null);
      setExito(
        `Orden #${data.id_orden} cobrada por ${bs(data.total)}${data.id_venta ? ` · venta #${data.id_venta}` : ''}.`,
      );
    } catch (err) {
      setErrorCobro(mensajeError(err));
    } finally {
      setCobrandoEnvio(false);
    }
  };

  // Tarjeta de orden
  const tarjeta = (o: Orden) => (
    <article className="orden-card" key={o.id_orden}>
      <div className="orden-card-top">
        <strong>#{o.id_orden}</strong>
        <span className="orden-hora">{horaOrden(o.fec_creacion)}</span>
      </div>
      {o.cliente && <div className="orden-cliente">{o.cliente}</div>}
      <ul className="orden-items">
        {o.detalles.slice(0, 5).map((d) => (
          <li key={d.id_detalle_orden}>
            <span>{d.cantidad}×</span>
            {d.producto?.nom_producto ?? 'Producto'}
          </li>
        ))}
        {o.detalles.length > 5 && <li className="orden-mas">+{o.detalles.length - 5} más</li>}
      </ul>
      {o.nota && <p className="orden-nota">“{o.nota}”</p>}
      <div className="orden-card-pie">
        <strong>{bs(o.total)}</strong>
        <div className="orden-acciones">
          {o.estado === 'PENDIENTE' && (
            <button className="orden-accion" onClick={() => marcarPorCobrar(o)}>
              Marcar por cobrar
            </button>
          )}
          {o.estado === 'POR_COBRAR' && (
            <button className="orden-accion cobrar" onClick={() => abrirCobro(o)}>
              Cobrar
            </button>
          )}
          {o.estado === 'COBRADA' && (
            <span className="chip chip-admin">
              {o.metodo_pago === 'EFECTIVO' ? 'Efectivo' : o.metodo_pago === 'QR' ? 'QR' : '—'}
            </span>
          )}
          {puedeCancelar(o) && (
            <button className="orden-accion cancelar" onClick={() => cancelar(o)} aria-label="Anular orden">
              ×
            </button>
          )}
        </div>
      </div>
    </article>
  );

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">SERVICIO</span>
          <h2>Órdenes</h2>
          <p>Órdenes pendientes, por cobrar y cobradas. Las ventas se crean al cobrar.</p>
        </div>
        <div className="heading-acciones">
          <button className="btn-sec" onClick={() => cargar()} disabled={cargando}>
            Actualizar
          </button>
          <button className="btn" onClick={abrirNueva}>
            ＋ Nueva orden
          </button>
        </div>
      </div>

      {error && (
        <div className="alerta">
          {error}
          <button className="alerta-cerrar" onClick={() => setError('')} aria-label="Cerrar">×</button>
        </div>
      )}
      {exito && (
        <div className="exito-banner">
          <span>✓</span>
          <p>{exito}</p>
          <button onClick={() => setExito('')} aria-label="Cerrar">×</button>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card featured">
          <span>Total cobrado del día</span>
          <strong>{bs(totalCobradoHoy)}</strong>
          <small>{cobradasHoy.length} ventas</small>
          <div className="stat-icon">Bs</div>
        </div>
      </div>

      <section className="section-heading">
        <div>
          <span className="eyebrow">SALÓN</span>
          <h3>Cola de órdenes</h3>
        </div>
        <span className="date-pill">{fechaLarga(hoyISO())}</span>
      </section>

      {cargando ? (
        <Cargando />
      ) : (
        <div className="ordenes-board">
          {COLUMNAS.map((col) => {
            const ordenesCol =
              col.estado === 'COBRADA'
                ? cobradasHoy
                : ordenes.filter((o) => o.estado === col.estado);
            return (
              <section className={`orden-col ${col.estado.toLowerCase()}`} key={col.estado}>
                <div className="orden-col-head">
                  <div>
                    <span className={`orden-punto ${col.estado.toLowerCase()}`} />
                    <h4>{col.titulo}</h4>
                  </div>
                  <span className="orden-count">{ordenesCol.length}</span>
                </div>
                <div className="orden-col-body">
                  {ordenesCol.length === 0 ? (
                    <p className="orden-vacio">Sin órdenes</p>
                  ) : (
                    ordenesCol.map(tarjeta)
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {canceladasHoy.length > 0 && (
        <section className="panel" style={{ marginTop: 16 }}>
          <div className="panel-head">
            <div>
              <span className="eyebrow">ANULADAS HOY</span>
              <h3>Órdenes anuladas</h3>
            </div>
            <span className="chip chip-rojo">{canceladasHoy.length}</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Cliente</th>
                <th>Hora</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {canceladasHoy.map((o) => (
                <tr key={o.id_orden} className="inactivo">
                  <td><strong>#{o.id_orden}</strong></td>
                  <td>{o.cliente || '—'}</td>
                  <td>{horaOrden(o.fec_creacion)}</td>
                  <td><strong>{bs(o.total)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Modal nueva orden */}
      {nueva && (
        <Modal titulo="Nueva orden" onCerrar={() => !creando && setNueva(false)} ancho={860}>
          <form onSubmit={crearOrden} className="form">
            <div className="orden-form-toolbar">
              <div className="search-box">
                <span>⌕</span>
                <input placeholder="Buscar producto" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <div className="orden-cats">
                <button type="button" className={!catSel ? 'activo' : ''} onClick={() => setCatSel('')}>
                  Todas
                </button>
                {categorias.map((c) => (
                  <button
                    type="button"
                    key={c.id_categoria}
                    className={catSel === String(c.id_categoria) ? 'activo' : ''}
                    onClick={() => setCatSel(String(c.id_categoria))}
                  >
                    {c.nom_categoria}
                  </button>
                ))}
              </div>
            </div>

            <div className="orden-catalogo">
              {cargandoProductos ? (
                <Cargando />
              ) : productosFiltrados.length === 0 ? (
                <p className="sub" style={{ margin: 0 }}>
                  No hay productos para la selección actual.
                </p>
              ) : (
                productosFiltrados.map((p, idx) => {
                  const bloqueado = p.puedePedido === false || Number(p.precio_producto) <= 0;
                  return (
                    <button
                      type="button"
                      key={p.id_producto}
                      className={`orden-producto ${bloqueado ? 'bloqueado' : ''}`}
                      onClick={() => !bloqueado && agregar(p)}
                      disabled={bloqueado}
                    >
                      <div className="orden-producto-img">
                        <ImagenProducto
                          src={p.imagen}
                          alt={p.nom_producto}
                          fallback={imagenFallback(idx)}
                        />
                      </div>
                      <div className="orden-producto-info">
                        <strong>{p.nom_producto}</strong>
                        <span>{bs(p.precio_producto)}</span>
                      </div>
                      {!bloqueado && <span className="orden-producto-add">+</span>}
                      {bloqueado && <span className="orden-producto-bloqueo">Bloqueado</span>}
                    </button>
                  );
                })
              )}
            </div>

            <div className="orden-form-grid">
              <div className="orden-ticket">
                <h4>Detalle de la orden</h4>
                <label>Cliente o mesa</label>
                <input value={cliente} onChange={(e) => setCliente(e.target.value)} maxLength={80} />
                <label>Nota para cocina</label>
                <textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} />
                <div className="orden-ticket-lista">
                  {carrito.length === 0 ? (
                    <p className="sub" style={{ margin: 0 }}>
                      Agrega productos desde el catálogo.
                    </p>
                  ) : (
                    carrito.map((i) => (
                      <div className="ticket-row" key={i.producto.id_producto}>
                        <div className="ticket-info">
                          <strong>{i.producto.nom_producto}</strong>
                          <span>{bs(i.producto.precio_producto)} c/u</span>
                        </div>
                        <div className="qty-controls">
                          <button type="button" onClick={() => cambiarCantidad(i.producto.id_producto, -1)}>−</button>
                          <span>{i.cantidad}</span>
                          <button type="button" onClick={() => cambiarCantidad(i.producto.id_producto, 1)}>+</button>
                        </div>
                        <div className="ticket-sub">
                          <strong>{bs(Number(i.producto.precio_producto) * i.cantidad)}</strong>
                          <button type="button" onClick={() => quitar(i.producto.id_producto)}>×</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="ticket-total">
                  <span>Total</span>
                  <strong>{bs(totalNueva)}</strong>
                </div>
              </div>
            </div>

            {errorForm && <div className="alerta">{errorForm}</div>}
            <div className="form-pie">
              <button type="button" className="btn-sec" onClick={() => setNueva(false)} disabled={creando}>
                Cancelar
              </button>
              <button className="btn" disabled={!carrito.length || creando}>
                {creando ? 'Creando…' : 'Crear orden'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal cobro */}
      {cobrando && (
        <Modal titulo={`Cobrar orden #${cobrando.id_orden}`} onCerrar={() => !cobrandoEnvio && setCobrando(null)} ancho={460}>
          <p className="sub" style={{ marginTop: 0 }}>
            {cobrando.cliente ? `${cobrando.cliente} · ` : ''}
            {cobrando.detalles.length} {cobrando.detalles.length === 1 ? 'producto' : 'productos'}
          </p>
          <ul className="orden-resumen">
            {cobrando.detalles.map((d) => (
              <li key={d.id_detalle_orden}>
                <span>{d.cantidad}× {d.producto?.nom_producto ?? 'Producto'}</span>
                <strong>{bs(d.subtotal)}</strong>
              </li>
            ))}
          </ul>
          <div className="ticket-total">
            <span>Total a cobrar</span>
            <strong>{bs(cobrando.total)}</strong>
          </div>
          <label>Método de pago</label>
          <div className="metodo-pago">
            <button type="button" className={metodo === 'EFECTIVO' ? 'activo' : ''} onClick={() => setMetodo('EFECTIVO')}>
              💵 Efectivo
            </button>
            <button type="button" className={metodo === 'QR' ? 'activo' : ''} onClick={() => setMetodo('QR')}>
              📱 QR
            </button>
          </div>
          {metodo === 'EFECTIVO' && (
            <div style={{ marginTop: 10 }}>
              <label>Monto recibido</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={montoRecibido}
                onChange={(e) => setMontoRecibido(e.target.value)}
              />
              {montoRecibido !== '' && (
                Number(montoRecibido) >= Number(cobrando.total) ? (
                  <p className="sub">
                    Cambio: {bs(Number(montoRecibido) - Number(cobrando.total))}
                  </p>
                ) : (
                  <p className="sub">
                    Monto insuficiente: falta {bs(Number(cobrando.total) - Number(montoRecibido))}
                  </p>
                )
              )}
            </div>
          )}
          {errorCobro && <div className="alerta">{errorCobro}</div>}
          <div className="form-pie">
            <button className="btn-sec" onClick={() => setCobrando(null)} disabled={cobrandoEnvio}>
              Cancelar
            </button>
            <button className="btn" onClick={confirmarCobro} disabled={cobrandoEnvio}>
              {cobrandoEnvio ? 'Cobrando…' : 'Cobrar y cerrar'}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

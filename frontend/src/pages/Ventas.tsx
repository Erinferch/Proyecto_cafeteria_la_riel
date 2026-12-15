import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, mensajeError } from '../api/client';
import Modal from '../components/Modal';
import Cargando from '../components/Cargando';
import { bs, fechaLarga, horaCorta, hoyISO } from '../utils/formato';
import ImagenProducto from '../components/ImagenProducto';

interface Producto {
  id_producto: number;
  nom_producto: string;
  imagen?: string | null;
}

interface UsuarioVenta {
  nombre: string;
  apellido: string;
}

interface DetalleVenta {
  id_detalle: number;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  producto?: Producto | null;
}

interface Venta {
  id_venta: number;
  fecha: string;
  hora: string;
  total: number;
  metodo_pago: string;
  estado: string;
  id_usuario: number;
  id_orden?: number | null;
  cliente?: string | null;
  usuario?: UsuarioVenta;
  detalles?: DetalleVenta[];
}

interface VentaDetalle extends Venta {
  detalles: DetalleVenta[];
}

type FiltroMetodo = 'TODAS' | 'EFECTIVO' | 'QR';

export default function Ventas() {
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [fecha, setFecha] = useState(hoyISO());
  const [verTodas, setVerTodas] = useState(false);
  const [filtroMetodo, setFiltroMetodo] = useState<FiltroMetodo>('TODAS');
  const [cargandoVentas, setCargandoVentas] = useState(true);
  const [error, setError] = useState('');

  const [detalle, setDetalle] = useState<VentaDetalle | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  const cargarVentas = useCallback(async () => {
    setCargandoVentas(true);
    try {
      const params: Record<string, string> = verTodas ? {} : { fecha };
      if (filtroMetodo !== 'TODAS') params.metodo_pago = filtroMetodo;
      const { data } = await api.get<Venta[]>('/ventas', { params });
      setVentas(data);
      setError('');
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargandoVentas(false);
    }
  }, [fecha, verTodas, filtroMetodo]);

  useEffect(() => {
    cargarVentas();
  }, [cargarVentas]);

  const ventasFiltradas = useMemo(() => {
    let lista = verTodas ? [...ventas] : ventas.filter((v) => v.fecha === fecha);
    if (filtroMetodo !== 'TODAS') lista = lista.filter((v) => v.metodo_pago === filtroMetodo);
    return lista.sort((a, b) => String(b.hora ?? '').localeCompare(String(a.hora ?? '')) || b.id_venta - a.id_venta);
  }, [ventas, fecha, verTodas, filtroMetodo]);

  const resumen = useMemo(() => {
    const efectivo = ventasFiltradas.filter((v) => v.metodo_pago === 'EFECTIVO');
    const qr = ventasFiltradas.filter((v) => v.metodo_pago === 'QR');
    return {
      totalEfectivo: efectivo.reduce((t, v) => t + Number(v.total), 0),
      totalQr: qr.reduce((t, v) => t + Number(v.total), 0),
      totalGeneral: ventasFiltradas.reduce((t, v) => t + Number(v.total), 0),
      cantidadEfectivo: efectivo.length,
      cantidadQr: qr.length,
      cantidadTotal: ventasFiltradas.length,
    };
  }, [ventasFiltradas]);

  const detallePedido = (v: Venta) =>
    (v.detalles ?? [])
      .map((d) => `${d.cantidad}x ${d.producto?.nom_producto ?? 'Producto'}`)
      .join(', ');

  const verDetalle = async (v: Venta) => {
    setCargandoDetalle(true);
    setDetalle(null);
    try {
      const { data } = await api.get<VentaDetalle>(`/ventas/${v.id_venta}`);
      setDetalle(data);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargandoDetalle(false);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PUNTO DE VENTA</span>
          <h2>Órdenes y ventas</h2>
          <p>Las ventas se generan automáticamente al cobrar una orden.</p>
        </div>
        <span className="date-pill">{fechaLarga(fecha)}</span>
      </div>

      {error && (
        <div className="alerta">
          {error}
          <button className="alerta-cerrar" onClick={() => setError('')} aria-label="Cerrar">×</button>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <span>Total en Efectivo</span>
          <strong>{bs(resumen.totalEfectivo)}</strong>
          <small>{resumen.cantidadEfectivo} ventas</small>
        </div>
        <div className="stat-card">
          <span>Total en QR</span>
          <strong>{bs(resumen.totalQr)}</strong>
          <small>{resumen.cantidadQr} ventas</small>
        </div>
        <div className="stat-card featured">
          <span>Total general del día</span>
          <strong>{bs(resumen.totalGeneral)}</strong>
          <small>{resumen.cantidadTotal} ventas</small>
        </div>
      </div>

      <section className="panel historial" style={{ marginTop: 18 }}>
        <div className="panel-head">
          <div>
            <span className="eyebrow">HISTORIAL</span>
            <h3>{verTodas ? 'Todas las ventas' : `Ventas del ${fechaLarga(fecha)}`}</h3>
          </div>
          <div className="historial-filtros">
            <label className="check-inline">
              <input type="checkbox" checked={verTodas} onChange={(e) => setVerTodas(e.target.checked)} />
              Ver todas
            </label>
            <select
              value={filtroMetodo}
              onChange={(e) => setFiltroMetodo(e.target.value as FiltroMetodo)}
              aria-label="Filtrar por método de pago"
            >
              <option value="TODAS">Todos los métodos</option>
              <option value="EFECTIVO">Efectivo</option>
              <option value="QR">QR</option>
            </select>
            {!verTodas && (
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            )}
          </div>
        </div>

        {cargandoVentas ? (
          <Cargando />
        ) : ventasFiltradas.length === 0 ? (
          <p className="sub" style={{ margin: 0 }}>
            {verTodas ? 'Aún no hay ventas' : 'Aún no hay ventas en esta fecha'}
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Hora</th>
                <th>Orden</th>
                <th>Cliente o mesa</th>
                <th>Detalle del pedido</th>
                <th>Método</th>
                <th>Total</th>
                <th>Quién cobró</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {ventasFiltradas.map((v) => (
                <tr key={v.id_venta}>
                  <td><strong>#{v.id_venta}</strong></td>
                  <td>{horaCorta(v.hora)}</td>
                  <td>{v.id_orden ? `#${v.id_orden}` : `#${v.id_venta}`}</td>
                  <td>{v.cliente || '—'}</td>
                  <td>{detallePedido(v) || '—'}</td>
                  <td>
                    <span className="chip chip-admin">
                      {v.metodo_pago === 'EFECTIVO' ? 'Efectivo' : 'QR'}
                    </span>
                  </td>
                  <td><strong>{bs(v.total)}</strong></td>
                  <td>{v.usuario ? `${v.usuario.nombre} ${v.usuario.apellido}` : '—'}</td>
                  <td className="fila-acciones">
                    <button className="btn-sec" onClick={() => verDetalle(v)}>Ver</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {detalle && (
        <Modal titulo={`Venta #${detalle.id_venta}`} onCerrar={() => setDetalle(null)} ancho={620}>
          <div className="detalle-meta">
            <div>
              <span>Fecha y hora</span>
              <strong>
                {fechaLarga(detalle.fecha)} · {horaCorta(detalle.hora)}
              </strong>
            </div>
            <div>
              <span>Método</span>
              <strong>{detalle.metodo_pago === 'EFECTIVO' ? 'Efectivo' : 'QR'}</strong>
            </div>
            <div>
              <span>Cliente o mesa</span>
              <strong>{detalle.cliente || '—'}</strong>
            </div>
            <div>
              <span>Quién cobró</span>
              <strong>
                {detalle.usuario ? `${detalle.usuario.nombre} ${detalle.usuario.apellido}` : '—'}
              </strong>
            </div>
          </div>

          <table className="tabla-detalle">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cant.</th>
                <th>P. unitario</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {detalle.detalles.map((d) => (
                <tr key={d.id_detalle}>
                  <td>
                    <div className="venta-producto">
                      <ImagenProducto
                        src={d.producto?.imagen}
                        alt={d.producto?.nom_producto ?? 'Producto'}
                      />
                      <span>{d.producto?.nom_producto ?? 'Producto'}</span>
                    </div>
                  </td>
                  <td>{d.cantidad}</td>
                  <td>{bs(d.precio_unitario)}</td>
                  <td><strong>{bs(d.subtotal)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="detalle-total">
            <span>Total</span>
            <strong>{bs(detalle.total)}</strong>
          </div>

          <div className="form-pie">
            <button className="btn-sec" onClick={() => setDetalle(null)}>Cerrar</button>
          </div>
        </Modal>
      )}
    </>
  );
}

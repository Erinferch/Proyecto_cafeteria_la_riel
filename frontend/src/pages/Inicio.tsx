import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, mensajeError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import Cargando from '../components/Cargando';

interface Diario { fecha: string; total_dia: number; efectivo: number; qr: number; cantidad_ventas: number }
interface Critico { id_insumo: number; nom_insumo: string; unidad_medida: string; stock_actual: number; stock_minimo: number; situacion: 'AGOTADO' | 'POR_AGOTARSE' }
const bs = (n: number) => `Bs ${Number(n).toFixed(2)}`;
const photos = [
  '/brand/packaging-scene-warm.webp',
  '/brand/affogato.webp',
  '/brand/identity-collage-color.webp'
];

export default function Inicio() {
  const { usuario } = useAuth(); const esAdmin = usuario?.rol === 'ADMIN';
  const [diario, setDiario] = useState<Diario | null>(null); const [criticos, setCriticos] = useState<Critico[]>([]); const [error, setError] = useState('');
  useEffect(() => { if (!esAdmin) return; Promise.all([api.get<Diario>('/reportes/ventas-diarias'), api.get<Critico[]>('/reportes/insumos-criticos')]).then(([d,c])=>{setDiario(d.data);setCriticos(c.data)}).catch(e=>setError(mensajeError(e))); }, [esAdmin]);
  const hora = new Date().getHours(); const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  return <div className="dashboard">
    <section className="hero-dashboard"><div className="hero-copy"><span className="eyebrow">EL CAFÉ DE LA RIEL</span><h2>{saludo}, {usuario?.nombre} <span></span></h2><p>Todo lo que necesitas para que tu cafetería funcione con ritmo, sabor y orden.</p><div className="hero-actions"><Link to="/productos" className="hero-btn">Ver productos →</Link><Link to="/ventas" className="hero-btn ghost">Ver ventas</Link><Link to="/ordenes" className="hero-btn ghost">Órdenes</Link></div></div><div className="hero-photo"><img src={photos[0]} alt="Café servido en una mesa" /><div className="photo-badge"><strong>Buen café.</strong><span>Buenos momentos.</span></div></div></section>
    <section className="brand-story"><div className="brand-story-copy"><span className="eyebrow">NUESTRA IDENTIDAD</span><h3>Un café con sabor propio.</h3><p>El color, la tipografía y el empaque de El Café de la Riel ahora también viven en este panel: el mismo caramelo, el mismo azul profundo y el mismo aroma en cada pantalla.</p></div><img src="/brand/identity-collage-color.webp" alt="Collage de identidad visual del Café de la Riel" /></section>
    {error && <div className="alerta">{error}</div>}
    {esAdmin && !diario && !error && <Cargando />}
    {esAdmin && diario && <>
      <div className="section-heading"><div><span className="eyebrow">RESUMEN DE HOY</span><h3>Tu cafetería en números</h3></div><span className="date-pill">{new Date().toLocaleDateString('es-BO',{day:'2-digit',month:'long'})}</span></div>
      <div className="stats-grid"><div className="stat-card featured"><span>Ventas de hoy</span><strong>{bs(diario.total_dia)}</strong><small>{diario.cantidad_ventas} {diario.cantidad_ventas === 1 ? 'venta' : 'ventas'}</small></div><div className="stat-card"><span>En efectivo</span><strong>{bs(diario.efectivo)}</strong><div className="stat-icon">Bs</div></div><div className="stat-card"><span>Por QR</span><strong>{bs(diario.qr)}</strong><div className="stat-icon">QR</div></div><div className="stat-card warning"><span>Insumos en alerta</span><strong>{criticos.length}</strong><small>Revisa tu inventario</small></div></div>
      <section className="content-grid"><div className="panel modern-panel"><div className="panel-head"><div><span className="eyebrow">INVENTARIO</span><h3>Insumos por agotarse</h3></div><Link to="/insumos">Ver inventario →</Link></div>{criticos.length===0?<div className="empty-state">✨ Todo está en orden. No hay insumos bajo el mínimo.</div>:<div className="inventory-list">{criticos.map(c=><div className="inventory-row" key={c.id_insumo}><div className="inventory-icon">{c.situacion==='AGOTADO'?'!':'~'}</div><div><strong>{c.nom_insumo}</strong><span>{c.stock_actual} {c.unidad_medida} · mínimo {c.stock_minimo}</span></div><span className={`chip ${c.situacion==='AGOTADO'?'chip-rojo':'chip-naranja'}`}>{c.situacion==='AGOTADO'?'Agotado':'Por agotarse'}</span></div>)}</div>}</div><div className="side-feature"><img src={photos[1]} alt="Preparación de café"/><div><span className="eyebrow">MOMENTO RIEL</span><h3>Una buena taza empieza con una buena gestión.</h3><Link to="/productos">Explorar productos →</Link></div></div></section>
    </>}
    {!esAdmin && <><section className="section-heading"><div><span className="eyebrow">ACCESOS RÁPIDOS</span><h3>¿Qué quieres hacer?</h3></div></section><div className="quick-grid"><Link to="/ordenes" className="quick-card"><div>📋</div><span>Servicio</span><strong>Ver órdenes</strong><p>Sigue los pedidos y cobra al entregar.</p></Link><Link to="/ventas" className="quick-card"><div>🧾</div><span>Ver</span><strong>Ver ventas</strong><p>Consulta las ventas del día.</p></Link><Link to="/reportes" className="quick-card"><div>📦</div><span>Inventario</span><strong>Reportar insumo</strong><p>Comunica faltantes y necesidades.</p></Link><Link to="/productos" className="quick-card image-card"><img src={photos[2]} alt="Taza de café"/><div><span>CATÁLOGO</span><strong>Consultar productos</strong></div></Link></div></>}
  </div>;
}

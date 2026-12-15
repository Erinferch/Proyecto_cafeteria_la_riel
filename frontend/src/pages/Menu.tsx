import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, mensajeError, urlArchivo } from '../api/client';
import Cargando from '../components/Cargando';
import { bs } from '../utils/formato';
import ImagenProducto from '../components/ImagenProducto';

/* ============================ TIPOS ============================ */

interface ProductoMenu {
  id_producto: number;
  nom_producto: string;
  descripcion: string | null;
  precio_producto: number;
  imagen: string | null;
  disponible: boolean;
  id_categoria: number;
}

interface CategoriaMenu {
  id_categoria: number;
  nom_categoria: string;
  descripcion: string | null;
  productos: ProductoMenu[];
}

interface Menu {
  id_menu: number;
  descripcion: string | null;
  menu_pdf: string | null;
  categorias: CategoriaMenu[];
}

interface Categoria {
  id_categoria: number;
  nom_categoria: string;
  descripcion: string | null;
}

interface Grupo {
  id_categoria: number;
  nom_categoria: string;
  descripcion: string | null;
  productos: ProductoMenu[];
}

const MAX_PDF = 10 * 1024 * 1024;

const SUGERENCIAS = [
  'Menú El Café de la Riel',
  'Cafés de especialidad y repostería artesanal',
  'Bebidas frías, jugos naturales y sándwiches',
];

const iconoCategoria = (nombre: string) => {
  const n = nombre.toLowerCase();
  if (n.includes('café') || n.includes('cafe') || n.includes('especialidad')) return '☕';
  if (n.includes('infusion') || n.includes('té') || n.includes('te')) return '🫖';
  if (n.includes('sándwich') || n.includes('sandwich') || n.includes('salado')) return '🥪';
  if (n.includes('queque') || n.includes('reposter') || n.includes('postre')) return '🍰';
  if (n.includes('jugo') || n.includes('smoothie')) return '🥤';
  if (n.includes('frapp') || n.includes('malteada')) return '🧋';
  return '🍽️';
};

const tamano = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.ceil(bytes / 1024))} KB`;

const nombreArchivo = (ruta: string) => ruta.split('/').pop() || 'Menú.pdf';

/* ============================ PÁGINA ============================ */

export default function MenuCafeteria() {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [catalogo, setCatalogo] = useState<ProductoMenu[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);

  const [descripcion, setDescripcion] = useState('');

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [generandoCarta, setGenerandoCarta] = useState<'preview' | 'download' | null>(null);
  const [cartaGeneradaEn, setCartaGeneradaEn] = useState<Date | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [arrastrando, setArrastrando] = useState(false);

  const [modo, setModo] = useState<'completo' | 'publico'>('completo');
  const [busqueda, setBusqueda] = useState('');
  const [catFiltro, setCatFiltro] = useState<number | ''>('');

  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  /* -------------------- cargar -------------------- */

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');

    try {
      const [m, productos, cats] = await Promise.all([
        api.get<Menu>('/menu'),
        api.get<ProductoMenu[]>('/productos'),
        api.get<Categoria[]>('/categorias'),
      ]);

      setMenu(m.data);
      setDescripcion(m.data.descripcion ?? '');
      setCatalogo(productos.data);
      setCategorias(cats.data);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  /* -------------------- guardar descripción -------------------- */

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;

    setGuardando(true);
    setError('');
    setExito('');

    try {
      const { data } = await api.put<Menu>('/menu', { descripcion: descripcion.trim() });
      setMenu((m) => (m ? { ...m, descripcion: data.descripcion } : m));
      setDescripcion(data.descripcion ?? '');
      setExito('Texto de la carta actualizado. Los clientes ya lo verán así.');
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  /* -------------------- PDF -------------------- */

  const seleccionarArchivo = (f: File) => {
    setError('');
    setExito('');

    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
      setError('El archivo debe ser un PDF.');
      return;
    }

    if (f.size > MAX_PDF) {
      setError('El PDF no puede superar los 10 MB.');
      return;
    }

    setArchivo(f);
  };

  const subirPdf = async () => {
    if (!archivo || subiendo) return;

    setSubiendo(true);
    setError('');
    setExito('');

    try {
      const fd = new FormData();
      fd.append('menu_pdf', archivo);
      await api.post('/menu/pdf', fd);
      setArchivo(null);
      setExito('PDF del menú actualizado.');
      await cargar();
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setSubiendo(false);
    }
  };

  const obtenerCartaPdf = async (accion: 'preview' | 'download') => {
    if (generandoCarta) return;
    const popup = accion === 'preview' ? window.open('', '_blank') : null;
    if (popup) popup.document.title = 'Generando carta…';
    setGenerandoCarta(accion);
    setError('');
    setExito('');

    try {
      const { data } = await api.get<Blob>('/menu/carta-pdf', {
        params: { disposition: accion === 'download' ? 'attachment' : 'inline' },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(data);
      setCartaGeneradaEn(new Date());
      if (accion === 'preview') {
        if (popup) popup.location.href = url;
        else window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = 'carta-el-cafe-de-la-riel.pdf';
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      popup?.close();
      setError(mensajeError(err));
    } finally {
      setGenerandoCarta(null);
    }
  };

  /* -------------------- datos derivados -------------------- */

  const publicos = useMemo(
    () => (menu?.categorias ?? []).flatMap((c) => c.productos),
    [menu],
  );

  const conPrecio = useMemo(
    () => catalogo.filter((p) => Number(p.precio_producto) > 0),
    [catalogo],
  );

  const sinPrecio = catalogo.length - conPrecio.length;

  const precioPromedio = conPrecio.length
    ? conPrecio.reduce((total, p) => total + Number(p.precio_producto), 0) / conPrecio.length
    : 0;

  const categoriasConProductos = categorias.filter((c) =>
    catalogo.some((p) => p.id_categoria === c.id_categoria),
  ).length;

  const grupos = useMemo<Grupo[]>(() => {
    const base: Grupo[] =
      modo === 'publico'
        ? (menu?.categorias ?? []).map((c) => ({
            id_categoria: c.id_categoria,
            nom_categoria: c.nom_categoria,
            descripcion: c.descripcion,
            productos: c.productos,
          }))
        : categorias.map((c) => ({
            id_categoria: c.id_categoria,
            nom_categoria: c.nom_categoria,
            descripcion: c.descripcion,
            productos: catalogo.filter((p) => p.id_categoria === c.id_categoria),
          }));

    const texto = busqueda.trim().toLowerCase();

    return base
      .filter((g) => catFiltro === '' || g.id_categoria === catFiltro)
      .map((g) => ({
        ...g,
        productos: g.productos.filter(
          (p) =>
            !texto ||
            p.nom_producto.toLowerCase().includes(texto) ||
            (p.descripcion ?? '').toLowerCase().includes(texto),
        ),
      }))
      .filter((g) => g.productos.length > 0);
  }, [modo, menu, categorias, catalogo, busqueda, catFiltro]);

  const visibles = grupos.reduce((total, g) => total + g.productos.length, 0);
  const hayCambios = descripcion.trim() !== (menu?.descripcion ?? '');

  /* -------------------- render -------------------- */

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">CARTA DE LA CAFETERÍA</span>
          <h2>Menú</h2>
          <p>Presenta la carta, revisa el catálogo y publica el PDF para tus clientes.</p>
        </div>
        <div className="heading-acciones">
          <Link to="/categorias" className="btn-sec">Categorías</Link>
          <Link to="/productos" className="btn-sec">Productos</Link>
        </div>
      </div>

      {error && <div className="alerta">{error}<button className="alerta-cerrar" onClick={() => setError('')} aria-label="Cerrar">×</button></div>}
      {exito && <div className="exito-banner"><span>✓</span><p>{exito}</p><button onClick={() => setExito('')} aria-label="Cerrar">×</button></div>}

      {cargando ? (
        <Cargando />
      ) : (
        <>
          {/* ================= resumen ================= */}
          <div className="stats-grid menu-stats">
            <div className="stat-card featured">
              <span>En la carta pública</span>
              <strong>{publicos.length}</strong>
              <small>de {catalogo.length} productos del catálogo</small>
              <div className="stat-icon">CARTA</div>
            </div>
            <div className="stat-card">
              <span>Categorías</span>
              <strong>{categorias.length}</strong>
              <small>{categoriasConProductos} con productos</small>
              <div className="stat-icon">CAT</div>
            </div>
            <div className="stat-card">
              <span>Precio promedio</span>
              <strong>{bs(precioPromedio)}</strong>
              <small>{conPrecio.length} productos con precio</small>
              <div className="stat-icon">Bs</div>
            </div>
            <div className={`stat-card ${sinPrecio ? 'warning' : ''}`}>
              <span>Precios pendientes</span>
              <strong>{sinPrecio}</strong>
              <small>{sinPrecio ? 'Complétalos desde Productos' : 'Todo el catálogo tiene precio'}</small>
              <div className="stat-icon">!</div>
            </div>
          </div>

          <div className="menu-grid">
            {/* ================= configuración ================= */}
            <div className="menu-editor">
              <section className="panel">
                <div className="panel-head">
                  <div><span className="eyebrow">PRESENTACIÓN</span><h3>Texto de la carta</h3></div>
                  <span className="chip chip-admin">{descripcion.length}/200</span>
                </div>

                <form onSubmit={guardar} className="form">
                  <textarea
                    rows={3}
                    maxLength={200}
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    placeholder="Ej. Menú de bebidas y comidas de El Café de la Riel"
                  />
                  <small className="suave pequeno">
                    Es el título que aparece en la carta pública. Máximo 200 caracteres.
                  </small>

                  <div className="menu-sugerencias">
                    <span>Ideas:</span>
                    {SUGERENCIAS.map((s) => (
                      <button key={s} type="button" onClick={() => setDescripcion(s)}>
                        {s}
                      </button>
                    ))}
                  </div>

                  <div className="form-pie" style={{ borderTop: 0, marginTop: 12, paddingTop: 0 }}>
                    {hayCambios && (
                      <button
                        type="button"
                        className="btn-sec"
                        onClick={() => setDescripcion(menu?.descripcion ?? '')}
                      >
                        Descartar cambios
                      </button>
                    )}
                    <button className="btn" disabled={guardando || !hayCambios}>
                      {guardando ? 'Guardando…' : 'Guardar texto'}
                    </button>
                  </div>
                </form>
              </section>

              <section className="panel">
                <div className="panel-head">
                  <div><span className="eyebrow">ARCHIVO PDF</span><h3>Carta para clientes</h3></div>
                  <span className={`chip ${menu?.menu_pdf ? 'chip-verde' : 'chip-naranja'}`}>
                    {menu?.menu_pdf ? 'Publicado' : 'Sin PDF'}
                  </span>
                </div>

                <div className="carta-dinamica">
                  <div>
                    <strong>Generar carta actualizada</strong>
                    <span>Usa directamente los productos activos y precios vigentes del catálogo.</span>
                    {cartaGeneradaEn && (
                      <small>Datos consultados: {cartaGeneradaEn.toLocaleString('es-BO')}</small>
                    )}
                  </div>
                  <div className="carta-dinamica-acciones">
                    <button type="button" className="btn-sec" onClick={() => void obtenerCartaPdf('preview')} disabled={!!generandoCarta}>
                      {generandoCarta === 'preview' ? 'Generando…' : 'Vista previa actual'}
                    </button>
                    <button type="button" className="btn" onClick={() => void obtenerCartaPdf('download')} disabled={!!generandoCarta}>
                      {generandoCarta === 'download' ? 'Preparando…' : 'Descargar carta actual'}
                    </button>
                  </div>
                </div>

                {menu?.menu_pdf ? (
                  <div className="pdf-actual">
                    <span className="pdf-icono">PDF</span>
                    <div className="pdf-actual-info">
                      <strong>{nombreArchivo(menu.menu_pdf)}</strong>
                      <span>Disponible para abrir, descargar o imprimir.</span>
                    </div>
                    <div className="pdf-acciones">
                      <a className="btn-sec" href={urlArchivo(menu.menu_pdf)} target="_blank" rel="noreferrer">Abrir</a>
                      <a className="btn-sec" href={urlArchivo(menu.menu_pdf)} download>Descargar</a>
                    </div>
                  </div>
                ) : (
                  <div className="pdf-vacio">
                    Todavía no has subido la carta en PDF. Puedes hacerlo con el formulario de abajo.
                  </div>
                )}

                <label
                  className={`pdf-drop ${arrastrando ? 'arrastrando' : ''}`}
                  onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
                  onDragLeave={() => setArrastrando(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setArrastrando(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) seleccionarArchivo(f);
                  }}
                >
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) seleccionarArchivo(f);
                      e.target.value = '';
                    }}
                  />
                  <span className="pdf-drop-icono">⇪</span>
                  <strong>Arrastra el PDF aquí</strong>
                  <small>o haz clic para elegirlo · máximo 10 MB</small>
                </label>

                {archivo && (
                  <div className="archivo-seleccionado">
                    <span className="pdf-icono">PDF</span>
                    <div className="archivo-info">
                      <strong>{archivo.name}</strong>
                      <span>{tamano(archivo.size)} · listo para subir</span>
                    </div>
                    <button
                      type="button"
                      className="quitar-archivo"
                      onClick={() => setArchivo(null)}
                      aria-label="Quitar archivo"
                    >
                      ×
                    </button>
                    <button className="btn" onClick={subirPdf} disabled={subiendo}>
                      {subiendo ? 'Subiendo…' : 'Subir PDF'}
                    </button>
                  </div>
                )}
              </section>
            </div>

            {/* ================= vista previa ================= */}
            <section className="panel menu-preview">
              <div className="panel-head">
                <div><span className="eyebrow">VISTA PREVIA</span><h3>La carta, por dentro</h3></div>
                <span className="chip chip-admin">{visibles} productos</span>
              </div>

              <div className="menu-encabezado">
                <span className="eyebrow">EL CAFÉ DE LA RIEL</span>
                <h3>{menu?.descripcion || 'Menú de la cafetería'}</h3>
                <p>
                  {modo === 'publico'
                    ? 'Así verán la carta tus clientes: solo productos disponibles.'
                    : 'Vista interna del catálogo: incluye productos aún no publicados.'}
                </p>
              </div>

              <div className="menu-preview-toolbar">
                <div className="menu-modo" role="group" aria-label="Tipo de vista">
                  <button
                    className={modo === 'completo' ? 'activo' : ''}
                    onClick={() => { setModo('completo'); setCatFiltro(''); }}
                  >
                    Catálogo completo
                  </button>
                  <button
                    className={modo === 'publico' ? 'activo' : ''}
                    onClick={() => { setModo('publico'); setCatFiltro(''); }}
                  >
                    Carta pública
                  </button>
                </div>

                <div className="search-box menu-buscador">
                  <span>⌕</span>
                  <input
                    placeholder="Buscar producto…"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                </div>
              </div>

              <div className="menu-chips">
                <button
                  className={`menu-chip ${catFiltro === '' ? 'activo' : ''}`}
                  onClick={() => setCatFiltro('')}
                >
                  Todas
                </button>
                {categorias.map((c) => (
                  <button
                    key={c.id_categoria}
                    className={`menu-chip ${catFiltro === c.id_categoria ? 'activo' : ''}`}
                    onClick={() => setCatFiltro(c.id_categoria)}
                  >
                    {c.nom_categoria}
                  </button>
                ))}
              </div>

              {grupos.length === 0 ? (
                <div className="empty-state big menu-vacio">
                  <h3>Sin productos para mostrar</h3>
                  <p>
                    {modo === 'publico'
                      ? 'La carta pública solo incluye productos disponibles. Actívalos y asígnales precio desde Productos.'
                      : 'No hay productos que coincidan con la búsqueda o el filtro.'}
                  </p>
                  <Link to="/productos" className="btn-sec">Ir a Productos</Link>
                </div>
              ) : (
                <div className="menu-grupos">
                  {grupos.map((g) => (
                    <div className="menu-grupo" key={g.id_categoria}>
                      <div className="menu-grupo-head">
                        <div>
                          <h4>{g.nom_categoria}</h4>
                          {g.descripcion && <p>{g.descripcion}</p>}
                        </div>
                        <span>{g.productos.length} {g.productos.length === 1 ? 'producto' : 'productos'}</span>
                      </div>

                      <div className="menu-productos">
                        {g.productos.map((p) => {
                          const precio = Number(p.precio_producto);
                          return (
                            <article className={`menu-producto ${p.disponible ? '' : 'apagado'}`} key={p.id_producto}>
                              <div className={`menu-producto-foto ${p.imagen ? 'con-foto' : ''}`}>
                                <ImagenProducto
                                  src={p.imagen}
                                  alt={p.nom_producto}
                                  fallback={iconoCategoria(g.nom_categoria)}
                                />
                              </div>

                              <div className="menu-producto-info">
                                <div className="menu-producto-top">
                                  <strong>{p.nom_producto}</strong>
                                  <span className={`menu-producto-precio ${precio <= 0 ? 'pendiente' : ''}`}>
                                    {precio > 0 ? bs(precio) : 'Sin precio'}
                                  </span>
                                </div>

                                {p.descripcion && <p>{p.descripcion}</p>}

                                <div className="menu-producto-etiquetas">
                                  {p.disponible && precio > 0 && <span className="chip chip-verde">En carta</span>}
                                  {!p.disponible && modo === 'completo' && <span className="chip chip-naranja">No disponible</span>}
                                  {precio <= 0 && <span className="chip chip-azul">Falta precio</span>}
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

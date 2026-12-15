import {
  FormEvent,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { Link } from 'react-router-dom';

import { api, mensajeError, urlArchivo } from '../api/client';
import { imagenFallback } from '../utils/formato';
import { useAuth } from '../auth/AuthContext';
import Modal from '../components/Modal';
import ImagenProducto from '../components/ImagenProducto';

/*INTERFACES*/

interface Categoria {
  id_categoria: number;
  nom_categoria: string;
}

interface Producto {
  id_producto: number;
  nom_producto: string;
  descripcion: string | null;
  precio_producto: number;
  imagen: string | null;
  imagen_public_id?: string | null;
  disponible: boolean;
  id_categoria: number;
  categoria: Categoria;
}

interface Insumo {
  id_insumo: number;
  nom_insumo: string;
  unidad_medida: string;
}

interface ItemReceta {
  id_insumo: number;
  cantidad: string;
}

interface Edit {
  id_producto?: number;
  nom_producto: string;
  descripcion: string;
  precio_producto: string;
  disponible: boolean;
  id_categoria: string;
  imagen?: string | null;
  imagen_public_id?: string | null;
}

/*FUNCIONES AUXILIARES*/

const bs = (n: number) => {
  return `Bs ${Number(n).toFixed(2)}`;
};

const fallback = (i: number) => imagenFallback(i);

/*COMPONENTE PRINCIPAL*/

export default function Productos() {
  const { usuario } = useAuth();

  const esAdmin = usuario?.rol === 'ADMIN';

  /*ESTADOS*/

  const [lista, setLista] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);

  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');

  const [error, setError] = useState('');

  const [editando, setEditando] = useState<Edit | null>(null);
  const [imagenCloudinary, setImagenCloudinary] = useState('');
  const [imagenPublicId, setImagenPublicId] = useState('');
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const [recetaDe, setRecetaDe] = useState<Producto | null>(null);

  /*CARGAR PRODUCTOS*/

  const cargar = useCallback(() => {
    api
      .get<Producto[]>('/productos', {
        params: {
          q: q || undefined,
          categoria: cat || undefined,
        },
      })
      .then((r) => {
        setLista(r.data);
      })
      .catch((e) => {
        setError(mensajeError(e));
      });
  }, [q, cat]);

  /*EFECTOS*/

  useEffect(() => {
    const t = setTimeout(() => {
      cargar();
    }, 200);

    return () => {
      clearTimeout(t);
    };
  }, [cargar]);

  useEffect(() => {
    api
      .get<Categoria[]>('/categorias')
      .then((r) => {
        setCategorias(r.data);
      })
      .catch(() => {});
  }, []);

  /*NUEVO PRODUCTO*/

  const nuevo = () => {
    setErrorForm('');
    setImagenCloudinary('');
    setImagenPublicId('');

    setEditando({
      nom_producto: '',
      descripcion: '',
      precio_producto: '',
      disponible: true,
      id_categoria: categorias[0]
        ? String(categorias[0].id_categoria)
        : '',
    });
  };

  /*EDITAR PRODUCTO*/

  const editar = (p: Producto) => {
    setErrorForm('');
    setImagenCloudinary(p.imagen || '');
    setImagenPublicId(p.imagen_public_id || '');

    setEditando({
      id_producto: p.id_producto,
      nom_producto: p.nom_producto,
      descripcion: p.descripcion ?? '',
      precio_producto: String(p.precio_producto),
      disponible: p.disponible,
      id_categoria: String(p.id_categoria),
      imagen: p.imagen,
    });
  };

  /*GUARDAR PRODUCTO*/

  const guardar = async (e: FormEvent) => {
    e.preventDefault();

    if (!editando) {
      return;
    }
    if (imagenCloudinary && !/^https:\/\/res\.cloudinary\.com\/[^/]+\//i.test(imagenCloudinary)) {
      setErrorForm('La imagen debe ser una URL segura de Cloudinary.');
      return;
    }

    setGuardando(true);
    setErrorForm('');

    const body = {
      nom_producto: editando.nom_producto.trim(),
      descripcion: editando.descripcion.trim(),
      precio_producto: Number(editando.precio_producto),
      disponible: editando.disponible,
      id_categoria: Number(editando.id_categoria),
      ...(imagenCloudinary ? { imagen: imagenCloudinary, imagen_public_id: imagenPublicId || undefined } : {}),
    };

    try {
      const { data } = editando.id_producto
        ? await api.put<Producto>(
            `/productos/${editando.id_producto}`,
            body
          )
        : await api.post<Producto>(
            '/productos',
            body
          );

      setEditando(null);

      cargar();
    } catch (err) {
      setErrorForm(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  /*CAMBIAR DISPONIBILIDAD*/

  const cambiarDisponible = async (p: Producto) => {
    try {
      await api.patch(
        `/productos/${p.id_producto}/disponible`,
        {
          disponible: !p.disponible,
        }
      );

      cargar();
    } catch (err) {
      setError(mensajeError(err));
    }
  };

  /*ELIMINAR PRODUCTO*/

  const eliminar = async (p: Producto) => {
    const confirmar = confirm(
      `¿Eliminar "${p.nom_producto}"?`
    );

    if (!confirmar) {
      return;
    }

    try {
      await api.delete(`/productos/${p.id_producto}`);

      cargar();
    } catch (err) {
      setError(mensajeError(err));
    }
  };

  /* =======================================================
     RENDER
     ======================================================= */

  return (
    <>
      {/* =====================================================
          ENCABEZADO
      ===================================================== */}

      <div className="page-heading">
        <div>
          <span className="eyebrow">
            CATÁLOGO
          </span>

          <h2>
            Nuestros productos
          </h2>

          <p>
            {esAdmin
              ? 'Administra la carta de bebidas y comidas de El Café de la Riel.'
              : 'Consulta la carta de bebidas y comidas de El Café de la Riel.'}
          </p>
        </div>

        {esAdmin && (
          <button
            className="btn"
            onClick={nuevo}
          >
            ＋ Nuevo producto
          </button>
        )}
      </div>

      {!esAdmin && (
        <div className="nota-rol">
          <span>👁️</span>
          <p>
            Vista de solo lectura. Si falta un insumo o hay un problema, repórtalo desde{' '}
            <Link to="/insumos">Insumos</Link> o en <Link to="/reportes">Reportes</Link>.
          </p>
        </div>
      )}

      {/* =====================================================
          BARRA DE BÚSQUEDA
      ===================================================== */}

      <div className="product-toolbar">

        <div className="search-box">
          <span>⌕</span>

          <input
            placeholder="Buscar producto…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <select
          value={cat}
          onChange={(e) => setCat(e.target.value)}
        >
          <option value="">
            Todas las categorías
          </option>

          {categorias.map((c) => (
            <option
              key={c.id_categoria}
              value={c.id_categoria}
            >
              {c.nom_categoria}
            </option>
          ))}
        </select>

        <span className="result-count">
          {lista.length} productos
        </span>
      </div>

      {/* =====================================================
          MENSAJE DE ERROR
      ===================================================== */}

      {error && (
        <div className="alerta">
          {error}
        </div>
      )}

      {/* =====================================================
          LISTA DE PRODUCTOS
      ===================================================== */}

      {lista.length === 0 ? (

        <div className="empty-state big">

          <h3>
            No hay productos para mostrar
          </h3>

          <p>
            {esAdmin
              ? 'Crea el primer producto para comenzar a construir tu catálogo.'
              : 'Prueba con otro filtro.'}
          </p>
        </div>

      ) : (

        <div className="product-grid">

          {lista.map((p, idx) => (

            <article
              className={`product-card ${
                !p.disponible ? 'disabled' : ''
              }`}
              key={p.id_producto}
            >

              {/* =============================================
                  IMAGEN
              ============================================= */}

              <div className="product-image">

                <ImagenProducto
                  src={p.imagen}
                  alt={p.nom_producto}
                  fallback={fallback(idx)}
                />

                <span className="product-category">
                  {p.categoria?.nom_categoria || 'Café'}
                </span>

                <span
                  className={`availability ${
                    p.disponible
                      ? 'available'
                      : 'unavailable'
                  }`}
                >
                  {p.disponible
                    ? 'Disponible'
                    : 'No disponible'}
                </span>

              </div>

              {/* =============================================
                  INFORMACIÓN
              ============================================= */}

              <div className="product-body">

                <div>
                  <h3>
                    {p.nom_producto}
                  </h3>

                  <p>
                    {p.descripcion ||
                      'Una preparación especial de nuestra cafetería.'}
                  </p>
                </div>

                {/* ===========================================
                    PIE DEL PRODUCTO
                =========================================== */}

                <div className="product-footer">

                  <strong>
                    {bs(p.precio_producto)}
                  </strong>
                  {Number(p.precio_producto) <= 0 && (
                    <>
                      <span className="producto-precio-invalido">
                        Precio 0.00: requiere configuración
                      </span>
                      {esAdmin && (
                        <button
                          type="button"
                          className="btn-sec btn-precio-inline"
                          onClick={() => editar(p)}
                        >
                          Editar precio
                        </button>
                      )}
                    </>
                  )}

                  {esAdmin ? (

                    <div className="product-actions">

                      <button
                        onClick={() =>
                          cambiarDisponible(p)
                        }
                        title="Disponibilidad"
                      >
                        {p.disponible ? '●' : '○'}
                      </button>

                      <button
                        onClick={() =>
                          setRecetaDe(p)
                        }
                      >
                        Receta
                      </button>

                      <button
                        onClick={() =>
                          editar(p)
                        }
                      >
                        Editar
                      </button>

                      <button
                        className="danger-mini"
                        onClick={() =>
                          eliminar(p)
                        }
                      >
                        ×
                      </button>

                    </div>

                  ) : (

                    <span className="chip chip-admin">Solo lectura</span>

                  )}

                </div>
              </div>
            </article>
          ))}

        </div>
      )}

      {/* =====================================================
          MODAL CREAR / EDITAR PRODUCTO
      ===================================================== */}

      {editando && (

        <Modal
          titulo={
            editando.id_producto
              ? 'Editar producto'
              : 'Nuevo producto'
          }
          onCerrar={() =>
            setEditando(null)
          }
        >

          <form
            onSubmit={guardar}
            className="form"
          >

            {/* Nombre */}

            <label>
              Nombre
            </label>

            <input
              value={editando.nom_producto}
              onChange={(e) =>
                setEditando({
                  ...editando,
                  nom_producto: e.target.value,
                })
              }
              required
              autoFocus
              maxLength={100}
            />

            {/* Descripción */}

            <label>
              Descripción
            </label>

            <textarea
              rows={3}
              value={editando.descripcion}
              onChange={(e) =>
                setEditando({
                  ...editando,
                  descripcion: e.target.value,
                })
              }
              maxLength={300}
            />

            {/* Precio y categoría */}

            <div className="fila-2">

              <div>

                <label>
                  Precio (Bs)
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editando.precio_producto}
                  onChange={(e) =>
                    setEditando({
                      ...editando,
                      precio_producto: e.target.value,
                    })
                  }
                  required
                />

              </div>

              <div>

                <label>
                  Categoría
                </label>

                <select
                  value={editando.id_categoria}
                  onChange={(e) =>
                    setEditando({
                      ...editando,
                      id_categoria: e.target.value,
                    })
                  }
                  required
                >

                  <option
                    value=""
                    disabled
                  >
                    Elige una…
                  </option>

                  {categorias.map((c) => (
                    <option
                      key={c.id_categoria}
                      value={c.id_categoria}
                    >
                      {c.nom_categoria}
                    </option>
                  ))}

                </select>

              </div>

            </div>

            {/* Imagen */}

            <label>Imagen de Cloudinary (opcional)</label>
            <div className="producto-imagen-seleccionada">
              {imagenCloudinary ? <ImagenProducto src={imagenCloudinary} alt="Vista previa" /> : <span className="suave">Sin imagen seleccionada</span>}
              <button type="button" className="btn-sec" onClick={() => window.open('https://console.cloudinary.com/console/media_library', '_blank', 'noopener,noreferrer,width=1100,height=760')}>
                Seleccionar archivo
              </button>
              {imagenCloudinary && <button type="button" className="btn-sec" onClick={() => {
                setImagenCloudinary('');
                setImagenPublicId('');
                setEditando({ ...editando, imagen: null, imagen_public_id: null });
              }}>Quitar</button>}
            </div>
            <input
              className="cloudinary-url-input"
              type="url"
              value={imagenCloudinary}
              placeholder="Pega aquí la secure_url de Cloudinary"
              onChange={(e) => setImagenCloudinary(e.target.value.trim())}
            />

            {/* Disponible */}

            <label className="check">

              <input
                type="checkbox"
                checked={editando.disponible}
                onChange={(e) =>
                  setEditando({
                    ...editando,
                    disponible: e.target.checked,
                  })
                }
              />

              Disponible para la venta

            </label>

            {/* Error */}

            {errorForm && (
              <div className="alerta">
                {errorForm}
              </div>
            )}

            {/* Botones */}

            <div className="form-pie">

              <button
                type="button"
                className="btn-sec"
                onClick={() =>
                  setEditando(null)
                }
              >
                Cancelar
              </button>

              <button
                className="btn"
                disabled={
                  guardando ||
                  !editando.id_categoria
                }
              >
                {guardando
                  ? 'Guardando…'
                  : 'Guardar producto'}
              </button>

            </div>

          </form>

        </Modal>
      )}

      {/* =====================================================
          MODAL DE RECETA
      ===================================================== */}

      {recetaDe && (

        <RecetaModal
          producto={recetaDe}
          onCerrar={() =>
            setRecetaDe(null)
          }
        />

      )}
    </>
  );
}

/* ===========================================================
   MODAL DE RECETA
   =========================================================== */

function RecetaModal({
  producto,
  onCerrar,
}: {
  producto: Producto;
  onCerrar: () => void;
}) {

  /* =========================================================
     ESTADOS
     ========================================================= */

  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [items, setItems] = useState<ItemReceta[]>([]);

  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  /* =========================================================
     CARGAR INSUMOS Y RECETA
     ========================================================= */

  useEffect(() => {

    Promise.all([
      api.get<Insumo[]>('/insumos'),

      api.get<
        {
          id_insumo: number;
          cantidad: number;
        }[]
      >(
        `/productos/${producto.id_producto}/receta`
      ),
    ])
      .then(([i, r]) => {

        setInsumos(i.data);

        setItems(
          r.data.map((x) => ({
            id_insumo: x.id_insumo,
            cantidad: String(x.cantidad),
          }))
        );

      })
      .catch((e) => {
        setError(mensajeError(e));
      });

  }, [producto.id_producto]);

  /* =========================================================
     OBTENER UNIDAD DEL INSUMO
     ========================================================= */

  const unidad = (id: number) => {

    const insumo = insumos.find(
      (i) => i.id_insumo === id
    );

    return insumo?.unidad_medida ?? '';
  };

  /* =========================================================
     CAMBIAR ITEM DE RECETA
     ========================================================= */

  const cambiar = (
    idx: number,
    p: Partial<ItemReceta>
  ) => {

    setItems(
      items.map((it, i) =>
        i === idx
          ? {
              ...it,
              ...p,
            }
          : it
      )
    );
  };

  /* =========================================================
     GUARDAR RECETA
     ========================================================= */

  const guardar = async () => {

    setGuardando(true);
    setError('');

    try {

      await api.put(
        `/productos/${producto.id_producto}/receta`,
        {
          items: items.map((i) => ({
            id_insumo: Number(i.id_insumo),
            cantidad: Number(i.cantidad),
          })),
        }
      );

      onCerrar();

    } catch (err) {

      setError(mensajeError(err));

    } finally {

      setGuardando(false);

    }
  };

  /* =========================================================
     RENDER
     ========================================================= */

  return (

    <Modal
      titulo={`Receta · ${producto.nom_producto}`}
      onCerrar={onCerrar}
      ancho={620}
    >

      <p className="sub">
        Insumos que consume una unidad de este producto.
      </p>

      {/* =====================================================
          LISTA DE INSUMOS
      ===================================================== */}

      <div className="recipe-list">

        {items.map((it, idx) => (

          <div
            className="fila-receta"
            key={idx}
          >

            {/* Insumo */}

            <select
              value={it.id_insumo}
              onChange={(e) =>
                cambiar(idx, {
                  id_insumo: Number(
                    e.target.value
                  ),
                })
              }
            >

              {insumos.map((i) => (

                <option
                  key={i.id_insumo}
                  value={i.id_insumo}
                >
                  {i.nom_insumo}
                </option>

              ))}

            </select>

            {/* Cantidad */}

            <input
              type="number"
              min="0"
              step="0.01"
              value={it.cantidad}
              onChange={(e) =>
                cambiar(idx, {
                  cantidad: e.target.value,
                })
              }
            />

            {/* Unidad */}

            <span>
              {unidad(it.id_insumo)}
            </span>

            {/* Eliminar */}

            <button
              className="btn-peligro"
              type="button"
              onClick={() =>
                setItems(
                  items.filter(
                    (_, i) => i !== idx
                  )
                )
              }
            >
              ×
            </button>

          </div>

        ))}

        {/* Añadir insumo */}

        <button
          className="btn-sec"
          type="button"
          onClick={() =>
            setItems([
              ...items,
              {
                id_insumo:
                  insumos[0]?.id_insumo ?? 0,
                cantidad: '1',
              },
            ])
          }
        >
          ＋ Añadir insumo
        </button>

      </div>

      {/* =====================================================
          ERROR
      ===================================================== */}

      {error && (
        <div className="alerta">
          {error}
        </div>
      )}

      {/* =====================================================
          BOTONES
      ===================================================== */}

      <div className="form-pie">

        <button
          className="btn-sec"
          onClick={onCerrar}
        >
          Cancelar
        </button>

        <button
          className="btn"
          disabled={guardando}
          onClick={guardar}
        >
          {guardando
            ? 'Guardando…'
            : 'Guardar receta'}
        </button>

      </div>

    </Modal>
  );
}

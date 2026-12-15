import { useEffect, useState } from 'react';
import { api, mensajeError } from '../api/client';
import ImagenProducto from './ImagenProducto';

export interface RecursoCloudinary {
  public_id: string;
  secure_url: string;
  width?: number;
  height?: number;
  format?: string;
}

export default function SelectorCloudinary({
  value,
  onChange,
}: {
  value?: RecursoCloudinary | null;
  onChange: (recurso: RecursoCloudinary | null) => void;
}) {
  const [recursos, setRecursos] = useState<RecursoCloudinary[]>([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    setCargando(true);
    api.get<RecursoCloudinary[]>('/cloudinary/imagenes', { params: { q: q || undefined } })
      .then((r) => setRecursos(r.data))
      .catch((e) => setError(mensajeError(e)))
      .finally(() => setCargando(false));
  }, [q]);

  return (
    <div className="cloudinary-selector">
      <input
        placeholder="Buscar imagen en Cloudinary…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {error && <div className="alerta">{error}</div>}
      {value && (
        <div className="cloudinary-seleccionada">
          <ImagenProducto src={value.secure_url} alt="Imagen seleccionada" />
          <div><strong>{value.public_id}</strong><button type="button" className="btn-sec" onClick={() => onChange(null)}>Quitar</button></div>
        </div>
      )}
      <div className="cloudinary-grid">
        {cargando ? <span className="suave">Cargando imágenes…</span> : recursos.map((r) => (
          <button type="button" key={r.public_id} className={`cloudinary-item ${value?.public_id === r.public_id ? 'seleccionado' : ''}`} onClick={() => onChange(r)}>
            <img src={r.secure_url} alt={r.public_id} loading="lazy" />
            <span>{r.public_id.replace(/^cafe-riel\//, '')}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

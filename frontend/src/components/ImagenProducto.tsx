import { useState } from 'react';
import { urlArchivo } from '../api/client';

type Props = {
  src?: string | null;
  alt: string;
  fallback?: string;
  className?: string;
  loading?: 'eager' | 'lazy';
};

export default function ImagenProducto({
  src,
  alt,
  fallback = '☕',
  className = '',
  loading = 'lazy',
}: Props) {
  const [fallo, setFallo] = useState(false);
  const esUrlValida = Boolean(
    src &&
    /^https:\/\/res\.cloudinary\.com\/w6fmkslv\//i.test(src),
  );
  const iconoFallback =
    /^https?:\/\//i.test(fallback) || fallback.startsWith('/')
      ? '☕'
      : fallback;

  if (!esUrlValida || fallo) {
    return (
      <div className={`imagen-placeholder ${className}`} role="img" aria-label={alt}>
        <span aria-hidden="true">{iconoFallback}</span>
      </div>
    );
  }

  return (
    <img
      className={className}
      src={urlArchivo(src)}
      alt={alt}
      loading={loading}
      onError={() => setFallo(true)}
    />
  );
}

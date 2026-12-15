// Utilidades de formato compartidas por las páginas del panel.

export const bs = (n: number | string) => `Bs ${Number(n ?? 0).toFixed(2)}`;

export const hoyISO = () => new Date().toLocaleDateString('en-CA');

export const primerDiaMesISO = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toLocaleDateString('en-CA');
};

export const fechaLarga = (iso: string) => {
  if (!iso) return '—';
  return new Date(`${iso}T12:00:00`).toLocaleDateString('es-BO', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const horaCorta = (hora?: string | null) => (hora ? String(hora).slice(0, 5) : '—');

export const fechaHora = (valor?: string | Date | null) => {
  if (!valor) return '—';
  return new Date(valor).toLocaleString('es-BO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const iniciales = (nombre?: string, apellido?: string) =>
  `${nombre?.[0] ?? ''}${apellido?.[0] ?? ''}`.toUpperCase();

// Imágenes de la identidad visual de El Café de la Riel (carpeta CAFE DE LA RIEL).
const FOTOS = [
  '/brand/affogato.webp',
  '/brand/packaging-scene-warm.webp',
  '/brand/identity-collage-color.webp',
  '/brand/packaging-scene.webp',
];

export const imagenFallback = (i: number) => FOTOS[i % FOTOS.length];

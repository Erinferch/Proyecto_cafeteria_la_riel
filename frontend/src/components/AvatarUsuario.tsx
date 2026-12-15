import { useState } from 'react';

export default function AvatarUsuario({
  nombre = '',
  apellido = '',
  foto,
}: {
  nombre?: string;
  apellido?: string;
  foto?: string | null;
}) {
  const [fallo, setFallo] = useState(false);
  const inicial = nombre.trim().charAt(0).toUpperCase() || '?';
  if (!foto || fallo) return <span aria-hidden="true">{inicial}</span>;
  return <img src={foto} alt="" loading="lazy" onError={() => setFallo(true)} />;
}

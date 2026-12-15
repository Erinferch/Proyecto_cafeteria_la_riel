// Animación de carga: una gota sale del grano de café, orbita acelerando,
// entra en espiral y se funde con el grano (que pulsa al absorberla).
// <Cargando pantalla />  -> ocupa toda la pantalla (arranque de la app)
// <Cargando />           -> versión pequeña para usar dentro de una página

const ESTILOS = `
.cargando-svg .orbita,
.cargando-svg .gota,
.cargando-svg .cola,
.cargando-svg .grano,
.cargando-svg .onda {
  transform-origin: 100px 100px;
}

/* Gira 1.5 vueltas acelerando, y termina frenando al entrar al grano */
.cargando-svg .orbita {
  animation: c-orbita 3.6s cubic-bezier(.45, .05, .55, .95) infinite;
}
@keyframes c-orbita {
  0%   { transform: rotate(0deg); }
  100% { transform: rotate(600deg); }
}

/* La gota: sale del grano -> orbita -> se hunde en espiral -> desaparece */
.cargando-svg .gota {
  transform-box: fill-box;
  transform-origin: center;
  animation: c-gota 3.6s ease-in-out infinite;
}
@keyframes c-gota {
  0%   { transform: translateY(72px) scale(.2);  opacity: 0; }
  12%  { transform: translateY(0)    scale(1);   opacity: 1; }
  30%  { transform: translateY(0)    scale(1.18, .88); }
  50%  { transform: translateY(0)    scale(1.1, .95); }
  62%  { transform: translateY(0)    scale(1);   opacity: 1; }
  88%  { transform: translateY(64px) scale(.3);  opacity: 1; }
  92%  { transform: translateY(72px) scale(.15); opacity: 0; }
  100% { transform: translateY(72px) scale(.2);  opacity: 0; }
}

/* El arco tenue aparece con la gota y se desvanece al entrar */
.cargando-svg .cola {
  animation: c-cola 3.6s ease-in-out infinite;
}
@keyframes c-cola {
  0%, 8%  { opacity: 0; }
  25%     { opacity: 1; }
  60%     { opacity: 1; }
  85%, 100% { opacity: 0; }
}

/* El grano pulsa cuando absorbe la gota */
.cargando-svg .grano {
  animation: c-grano 3.6s ease-in-out infinite;
}
@keyframes c-grano {
  0%, 82% { transform: scale(1)    rotate(0deg); }
  91%     { transform: scale(1.12) rotate(-5deg); }
  96%     { transform: scale(.97)  rotate(2deg); }
  100%    { transform: scale(1)    rotate(0deg); }
}

/* Onda que se expande al fundirse */
.cargando-svg .onda {
  animation: c-onda 3.6s ease-out infinite;
  opacity: 0;
}
@keyframes c-onda {
  0%, 88% { transform: scale(.8);  opacity: 0; }
  90%     { transform: scale(.9);  opacity: .5; }
  100%    { transform: scale(1.7); opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .cargando-svg .orbita,
  .cargando-svg .gota,
  .cargando-svg .cola,
  .cargando-svg .grano,
  .cargando-svg .onda { animation: none; }
  .cargando-svg .gota { opacity: 1; }
}
`;

export default function Cargando({ pantalla = false, texto = 'Cargando' }: { pantalla?: boolean; texto?: string }) {
  return (
    <div className={`cargando ${pantalla ? 'cargando-pantalla' : ''}`} role="status" aria-live="polite">
      <style>{ESTILOS}</style>
      <svg className="cargando-svg" viewBox="0 0 200 200" width={pantalla ? 170 : 96} height={pantalla ? 170 : 96} aria-hidden="true">
        {/* Onda al fundirse (detrás del grano) */}
        <circle className="onda" cx="100" cy="100" r="46" fill="none" stroke="#6f4e37" strokeWidth="3" />

        {/* Órbita: gira entera, llevando el arco y la gota */}
        <g className="orbita">
          <g className="cola">
            <circle transform="rotate(-209 100 100)" cx="100" cy="100" r="72" fill="none" stroke="#6f4e37" strokeOpacity=".22" strokeWidth="3" strokeLinecap="round" strokeDasharray="150 303" />
          </g>
          {/* Gota (la punta queda atrás, como si la lanzaran en círculo) */}
          <g className="gota">
            <g transform="rotate(-90 100 28)">
              <path d="M100 12 C100 12 87 28 87 38 a13 13 0 0 0 26 0 C113 28 100 12 100 12Z" fill="#6f4e37" />
              <ellipse cx="95.5" cy="37" rx="3" ry="4.5" fill="#fff" fillOpacity=".45" />
            </g>
          </g>
        </g>

        {/* Grano de café */}
        <g className="grano">
          <g transform="rotate(28 100 100)">
            <ellipse cx="100" cy="100" rx="33" ry="46" fill="#5a3422" />
            <ellipse cx="100" cy="100" rx="33" ry="46" fill="none" stroke="#7a4a31" strokeWidth="2" strokeOpacity=".6" />
            <path d="M101 56 C84 82 116 118 99 144" fill="none" stroke="#f6ede1" strokeWidth="5" strokeLinecap="round" />
          </g>
        </g>
      </svg>
      <span className="cargando-texto">{texto}<i>.</i><i>.</i><i>.</i></span>
    </div>
  );
}
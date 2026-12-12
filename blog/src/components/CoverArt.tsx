import Image from 'next/image';
import type { ReactNode } from 'react';

import type { CoverSpec } from '@/lib/cover';

type Props = {
  cover: CoverSpec;
  /** Imagen de portada real; si no hay, se dibuja el arte geométrico. */
  image?: string | null;
  /** Vacío (por defecto) si la portada es decorativa, como en las tarjetas que ya llevan el título al lado. */
  alt?: string;
  /** Solo la imagen que es el LCP de la página: se carga sin esperar y con prioridad alta. */
  priority?: boolean;
  /** `sizes` de la imagen optimizada (portadas locales), según el ancho que ocupa en el layout. */
  sizes?: string;
};

/* Arte geométrico por tipo, portado del prototipo (components.jsx > CoverArt). */
export function CoverArt({ cover, image, alt = '', priority = false, sizes = '(min-width: 1000px) 33vw, (min-width: 720px) 50vw, 100vw' }: Props) {
  const palette = cover.palette;
  const onDark = palette === 'dark' || palette === 'blue';
  const stroke = onDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,15,18,0.12)';
  const accent = onDark ? '#dee9ff' : '#407bff';
  const fill1 = onDark ? '#1b4ebf' : '#407bff';
  const fill2 = onDark ? '#407bff' : '#1b4ebf';
  const ink = onDark ? '#fff' : '#0f0f12';
  const inkInverse = onDark ? '#0f0f12' : '#fff';

  const svg = (children: ReactNode) => (
    <svg className="cover__art" viewBox="0 0 600 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {children}
    </svg>
  );

  const arts: Record<string, ReactNode> = {
    'geometric-w': svg(
      <>
        <g stroke={stroke} strokeWidth="1">
          <line x1="0" y1="120" x2="600" y2="120" />
          <line x1="0" y1="240" x2="600" y2="240" />
          <line x1="0" y1="360" x2="600" y2="360" />
          <line x1="150" y1="0" x2="150" y2="480" />
          <line x1="300" y1="0" x2="300" y2="480" />
          <line x1="450" y1="0" x2="450" y2="480" />
        </g>
        <polygon points="120,360 220,140 280,260" fill="#9bbcff" opacity="0.85" />
        <polygon points="220,140 280,260 340,140" fill={accent} />
        <polygon points="280,260 340,140 400,360" fill={fill2} />
        <polygon points="340,140 400,360 460,170" fill={fill1} />
        <polygon points="400,360 460,170 520,360" fill={onDark ? '#0c2b6e' : '#1b4ebf'} />
        <line x1="100" y1="362" x2="540" y2="362" stroke={ink} strokeWidth="1" />
      </>,
    ),
    lock: svg(
      <>
        <g stroke={stroke} strokeWidth="1">
          {Array.from({ length: 12 }, (_, i) => (
            <line key={i} x1="0" y1={40 * i} x2="600" y2={40 * i} />
          ))}
        </g>
        <rect x="220" y="200" width="160" height="180" fill={ink} />
        <rect x="250" y="240" width="100" height="100" fill={accent} />
        <path d="M260 200 v-40 a40 40 0 0 1 80 0 v40" fill="none" stroke={ink} strokeWidth="6" />
        <circle cx="300" cy="290" r="10" fill={inkInverse} />
        <line x1="300" y1="290" x2="300" y2="320" stroke={inkInverse} strokeWidth="4" />
      </>,
    ),
    grid: svg(
      <>
        <g stroke={stroke} strokeWidth="1" fill="none">
          {Array.from({ length: 10 }, (_, i) => (
            <rect
              key={i}
              x={60 + i * 40}
              y={60 + i * 30}
              width={Math.max(0, 480 - i * 80)}
              height={Math.max(0, 360 - i * 60)}
            />
          ))}
        </g>
        <rect x="240" y="200" width="120" height="80" fill={accent} />
        <rect x="380" y="240" width="80" height="80" fill={fill1} opacity="0.7" />
        <rect x="140" y="280" width="80" height="60" fill={fill2} opacity="0.5" />
      </>,
    ),
    chart: svg(
      <>
        <g stroke={stroke} strokeWidth="1">
          {Array.from({ length: 6 }, (_, i) => (
            <line key={i} x1="40" y1={80 + i * 60} x2="560" y2={80 + i * 60} />
          ))}
        </g>
        <polyline
          fill="none"
          stroke={accent}
          strokeWidth="2"
          points="40,360 100,300 160,340 220,220 280,260 340,160 400,200 460,100 520,140 560,60"
        />
        <polygon
          fill={onDark ? 'rgba(222,233,255,0.15)' : 'rgba(64,123,255,0.10)'}
          points="40,360 100,300 160,340 220,220 280,260 340,160 400,200 460,100 520,140 560,60 560,440 40,440"
        />
        {[
          [100, 300],
          [220, 220],
          [340, 160],
          [460, 100],
          [560, 60],
        ].map((p, i) => (
          <rect key={i} x={p[0] - 4} y={p[1] - 4} width="8" height="8" fill={ink} />
        ))}
      </>,
    ),
    horizon: svg(
      <>
        <rect x="0" y="0" width="600" height="320" fill={onDark ? '#0c2b6e' : '#e5edff'} />
        <circle cx="450" cy="160" r="60" fill={accent} />
        <polygon points="0,320 180,200 320,300 460,180 600,300 600,480 0,480" fill="#0f0f12" />
        <polygon points="0,360 200,280 380,350 600,260 600,480 0,480" fill="#1b1f28" />
      </>,
    ),
    schema: svg(
      <>
        <g stroke={stroke} strokeWidth="1">
          {Array.from({ length: 15 }, (_, i) => (
            <line key={i} x1="0" y1={32 * i} x2="600" y2={32 * i} />
          ))}
        </g>
        <g fill="none" stroke={ink} strokeWidth="1.5">
          <rect x="80" y="120" width="160" height="100" />
          <rect x="360" y="120" width="160" height="100" />
          <rect x="220" y="280" width="160" height="100" />
        </g>
        <g fill="none" stroke={accent} strokeWidth="2" strokeDasharray="4 4">
          <path d="M240 170 L360 170" />
          <path d="M160 220 L300 280" />
          <path d="M440 220 L380 280" />
        </g>
        <g fontFamily="ui-monospace, monospace" fontSize="11" fill={onDark ? '#a1a5ad' : '#5b5f66'}>
          <text x="92" y="142">users</text>
          <text x="372" y="142">accounts</text>
          <text x="232" y="302">sessions</text>
        </g>
      </>,
    ),
    key: svg(
      <>
        <g stroke={stroke} strokeWidth="1">
          {Array.from({ length: 10 }, (_, i) => (
            <line key={i} x1={60 * i} y1="0" x2={60 * i} y2="480" />
          ))}
        </g>
        <g fill="none" stroke={ink} strokeWidth="6">
          <circle cx="200" cy="240" r="70" />
          <line x1="270" y1="240" x2="500" y2="240" />
          <line x1="460" y1="240" x2="460" y2="290" />
          <line x1="420" y1="240" x2="420" y2="270" />
        </g>
        <circle cx="200" cy="240" r="22" fill={accent} />
      </>,
    ),
    wave: svg(
      <>
        {Array.from({ length: 7 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${100 + i * 50} Q150 ${60 + i * 50},300 ${100 + i * 50} T600 ${100 + i * 50}`}
            fill="none"
            stroke={i === 3 ? accent : stroke}
            strokeWidth={i === 3 ? 2 : 1}
          />
        ))}
      </>,
    ),
    support: svg(
      <>
        <g stroke={stroke} strokeWidth="1">
          {Array.from({ length: 12 }, (_, i) => (
            <line key={i} x1="0" y1={40 * i} x2="600" y2={40 * i} />
          ))}
        </g>
        <rect x="140" y="160" width="220" height="140" fill={ink} />
        <rect x="240" y="220" width="220" height="140" fill={accent} />
        <polygon points="240,300 260,300 250,320" fill={accent} />
        <polygon points="350,160 370,160 360,140" fill={ink} />
      </>,
    ),
    branches: svg(
      <>
        <g fill="none" stroke={accent} strokeWidth="2">
          <line x1="120" y1="80" x2="120" y2="400" />
          <path d="M120 180 Q200 180 200 240 L200 400" />
          <path d="M120 280 Q280 280 280 340 L280 400" />
          <path d="M120 130 Q360 130 360 200 L360 400" />
        </g>
        {[
          [120, 80],
          [120, 180],
          [120, 280],
          [120, 400],
          [200, 240],
          [200, 400],
          [280, 340],
          [280, 400],
          [360, 200],
          [360, 400],
        ].map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r="8" fill={ink} stroke={accent} strokeWidth="2" />
        ))}
      </>,
    ),
    doc: svg(
      <>
        <rect x="160" y="80" width="280" height="360" fill="#fff" stroke={ink} />
        <g stroke="#0f0f12" strokeWidth="1">
          {Array.from({ length: 10 }, (_, i) => (
            <line key={i} x1="200" y1={140 + i * 28} x2={380 - (i % 3) * 40} y2={140 + i * 28} />
          ))}
        </g>
        <rect x="200" y="120" width="120" height="8" fill={accent} />
      </>,
    ),
    shield: svg(
      <>
        <g stroke={stroke} strokeWidth="1">
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="0" y1={60 * i} x2="600" y2={60 * i} />
          ))}
        </g>
        <path
          d="M300 80 L460 140 V260 Q460 360 300 420 Q140 360 140 260 V140 Z"
          fill={accent}
          stroke={ink}
          strokeWidth="2"
        />
        <path
          d="M240 240 L290 290 L370 200"
          fill="none"
          stroke={inkInverse}
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>,
    ),
  };

  return (
    <div className={`cover cover--${palette}${image ? ' cover--image' : ''}`}>
      <div className="cover__layer">
        {image ? (
          image.startsWith('/') && !image.startsWith('//') ? (
            // Portadas locales (public/images): next/image las sirve redimensionadas y en WebP/AVIF.
            <Image className="cover__img" src={image} alt={alt} fill sizes={sizes} priority={priority} />
          ) : (
            // Portadas subidas por autores: dominio arbitrario y tamaño
            // desconocido, next/image necesitaría ambos.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="cover__img"
              src={image}
              alt={alt}
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
              decoding="async"
            />
          )
        ) : (
          (arts[cover.kind] ?? arts['geometric-w'])
        )}
      </div>
    </div>
  );
}

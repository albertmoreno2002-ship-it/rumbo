import type { SVGProps } from 'react';

/** Ilustraciones dibujadas a línea (propias). Usan currentColor y el rosa del tema. */
type A = SVGProps<SVGSVGElement> & { size?: number };

const base = (size: number, rest: SVGProps<SVGSVGElement>) => ({
  width: size,
  height: size * 0.85,
  viewBox: '0 0 120 100',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.600,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...rest,
});

export function Mountains({ size = 160, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <circle cx="92" cy="24" r="10" fill="var(--pink)" stroke="currentColor" />
      <path d="M6 86 40 30l18 28 14-18 30 46z" fill="var(--paper-2)" />
      <path d="m40 30-9 14 6 4 5-5 6 6M72 40l-7 11 5 3 4-4" />
      <path d="M2 86h116" />
      <path d="M14 94h28M60 94h44" strokeDasharray="2 7" />
    </svg>
  );
}

export function Cherries({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M44 56c4-22 14-34 30-40M80 58c-2-20-4-32-6-42" />
      <path d="M74 16c10-8 22-6 30 2-10 6-22 6-30-2z" fill="var(--forest-2)" />
      <circle cx="40" cy="70" r="16" fill="var(--pink)" />
      <circle cx="82" cy="72" r="16" fill="var(--pink)" />
      <path d="M33 66c1-4 4-6 7-6M75 68c1-4 4-6 7-6" strokeWidth="2" />
    </svg>
  );
}

export function Lemon({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M18 54c0-18 20-30 42-30s42 12 42 30-20 28-42 28S18 72 18 54z" fill="#ffe27a" />
      <path d="M14 52c-4 0-6 3-5 6M106 56c4 0 6-3 5-6" />
      <path d="M60 24c2-10 10-16 20-14-2 8-10 14-20 14z" fill="var(--forest-2)" />
      <path d="M38 48c4-6 10-9 16-9" strokeWidth="2" />
    </svg>
  );
}

export function Sun({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <circle cx="60" cy="50" r="20" fill="var(--pink)" />
      <path d="M60 14v10M60 76v10M24 50h10M86 50h10M34 24l7 7M79 69l7 7M34 76l7-7M79 31l7-7" />
    </svg>
  );
}

export function Moon({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M78 18a34 34 0 1 0 22 56A38 38 0 0 1 78 18z" fill="#ffe27a" />
      <path d="M22 22l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM100 30l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z" fill="var(--pink)" />
    </svg>
  );
}

export function Sprout({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M60 88V46" />
      <path d="M60 52C60 36 46 28 30 30c0 16 12 24 30 22z" fill="var(--forest-2)" />
      <path d="M60 44c0-14 12-22 28-20 0 14-12 22-28 20z" fill="#9fd6a6" />
      <path d="M36 88h48M44 94h32" />
    </svg>
  );
}

export function CameraArt({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M18 34h20l6-10h32l6 10h20v50H18z" fill="var(--paper-2)" />
      <circle cx="60" cy="58" r="17" />
      <circle cx="60" cy="58" r="8" fill="var(--pink)" />
      <path d="M28 44h8" />
    </svg>
  );
}

export function Mug({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M24 36h52v34a14 14 0 0 1-14 14H38a14 14 0 0 1-14-14z" fill="var(--paper-2)" />
      <path d="M76 44h8a10 10 0 0 1 0 20h-8" />
      <path d="M40 12c-4 6 4 8 0 14M54 12c-4 6 4 8 0 14" stroke="var(--pink)" />
    </svg>
  );
}

export const ART = { mountains: Mountains, cherries: Cherries, lemon: Lemon, sun: Sun, moon: Moon, sprout: Sprout, camera: CameraArt, mug: Mug };

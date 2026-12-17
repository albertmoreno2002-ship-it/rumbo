import type { SVGProps } from 'react';

/** Ilustraciones dibujadas a línea (propias). Usan currentColor y el color de acento del tema. */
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
      <circle cx="92" cy="24" r="10" fill="var(--accent)" stroke="currentColor" />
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
      <circle cx="40" cy="70" r="16" fill="var(--accent)" />
      <circle cx="82" cy="72" r="16" fill="var(--accent)" />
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
      <circle cx="60" cy="50" r="20" fill="var(--accent)" />
      <path d="M60 14v10M60 76v10M24 50h10M86 50h10M34 24l7 7M79 69l7 7M34 76l7-7M79 31l7-7" />
    </svg>
  );
}

export function Moon({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M78 18a34 34 0 1 0 22 56A38 38 0 0 1 78 18z" fill="#ffe27a" />
      <path d="M22 22l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM100 30l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z" fill="var(--accent)" />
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
      <circle cx="60" cy="58" r="8" fill="var(--accent)" />
      <path d="M28 44h8" />
    </svg>
  );
}

export function Mug({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M24 36h52v34a14 14 0 0 1-14 14H38a14 14 0 0 1-14-14z" fill="var(--paper-2)" />
      <path d="M76 44h8a10 10 0 0 1 0 20h-8" />
      <path d="M40 12c-4 6 4 8 0 14M54 12c-4 6 4 8 0 14" stroke="var(--accent)" />
    </svg>
  );
}

export function Pizza({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M18 30Q60 8 102 30L60 90z" fill="#ffd27a" />
      <path d="M18 30Q60 8 102 30" strokeWidth="7" />
      <circle cx="52" cy="44" r="6.500" fill="var(--accent)" />
      <circle cx="73" cy="40" r="5.500" fill="var(--accent)" />
      <circle cx="61" cy="63" r="5.500" fill="var(--accent)" />
      <path d="M44 32v.1M86 33v.1M67 52v.1" strokeWidth="4" />
    </svg>
  );
}

export function Plane({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M12 54 108 16 82 86 58 62z" fill="var(--paper-2)" />
      <path d="M108 16 58 62 56 86 68 70" />
      <path d="M12 84q22-2 34-16" strokeDasharray="2 7" />
      <circle cx="22" cy="22" r="7" fill="var(--accent)" />
    </svg>
  );
}

export function Eiffel({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M60 6V16M60 16 49 46 40 90M60 16 71 46 80 90M52 34H68M47 52H73M34 90H86" />
      <path d="M44 72Q60 50 76 72" />
      <path d="M52 34 47 52M68 34 73 52" />
      <circle cx="96" cy="20" r="8" fill="var(--accent)" />
    </svg>
  );
}

export function House({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M26 48V88H94V48" fill="var(--paper-2)" />
      <path d="M14 54 60 16 106 54" />
      <path d="M82 28V16h10v22" />
      <path d="M50 88V62H70V88" fill="var(--accent)" />
      <rect x="30" y="56" width="14" height="14" rx="2" fill="#ffe27a" />
      <rect x="76" y="56" width="12" height="12" rx="2" fill="#ffe27a" />
    </svg>
  );
}

export function Car({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M10 70V62Q10 56 19 54L32 36H72L88 54Q110 56 110 66V70z" fill="var(--accent)" />
      <path d="M36 40 28 54H58V40zM62 40V54H84L72 40z" fill="var(--paper-2)" />
      <circle cx="34" cy="72" r="10" fill="var(--paper-3)" />
      <circle cx="88" cy="72" r="10" fill="var(--paper-3)" />
      <path d="M10 62H16M104 62H110" />
    </svg>
  );
}

export function Coins({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <circle cx="60" cy="34" r="22" fill="#ffe27a" />
      <circle cx="60" cy="34" r="14" />
      <path d="M60 27v14M55 31q5-4 10 0M55 38q5 4 10 0" strokeWidth="2" />
      <ellipse cx="60" cy="66" rx="30" ry="9" fill="#ffe27a" />
      <path d="M30 66v10a30 9 0 0 0 60 0V66M30 76v10a30 9 0 0 0 60 0V76" />
    </svg>
  );
}

export function Speech({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M14 14Q14 8 20 8H72Q80 8 80 16V36Q80 44 72 44H40L26 56V44H22Q14 44 14 36z" fill="var(--paper-2)" />
      <path d="M26 20H66M26 30H52" />
      <path d="M62 52H98Q108 52 108 62V72Q108 82 98 82H94V92L82 82H62Q52 82 52 72V62Q52 52 62 52z" fill="var(--accent)" />
      <path d="M66 62H94M66 72H84" />
    </svg>
  );
}

export function Bulb({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M60 10a26 26 0 0 0-14 48v10h28V58A26 26 0 0 0 60 10z" fill="#ffe27a" />
      <path d="M48 78h24M52 88h16M54 40q6-8 14 0" />
      <path d="M14 30l9 4M106 30l-9 4M22 8l6 6M98 8l-6 6" stroke="var(--accent)" />
    </svg>
  );
}

export function Briefcase({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M46 34V22H74V34" />
      <rect x="16" y="34" width="88" height="54" rx="8" fill="var(--paper-2)" />
      <path d="M16 56H104" />
      <rect x="53" y="50" width="14" height="12" rx="2" fill="var(--accent)" />
    </svg>
  );
}

export function Megaphone({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M16 40H38L86 18V82L38 60H16z" fill="var(--accent)" />
      <path d="M28 60 34 84H46L42 62" fill="var(--paper-2)" />
      <path d="M95 36Q105 50 95 64M101 26Q117 50 101 74" />
    </svg>
  );
}

export function Dumbbell({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M42 50H78" strokeWidth="7" />
      <rect x="28" y="26" width="14" height="48" rx="5" fill="var(--accent)" />
      <rect x="78" y="26" width="14" height="48" rx="5" fill="var(--accent)" />
      <rect x="14" y="34" width="14" height="32" rx="5" fill="var(--paper-2)" />
      <rect x="92" y="34" width="14" height="32" rx="5" fill="var(--paper-2)" />
      <path d="M8 44v12M112 44v12" />
    </svg>
  );
}

export function Sneaker({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M12 70V42L34 38Q44 54 62 54L84 50Q106 52 108 68V76H12z" fill="var(--paper-2)" />
      <path d="M12 76H108" strokeWidth="5" />
      <path d="M38 42l6 6M48 45l6 6" />
      <path d="M26 66Q56 56 92 64" stroke="var(--accent)" strokeWidth="4" />
      <path d="M96 24l8-6M104 36l10-3" strokeDasharray="1 6" />
    </svg>
  );
}

export function Clapper({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M12 30 104 12 108 28 16 46z" fill="var(--paper-3)" />
      <path d="M34 26 28 43M56 22 50 39M78 17 72 34" />
      <rect x="14" y="46" width="92" height="44" rx="4" fill="var(--paper-2)" />
      <path d="M52 56 74 68 52 80z" fill="var(--accent)" />
    </svg>
  );
}

export function Book({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <path d="M60 24Q38 14 14 22V80Q38 72 60 84Q82 72 106 80V22Q82 14 60 24zM60 24V84" fill="var(--paper-2)" />
      <path d="M24 36Q38 32 50 38M24 48Q38 44 50 50M70 38Q82 32 96 36M70 50Q82 44 96 48" strokeWidth="2" />
      <path d="M84 14V34L90 28 96 34V17" fill="var(--accent)" />
    </svg>
  );
}

export function Calendar({ size = 120, ...r }: A) {
  return (
    <svg {...base(size, r)}>
      <rect x="16" y="20" width="88" height="68" rx="9" fill="var(--paper-2)" />
      <path d="M16 40H104M38 12V28M82 12V28" />
      <path d="M42 66 55 78 80 54" stroke="var(--accent)" strokeWidth="5" />
    </svg>
  );
}

export const ART = {
  mountains: Mountains, cherries: Cherries, lemon: Lemon, sun: Sun, moon: Moon, sprout: Sprout, camera: CameraArt, mug: Mug,
  pizza: Pizza, plane: Plane, eiffel: Eiffel, house: House, car: Car, coins: Coins, speech: Speech, bulb: Bulb,
  briefcase: Briefcase, megaphone: Megaphone, dumbbell: Dumbbell, sneaker: Sneaker, clapper: Clapper, book: Book, calendar: Calendar,
} as const;
export type ArtKey = keyof typeof ART;

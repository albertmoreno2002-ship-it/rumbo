import type { Priority } from '../lib/types';
import { ART } from './Art';
import type { ThemeArt } from '../lib/artFor';
import s from './artbadge.module.css';

/** Dibujo del tema sobre un fondo del color de la importancia. */
export function ArtBadge({ art, imp, size = 64 }: { art: ThemeArt; imp: Priority; size?: number }) {
  const Art = ART[art];
  return (
    <span className={s.badge} data-imp={imp} style={{ width: size, height: size }} aria-hidden="true">
      <Art size={size * 0.9} />
    </span>
  );
}

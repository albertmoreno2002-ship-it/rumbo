// Genera los iconos PNG de la PWA desde un SVG propio (montañas + sol rojo-naranja).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const BG = '#f6efdf', INK = '#1d3b2a', PINK = '#ff3d12';

// Dibujo en un lienzo de 512; `scale` lo reduce hacia el centro (zona segura de iconos "maskable").
const art = (scale) => `
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)" stroke="${INK}" stroke-width="16" stroke-linejoin="round" stroke-linecap="round">
    <circle cx="372" cy="146" r="44" fill="${PINK}"/>
    <path d="M70 388 205 172l70 108 48-70 119 178z" fill="#fcf8ee"/>
    <path d="M205 172 168 232l22 14 20-20 22 22" fill="none"/>
    <path d="M52 410h408" fill="none"/>
  </g>`;

const svg = (scale, rounded) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ''} fill="${BG}"/>${art(scale)}</svg>`;

mkdirSync('public', { recursive: true });
const jobs = [
  ['public/icon-512.png', svg(0.9, true), 512],
  ['public/icon-192.png', svg(0.9, true), 192],
  ['public/icon-maskable-512.png', svg(0.68, false), 512], // a sangre, arte dentro del 80 % central
  ['public/apple-touch-icon.png', svg(0.78, false), 180],   // iOS aplica sus propias esquinas
];
for (const [file, s, size] of jobs) {
  await sharp(Buffer.from(s)).resize(size, size).png().toFile(file);
  console.log('✓', file);
}

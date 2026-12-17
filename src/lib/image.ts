// Compresión de la imagen del tablero: JPEG de unos 300 KB como máximo, todo en el navegador (sin Firebase Storage).

export const BOARD_MAX_BYTES = 300 * 1024;
export const BOARD_MAX_DIM = 1600;

/** Reduce (nunca amplía) manteniendo la proporción para que el lado mayor no pase de `max`. */
export function fitSize(w: number, h: number, max = BOARD_MAX_DIM): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

export type Encoder = (quality: number, scale: number) => Promise<{ bytes: number; dataUrl: string }>;

/**
 * Busca la mejor calidad que cabe en `maxBytes`: baja la calidad y, si hace falta, el tamaño.
 * `encode` hace el trabajo real (en el navegador usa un canvas); así se puede probar sin navegador.
 */
export async function shrinkToFit(encode: Encoder, maxBytes = BOARD_MAX_BYTES): Promise<{ bytes: number; dataUrl: string; quality: number; scale: number } | null> {
  const scales = [1, 0.85, 0.7, 0.55, 0.4];
  const qualities = [0.86, 0.78, 0.7, 0.62, 0.54, 0.46];
  for (const scale of scales) {
    for (const quality of qualities) {
      const r = await encode(quality, scale);
      if (r.bytes <= maxBytes) return { ...r, quality, scale };
    }
  }
  return null;
}

/** Tamaño en bytes de un data URL base64. */
export const dataUrlBytes = (dataUrl: string): number => {
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);
};

export interface BoardImage {
  dataUrl: string;
  bytes: number;
  width: number;
  height: number;
  /** Cuándo se subió. */
  at: number;
}

/** Lee un archivo de imagen y lo deja en JPEG de ≤ ~300 KB. Lanza un Error en español si no puede. */
export async function compressImageFile(file: File, maxBytes = BOARD_MAX_BYTES): Promise<BoardImage> {
  if (!file.type.startsWith('image/')) throw new Error('Ese archivo no es una imagen.');
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('No pude leer esa imagen. Prueba con una JPG o PNG.'); });
  const base = fitSize(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  const encode: Encoder = async (quality, scale) => {
    const w = Math.max(1, Math.round(base.w * scale));
    const h = Math.max(1, Math.round(base.h * scale));
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff'; // los PNG transparentes quedan sobre blanco
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    return { dataUrl, bytes: dataUrlBytes(dataUrl) };
  };
  const best = await shrinkToFit(encode, maxBytes);
  bitmap.close();
  if (!best) throw new Error('No consigo reducir tanto esa imagen. Prueba con otra más sencilla.');
  const w = Math.max(1, Math.round(base.w * best.scale));
  const h = Math.max(1, Math.round(base.h * best.scale));
  return { dataUrl: best.dataUrl, bytes: best.bytes, width: w, height: h, at: Date.now() };
}

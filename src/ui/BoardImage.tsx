import { useRef, useState } from 'react';
import { useGoals, useSetting } from '../db/hooks';
import { setSetting } from '../db/repo';
import { boardText } from '../lib/boardText';
import { compressImageFile, type BoardImage as BoardImageData } from '../lib/image';
import { Button, ErrorText, Row } from './kit';
import { Icon } from './Icons';
import s from './boardimage.module.css';

/** Una imagen por año de tablero. */
export const boardKey = (year: string) => `boardImage:${year}`;

/** La imagen del tablero, grande y arriba. Si no hay imagen no se muestra nada (ni un hueco). */
export function BoardPicture({ year }: { year: string }) {
  const img = useSetting<BoardImageData | null>(boardKey(year), null);
  if (!img?.dataUrl) return null;
  return (
    <figure className={s.figure}>
      <img src={img.dataUrl} width={img.width} height={img.height} alt={`Imagen de mi tablero ${year}`} className={s.img} />
    </figure>
  );
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) throw new Error('No pude copiar. Mantén pulsado el texto de abajo para copiarlo a mano.');
  }
}

/** Botones del tablero: copiar el texto de las metas y subir (o cambiar o quitar) la imagen. */
export function BoardTools({ year }: { year: string }) {
  const goals = useGoals();
  const img = useSetting<BoardImageData | null>(boardKey(year), null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);

  async function copy() {
    setError(''); setMsg('');
    const t = boardText(goals, year);
    setText(t);
    try { await copyText(t); setMsg('Copiado. Pégalo en ChatGPT, Midjourney u otra herramienta.'); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }
  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(''); setMsg('');
    try {
      const data = await compressImageFile(file);
      await setSetting(boardKey(year), data);
      setMsg(`Imagen guardada (${Math.round(data.bytes / 1024)} KB).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <section className={s.tools} aria-label="Tablero con imagen">
      <Row>
        <Button size="small" onClick={() => void copy()}><Icon name="list" size={16} /> Copiar metas {year}</Button>
        <Button size="small" onClick={() => input.current?.click()}><Icon name="upload" size={16} /> {img?.dataUrl ? 'Cambiar imagen del tablero' : 'Subir imagen del tablero'}</Button>
        {img?.dataUrl && <Button size="small" variant="ghost" onClick={() => void setSetting(boardKey(year), null).then(() => setMsg('Imagen quitada.'))}>Quitar imagen</Button>}
      </Row>
      <input ref={input} type="file" accept="image/*" hidden aria-label="Elegir la imagen del tablero" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
      {msg && <p className={s.ok} role="status">{msg}</p>}
      <ErrorText>{error}</ErrorText>
      {error && text && <textarea className={s.fallback} readOnly value={text} aria-label="Texto de las metas" onFocus={(e) => e.currentTarget.select()} />}
    </section>
  );
}

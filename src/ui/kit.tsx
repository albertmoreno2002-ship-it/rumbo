import { useEffect, useId, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type Ref, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { motion } from 'framer-motion';
import s from './kit.module.css';
import { Icon } from './Icons';
import { CATEGORY_META } from '../lib/categories';
import type { Category, Priority } from '../lib/types';
import { PRIORITIES, PRIORITY_META } from '../lib/priority';
import { HOURS, minuteOptions, pct, splitTime } from '../lib/format';

const cx = (...a: Array<string | false | undefined | null>) => a.filter(Boolean).join(' ');

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'accent' | 'forest' | 'ghost' | 'danger' | 'plain';
  size?: 'small' | 'big';
  block?: boolean;
};
export function Button({ variant = 'plain', size, block, className, type = 'button', ...rest }: BtnProps) {
  return (
    <button
      type={type}
      className={cx(s.btn, variant !== 'plain' && s[variant], size && s[size], block && s.block, className)}
      {...rest}
    />
  );
}

export function Chip({ children, color, on, onClick, title }: { children: ReactNode; color?: string; on?: boolean; onClick?: () => void; title?: string }) {
  const style = color ? ({ '--c': color } as CSSProperties) : undefined;
  if (onClick) {
    return (
      <button type="button" className={cx(s.chip, s.chipBtn, on && s.chipOn)} style={style} onClick={onClick} aria-pressed={on} title={title}>
        {children}
      </button>
    );
  }
  return <span className={s.chip} style={style} title={title}>{children}</span>;
}

// El color queda reservado para la importancia: la categoría va en neutro.
export const CategoryChip = ({ category }: { category: Category }) => <Chip>{CATEGORY_META[category].label}</Chip>;

export function PriorityPicker({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <div className={s.row} role="radiogroup" aria-label="Importancia">
      {PRIORITIES.map((p) => (
        <button key={p} type="button" role="radio" aria-checked={value === p} data-imp={p} className={cx(s.impBtn, value === p && s.impOn)} onClick={() => onChange(p)} title={PRIORITY_META[p].hint}>
          <i /> {PRIORITY_META[p].label}
        </button>
      ))}
    </div>
  );
}

export function PriorityLegend() {
  return (
    <div className={s.legend} aria-label="Leyenda de importancia">
      {PRIORITIES.map((p) => <span key={p} data-imp={p}><i /> {PRIORITY_META[p].label}</span>)}
    </div>
  );
}

export function Card({ children, tight, className, style, imp, ...rest }: { children: ReactNode; tight?: boolean; className?: string; style?: CSSProperties; imp?: Priority } & React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(s.card, tight && s.cardTight, className)} style={style} data-imp={imp} {...rest}>{children}</div>;
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={s.track} role="progressbar" aria-valuenow={Math.round(v)} aria-valuetext={pct(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? 'Progreso'}>
      <motion.div
        className={cx(s.fill, v >= 100 && s.fillDone, v === 0 && s.fillZero)}
        initial={false}
        animate={{ width: `${v}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
      />
    </div>
  );
}

export function Field({ label, children, error }: { label: string; children: (id: string) => ReactNode; error?: string }) {
  const id = useId();
  return (
    <div className={s.field}>
      <label className={s.label} htmlFor={id}>{label}</label>
      {children(id)}
      {error && <div className={s.error} role="alert">{error}</div>}
    </div>
  );
}
export const Input = ({ ref, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) => <input ref={ref} className={cx(s.input, className)} {...p} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={s.textarea} {...p} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select className={s.select} {...p} />;
/** Hora de 24 horas con dos selectores (hora y minutos): se ve «22:00» en cualquier idioma del dispositivo. */
export function TimeSelect24({ id, value, onChange, label }: { id?: string; value: string; onChange: (v: string) => void; label: string }) {
  const { h, m } = splitTime(value);
  return (
    <div className={s.time} role="group" aria-label={`${label}: ${h}:${m}`}>
      <select id={id} className={s.select} value={h} aria-label="Hora" onChange={(e) => onChange(`${e.target.value}:${m}`)}>
        {HOURS.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <span className={s.colon} aria-hidden="true">:</span>
      <select className={s.select} value={m} aria-label="Minutos" onChange={(e) => onChange(`${h}:${e.target.value}`)}>
        {minuteOptions(m).map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
    </div>
  );
}

/** Fecha + hora de 24 horas. El valor es «AAAA-MM-DDTHH:MM», igual que un datetime-local. */
export function DateTimeField({ id, value, onChange, min, label }: { id?: string; value: string; onChange: (v: string) => void; min?: string; label: string }) {
  const [date = '', time = '09:00'] = value.split('T');
  return (
    <div className={s.dateTime}>
      <input id={id} className={s.input} type="date" lang="es" value={date} min={min?.split('T')[0]} aria-label="Fecha" onChange={(e) => e.target.value && onChange(`${e.target.value}T${time}`)} required />
      <TimeSelect24 value={time} label={label} onChange={(t) => onChange(`${date}T${t}`)} />
    </div>
  );
}
export const Row = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => <div className={s.row} style={style}>{children}</div>;
export const ErrorText = ({ children }: { children?: ReactNode }) => (children ? <div className={s.error} role="alert">{children}</div> : null);

export function IconButton({ icon, label, onClick, ...rest }: { icon: string; label: string; onClick?: () => void } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={s.iconBtn} aria-label={label} title={label} onClick={onClick} {...rest}>
      <Icon name={icon} size={20} />
    </button>
  );
}

/** Hoja inferior accesible: Esc y fondo cierran, bloquea el scroll del fondo. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode }) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  // Sin animación de salida: al cerrar, la hoja se desmonta en el acto (con AnimatePresence podía quedarse a medias
  // si el navegador pausaba las animaciones, dejando el diálogo visible con el texto anterior).
  if (!open) return null;
  return (
    <>
      <motion.div className={s.backdrop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} />
      <div className={s.sheetWrap}>
        <motion.div
          className={s.sheet}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        >
          <div className={s.grab} />
          <div className={s.sheetHead}>
            <h2 id={titleId}>{title}</h2>
            <IconButton icon="x" label="Cerrar" onClick={onClose} />
          </div>
          {children}
        </motion.div>
      </div>
    </>
  );
}

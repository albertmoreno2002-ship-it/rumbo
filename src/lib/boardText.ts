import { periodLabel } from './dates';
import type { Goal } from './types';

const HORIZON_ORDER = { year: 0, month: 1, week: 2, day: 3 } as const;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Una meta con su «por qué» y, si la tiene, cómo sabrá que la logró. */
const line = (g: Goal) => [g.title, g.why && `por qué: ${g.why}`, g.measure && `lo sabré cuando: ${g.measure}`].filter(Boolean).join(' — ');

/**
 * Texto con todas las metas del año (anuales, mensuales y semanales) listo para pegar en ChatGPT, Midjourney u otra herramienta.
 * Las mensuales y semanales cuelgan de su meta madre; las que no tienen madre van al final.
 */
export function boardText(goals: Goal[], year: string): string {
  const live = goals.filter((g) => !g.deleted && !g.parentId?.startsWith('__'));
  const byParent = new Map<string, Goal[]>();
  for (const g of live) if (g.parentId) byParent.set(g.parentId, [...(byParent.get(g.parentId) ?? []), g]);
  const kids = (id: string) => (byParent.get(id) ?? []).sort((a, b) => a.period.localeCompare(b.period) || a.order - b.order);
  const inYear = (g: Goal) => g.period.startsWith(year);

  const annual = live.filter((g) => g.horizon === 'year' && g.period === year).sort((a, b) => a.order - b.order);
  const out: string[] = [];
  const used = new Set<string>();
  annual.forEach((a, i) => {
    used.add(a.id);
    out.push(`${i + 1}. ${line(a)}`);
    for (const m of kids(a.id).filter((k) => k.horizon === 'month')) {
      used.add(m.id);
      out.push(`   • ${cap(periodLabel('month', m.period))}: ${line(m)}`);
      for (const w of kids(m.id).filter((k) => k.horizon === 'week')) {
        used.add(w.id);
        out.push(`      – ${cap(periodLabel('week', w.period))}: ${line(w)}`);
      }
    }
    // Semanales colgadas directamente de la anual.
    for (const w of kids(a.id).filter((k) => k.horizon === 'week')) { used.add(w.id); out.push(`   • ${cap(periodLabel('week', w.period))}: ${line(w)}`); }
  });
  const loose = live
    .filter((g) => !used.has(g.id) && (g.horizon === 'month' || g.horizon === 'week') && inYear(g))
    .sort((a, b) => HORIZON_ORDER[a.horizon] - HORIZON_ORDER[b.horizon] || a.period.localeCompare(b.period));
  if (loose.length) {
    out.push('', 'Otras metas del año:');
    for (const g of loose) out.push(`   • ${cap(periodLabel(g.horizon, g.period))}: ${line(g)}`);
  }

  if (annual.length === 0 && loose.length === 0) return `Aún no tengo metas para ${year}.`;
  return [
    `Mis metas para ${year} (de lo grande a lo pequeño: año → mes → semana):`,
    '',
    ...out,
    '',
    `Con estas metas, crea una imagen tipo tablero de visión (vision board) para ${year}: inspiradora, ordenada y con un símbolo claro por cada meta anual.`,
  ].join('\n');
}

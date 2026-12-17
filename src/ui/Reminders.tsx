import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import { classify, rescheduleCount } from '../lib/reminders';
import { reminderPriority } from '../lib/priority';
import { ArtBadge } from './ArtBadge';
import { artMatch } from '../lib/artFor';
import { relativeDue } from '../lib/format';
import type { Reminder } from '../lib/types';
import { completeReminderById } from '../db/repo';
import { useGoals, useNow } from '../db/hooks';
import { Chip } from './kit';
import { Icon } from './Icons';
import { useCelebrate } from './Celebrate';
import { useResolver } from './Resolver';
import s from './reminders.module.css';

const THRESHOLD = 96;

function ReminderCard({ r, now, goalTitle }: { r: Reminder; now: number; goalTitle?: string }) {
  const imp = reminderPriority(r, now);
  const resolver = useResolver();
  const celebrate = useCelebrate();
  const view = classify(r, now);
  const x = useMotionValue(0);
  const bgDone = useTransform(x, [0, THRESHOLD], [0, 1]);
  const bgMove = useTransform(x, [-THRESHOLD, 0], [1, 0]);
  const rc = rescheduleCount(r);

  async function complete() {
    const res = await completeReminderById(r.id);
    if (res.ok) celebrate({ points: r.points, label: 'Hecho' });
  }

  return (
    <motion.li
      className={s.item}
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 80, scale: 0.9, transition: { duration: 0.25 } }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
    >
      <motion.div className={`${s.bg} ${s.bgDone}`} data-label="Hecho" style={{ opacity: bgDone }} aria-hidden="true"><Icon name="check" size={22} strokeWidth={3} /></motion.div>
      <motion.div className={`${s.bg} ${s.bgMove}`} data-label="Reprogramar" style={{ opacity: bgMove }} aria-hidden="true"><Icon name="clock" size={22} /></motion.div>
      <motion.div
        className={`${s.card} ${view === 'overdue' ? s.overdue : ''}`}
        data-imp={imp}
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.55}
        onDragEnd={(_, info) => {
          if (info.offset.x > THRESHOLD) void complete();
          else if (info.offset.x < -THRESHOLD) resolver.open(r.id, 'reschedule');
        }}
      >
        <div className={s.head}>
          <ArtBadge art={artMatch(r.title) ?? (goalTitle ? artMatch(goalTitle) : null) ?? 'calendar'} imp={imp} size={44} />
          <h3 className={s.title}>{r.title}</h3>
          <span className={s.pts}>+{r.points}</span>
        </div>
        <div className={s.meta}>
          <span className={`${s.when} ${view === 'overdue' ? s.late : ''}`}><Icon name="clock" size={14} /> {relativeDue(r.dueAt, now)}</span>
          {goalTitle && <Chip title="Meta relacionada">↳ {goalTitle}</Chip>}
          {rc > 0 && <Chip color="#ffd96b" title="Veces reprogramado">Reprogramado {rc}×</Chip>}
        </div>
        <div className={s.actions}>
          <button type="button" className={`${s.act} ${s.actDone}`} onClick={() => void complete()} aria-label={`Marcar como hecho: ${r.title}`}><Icon name="check" size={18} strokeWidth={3} /> Hecho</button>
          <button type="button" className={s.act} onClick={() => resolver.open(r.id, 'reschedule')} aria-label={`Reprogramar: ${r.title}`}><Icon name="clock" size={18} /> Reprogramar</button>
          <button type="button" className={s.act} onClick={() => resolver.open(r.id, 'notdone')} aria-label={`Marcar como no hecho: ${r.title}`}><Icon name="x" size={18} /> No hecho</button>
        </div>
      </motion.div>
    </motion.li>
  );
}

/** Lista animada: los vencidos laten suavemente; deslizar → completar / reprogramar. */
export function ReminderList({ reminders, empty }: { reminders: Reminder[]; empty?: string }) {
  const now = useNow();
  const goals = useGoals();
  const titles = new Map(goals.map((g) => [g.id, g.title]));
  return (
    <ul className={s.list}>
      <AnimatePresence initial={false}>
        {reminders.map((r) => <ReminderCard key={r.id} r={r} now={now} goalTitle={r.goalId ? titles.get(r.goalId) : undefined} />)}
      </AnimatePresence>
      {reminders.length === 0 && empty && <li className={s.empty}>{empty}</li>}
    </ul>
  );
}

/** Separa los recordatorios abiertos en vencidos, de hoy y próximos. */
export function bucketReminders(all: Reminder[], now: number) {
  const open = all.filter((r) => r.status === 'open');
  const by = (v: ReturnType<typeof classify>) => open.filter((r) => classify(r, now) === v).sort((a, b) => a.dueAt - b.dueAt);
  return { overdue: by('overdue'), today: by('today'), upcoming: by('upcoming') };
}

/** Textos y regla del diálogo de confirmación al eliminar. */
export const DELETE_WARNING = 'Esto no se puede deshacer';

export interface ConfirmCopy { title: string; message: string; cancel: string; confirm: string }

/** Diálogo para eliminar una meta; `below` = cuántas metas cuelgan de ella (se eliminan también). */
export function deleteGoalConfirm(title: string, below: number): ConfirmCopy {
  const extra = below === 0 ? '' : below === 1 ? ' y la meta que cuelga de ella' : ` y las ${below} metas que cuelgan de ella`;
  return { title: '¿Eliminar esta meta?', message: `Se eliminará «${title}»${extra}. ${DELETE_WARNING}.`, cancel: 'Cancelar', confirm: 'Eliminar' };
}

/** Regla: nada se borra sin confirmación explícita. Devuelve true si la acción se ejecutó. */
export async function runIfConfirmed(confirmed: boolean, action: () => Promise<void> | void): Promise<boolean> {
  if (!confirmed) return false;
  await action();
  return true;
}

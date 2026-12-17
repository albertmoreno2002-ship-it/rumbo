import { useEffect } from 'react';
import { useSetting } from '../db/hooks';

export type ThemePref = 'light' | 'dark' | 'auto';

/** Modo claro por defecto; oscuro u «auto» (según el sistema) si el usuario lo elige. */
export function useApplyTheme() {
  const pref = useSetting<ThemePref>('theme', 'light');
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = pref === 'dark' || (pref === 'auto' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#151f19' : '#f6efdf');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [pref]);
}

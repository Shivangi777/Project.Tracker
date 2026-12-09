'use client';
import { useCallback, useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { IconButton } from './ui';

export type ThemePref = 'light' | 'dark' | 'system';
const KEY = 'gt-theme';

/** Runs before first paint (inlined in <head>) so there is no white flash. The login page always stays light. */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem('${KEY}')||'system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d&&location.pathname.indexOf('/login')!==0)document.documentElement.classList.add('dark')}catch(e){}})()`;

function read(): ThemePref {
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; }
}
function apply(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>('system');
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const p = read(); setPref(p); apply(p); setDark(document.documentElement.classList.contains('dark'));
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if (read() === 'system') { apply('system'); setDark(mq.matches); } };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const set = useCallback((p: ThemePref) => {
    try { localStorage.setItem(KEY, p); } catch { /* storage unavailable */ }
    setPref(p); apply(p); setDark(document.documentElement.classList.contains('dark'));
  }, []);
  return { pref, dark, set, toggle: () => set(document.documentElement.classList.contains('dark') ? 'light' : 'dark') };
}

/** Sun / moon button for the top bar: one click switches light ↔ dark. */
export function ThemeButton({ theme }: { theme: ReturnType<typeof useTheme> }) {
  return (
    <IconButton onClick={theme.toggle} aria-label={theme.dark ? 'Switch to light mode' : 'Switch to dark mode'} title={theme.dark ? 'Light mode' : 'Dark mode'} className="h-9 w-9">
      {theme.dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </IconButton>
  );
}

export const THEME_ICONS = { light: Sun, dark: Moon, system: Monitor } as const;

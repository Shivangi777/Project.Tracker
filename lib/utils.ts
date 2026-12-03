import clsx, { type ClassValue } from 'clsx';
export const cn = (...c: ClassValue[]) => clsx(c);

export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export function fmtDate(d?: string | null, opts: Intl.DateTimeFormatOptions = {}) {
  if (!d) return '';
  const dt = d.length === 10 ? new Date(d + 'T00:00:00') : new Date(d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(dt.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}), ...opts });
}
export function fmtDateTime(d?: string | null) {
  return d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
}
export function timeAgo(iso?: string | null) {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.round(s / 86400)}d ago`;
  return fmtDate(iso);
}
export function dueInfo(due: string | null, done: boolean) {
  if (!due) return null;
  const days = Math.round((new Date(due + 'T00:00:00').getTime() - new Date(todayStr() + 'T00:00:00').getTime()) / 86400000);
  if (done) return { label: fmtDate(due), tone: 'muted' as const };
  if (days < 0) return { label: `${-days}d overdue`, tone: 'bad' as const };
  if (days === 0) return { label: 'Due today', tone: 'warn' as const };
  if (days === 1) return { label: 'Tomorrow', tone: 'warn' as const };
  if (days <= 7) return { label: `In ${days}d`, tone: 'soon' as const };
  return { label: fmtDate(due), tone: 'muted' as const };
}
export function positionBetween(list: { position: number }[], index: number) {
  const prev = list[index - 1]?.position, next = list[index]?.position;
  if (prev == null && next == null) return 1000;
  if (prev == null) return next! - 1000;
  if (next == null) return prev + 1000;
  return (prev + next) / 2;
}
export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
export function safeUrl(u?: string | null) {
  if (!u) return null;
  try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; }
}

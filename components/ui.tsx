'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PRIORITY_META } from '@/lib/constants';
import type { Member, Priority } from '@/lib/types';

/* ---------- Avatar ---------- */
export function Avatar({ member, size = 26, ring = true, className }: { member?: Member | null; size?: number; ring?: boolean; className?: string }) {
  const s = { width: size, height: size, fontSize: Math.max(10, size * 0.42) };
  if (!member) return (
    <span title="Unassigned" style={s} className={cn('inline-grid shrink-0 place-items-center rounded-full border border-dashed border-slate-300 bg-slate-50 text-slate-400', className)}>
      <svg viewBox="0 0 24 24" width={size * 0.5} height={size * 0.5} fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
    </span>
  );
  return (
    <span title={member.display_name} style={{ ...s, background: `linear-gradient(135deg, ${member.color}, ${shade(member.color, -28)})` }}
      className={cn('inline-grid shrink-0 place-items-center rounded-full font-semibold text-white select-none', ring && 'ring-2 ring-white', className)}>
      {member.display_name.slice(0, 1).toUpperCase()}
    </span>
  );
}
export function shade(hex: string, pct: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (pct / 100) * (pct < 0 ? c : 255 - c))));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(x => x.toString(16).padStart(2, '0')).join('');
}

/* ---------- Badges ---------- */
export function PriorityBadge({ p, compact }: { p: Priority; compact?: boolean }) {
  const m = PRIORITY_META[p];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap', m.bg, m.text, compact ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-1 text-xs')}>
      <PriorityIcon p={p} />{m.label}
    </span>
  );
}
export function PriorityIcon({ p }: { p: Priority }) {
  const bars = { urgent: 4, high: 3, medium: 2, low: 1 }[p];
  const color = PRIORITY_META[p].color;
  if (p === 'urgent') return <svg width="10" height="10" viewBox="0 0 10 10"><rect width="10" height="10" rx="2.5" fill={color} /><rect x="4.25" y="2" width="1.5" height="4" rx=".75" fill="#fff" /><circle cx="5" cy="7.6" r=".85" fill="#fff" /></svg>;
  return <svg width="10" height="10" viewBox="0 0 10 10">{[0, 1, 2].map(i => <rect key={i} x={i * 3.6} y={6 - i * 3} width="2.6" height={4 + i * 3} rx="1" fill={i < bars ? color : '#d7dde6'} />)}</svg>;
}
export function Chip({ children, className, color }: { children: React.ReactNode; className?: string; color?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap', !color && 'bg-slate-100 text-slate-600', className)}
      style={color ? { background: color + '18', color: shade(color, -35) } : undefined}>{children}</span>
  );
}

/* ---------- Buttons ---------- */
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'; size?: 'sm' | 'md' };
export function Button({ variant = 'secondary', size = 'md', className, ...p }: BtnProps) {
  return (
    <button {...p} className={cn(
      'inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
      size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm',
      variant === 'primary' && 'bg-gradient-to-r from-navy-800 to-brand-500 text-white shadow-[0_6px_16px_-6px_rgb(21_147_184/0.6)] hover:brightness-110',
      variant === 'secondary' && 'border border-slate-200 bg-white text-slate-700 shadow-soft hover:border-slate-300 hover:bg-slate-50',
      variant === 'ghost' && 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
      variant === 'soft' && 'bg-brand-50 text-brand-700 hover:bg-brand-100',
      variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700',
      className)} />
  );
}
export function IconButton({ className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={cn('inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800', className)} />;
}

/* ---------- Select ---------- */
export function Select({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn('relative', className)}>
      <select {...p} className="field-input appearance-none pr-8">{children}</select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

/* ---------- Dropdown menu ---------- */
export interface MenuItem { label: string; icon?: React.ComponentType<{ className?: string }>; onClick?: () => void; danger?: boolean; disabled?: boolean; divider?: boolean }
export function Menu({ trigger, items, align = 'right', width = 220 }: { trigger: (open: () => void) => React.ReactNode; items: MenuItem[]; align?: 'left' | 'right'; width?: number }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = () => {
    const r = ref.current!.getBoundingClientRect();
    const x = align === 'right' ? r.right - width : r.left;
    setPos({ x: Math.max(8, Math.min(x, window.innerWidth - width - 8)), y: r.bottom + 6 });
  };
  useLayoutEffect(() => {
    if (!pos || !menuRef.current) return;
    const h = menuRef.current.offsetHeight;
    if (pos.y + h > window.innerHeight - 8) setPos(p => p && ({ ...p, y: Math.max(8, ref.current!.getBoundingClientRect().top - h - 6) }));
  }, [pos]);
  useEffect(() => {
    if (!pos) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setPos(null);
    };
    const t = setTimeout(() => { document.addEventListener('mousedown', close); document.addEventListener('keydown', close); });
    window.addEventListener('scroll', () => setPos(null), { once: true, capture: true });
    return () => { clearTimeout(t); document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [pos]);
  return (
    <>
      <span ref={ref} className="inline-flex" onClick={e => e.stopPropagation()}>{trigger(open)}</span>
      {pos && createPortal(
        <div ref={menuRef} style={{ left: pos.x, top: pos.y, width }} onClick={e => e.stopPropagation()}
          className="fixed z-[200] animate-pop rounded-xl border border-slate-200/80 bg-white/95 p-1.5 shadow-float backdrop-blur-xl">
          {items.map((it, i) => it.divider ? <div key={i} className="my-1 h-px bg-slate-100" /> : (
            <button key={i} disabled={it.disabled} onClick={() => { setPos(null); it.onClick?.(); }}
              className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition disabled:opacity-40',
                it.danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-100')}>
              {it.icon && <it.icon className="h-4 w-4 opacity-70" />}{it.label}
            </button>
          ))}
        </div>, document.body)}
    </>
  );
}

/* ---------- Modal & Sheet ---------- */
function useEscape(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement)?.dataset?.noesc) onClose(); };
    document.addEventListener('keydown', h);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = prev; };
  }, [onClose]);
}
export function Modal({ title, subtitle, onClose, children, footer, width = 480 }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; width?: number }) {
  useEscape(onClose);
  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-start justify-center overflow-y-auto bg-navy-950/40 p-4 pt-[10vh] backdrop-blur-sm animate-fade-in" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: width }} className="w-full animate-pop rounded-2xl bg-white shadow-float">
        <div className="flex items-start gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex-1"><h2 className="text-lg font-bold">{title}</h2>{subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}</div>
          <IconButton onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></IconButton>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-6 py-4">{footer}</div>}
      </div>
    </div>, document.body);
}
export function Sheet({ onClose, children, width = 760 }: { onClose: () => void; children: React.ReactNode; width?: number }) {
  useEscape(onClose);
  return createPortal(
    <div className="fixed inset-0 z-[110] flex justify-end bg-navy-950/30 backdrop-blur-[2px] animate-fade-in" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" style={{ maxWidth: width }} className="flex h-full w-full animate-slide-in flex-col bg-white shadow-float">{children}</aside>
    </div>, document.body);
}

/* ---------- Progress ring ---------- */
export function Ring({ value, size = 44, stroke = 5, color = '#1593b8', track = '#e8eef5', children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset .6s cubic-bezier(.22,1,.36,1)' }} />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}

export function EmptyState({ icon: I, title, body, action }: { icon: React.ComponentType<{ className?: string }>; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-50 to-violet-50 text-brand-500"><I className="h-6 w-6" /></div>
      <h3 className="text-base font-bold">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-sm text-slate-500">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-slate-200/60', className)} />;
}

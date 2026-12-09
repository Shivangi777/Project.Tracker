'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Activity, CalendarDays, KanbanSquare, LayoutDashboard, Plus, Rows3, Search, Users, CornerDownLeft, FolderKanban } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar, AvatarStack, StatusDot } from './ui';
import { cn } from '@/lib/utils';

type Item = { id: string; group: string; label: string; sub?: string; icon: React.ReactNode; right?: React.ReactNode; run: () => void };

export function CommandPalette() {
  const t = useTracker();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const open = t.paletteOpen;
  const close = () => { t.setPaletteOpen(false); setQ(''); };

  const items = useMemo<Item[]>(() => {
    if (!open) return [];
    const s = q.trim().toLowerCase();
    const go = (href: string) => () => { router.push(href); close(); };
    const nav: Item[] = [
      { id: 'new', group: 'Actions', label: 'Create new card', icon: <Plus className="h-4 w-4" />, right: <span className="text-[11px] text-ink-3">C</span>, run: () => { close(); t.newCard({}); } },
      { id: 'd', group: 'Go to', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, run: go('/dashboard') },
      { id: 'b', group: 'Go to', label: 'Board', icon: <KanbanSquare className="h-4 w-4" />, run: go('/board') },
      { id: 'l', group: 'Go to', label: 'List', icon: <Rows3 className="h-4 w-4" />, run: go('/list') },
      { id: 'c', group: 'Go to', label: 'Calendar', icon: <CalendarDays className="h-4 w-4" />, run: go('/calendar') },
      { id: 'p', group: 'Go to', label: 'People', icon: <Users className="h-4 w-4" />, run: go('/people') },
      { id: 'a', group: 'Go to', label: 'Activity', icon: <Activity className="h-4 w-4" />, run: go('/activity') },
      ...t.db.boards.map(b => ({ id: 'board-' + b.id, group: 'Switch board', label: b.name, icon: <FolderKanban className="h-4 w-4" />, run: () => { t.setBoardId(b.id); close(); } })),
    ].filter(i => !s || i.label.toLowerCase().includes(s));
    const boardName = (id: string) => t.db.boards.find(b => b.id === id)?.name ?? '';
    const scored = t.db.cards.map(c => {
      if (!s) return null;
      const title = c.title.toLowerCase();
      const hay = [c.description, c.section, c.category, c.change_notes, (c.labels || []).join(' '), c.assignee_ids.map(t.memberName).join(' ')].join(' ').toLowerCase();
      const score = title.startsWith(s) ? 3 : title.includes(s) ? 2 : hay.includes(s) ? 1 : 0;
      return score ? { c, score } : null;
    }).filter(Boolean) as { c: (typeof t.db.cards)[number]; score: number }[];
    const cards = (s ? scored.sort((a, b) => b.score - a.score).map(x => x.c).slice(0, 40)
      : [...t.db.cards].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6));
    const cardItems: Item[] = cards.map(c => {
      const col = t.column(c.column_id);
      return { id: c.id, group: s ? `Cards · ${scored.length}` : 'Recently updated', label: c.title, sub: `${boardName(c.board_id)} · ${col?.name ?? ''}`,
        icon: <StatusDot color={col?.color} done={col?.is_done} />, right: <AvatarStack members={t.assignees(c)} size={18} max={2} />,
        run: () => { t.setBoardId(c.board_id); t.openCard(c.id); close(); } };
    });
    return s ? [...cardItems, ...nav] : [...nav.slice(0, 1), ...cardItems, ...nav.slice(1)];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, q, t.db]);

  useEffect(() => setHi(0), [q]);
  useEffect(() => { listRef.current?.querySelector(`[data-i="${hi}"]`)?.scrollIntoView({ block: 'nearest' }); }, [hi]);
  if (!open) return null;
  let lastGroup = '';
  return createPortal(
    <div className="fixed inset-0 z-[150] flex items-start justify-center bg-navy-950/35 p-4 pt-[14vh] backdrop-blur-[2px]" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div role="dialog" aria-label="Search" className="w-full max-w-[620px] animate-in overflow-hidden rounded-2xl bg-white shadow-modal"
        onKeyDown={e => {
          if (e.key === 'Escape') { e.preventDefault(); close(); }
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(items.length - 1, h + 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
          if (e.key === 'Enter') { e.preventDefault(); items[hi]?.run(); }
        }}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 text-ink-3" />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search cards, or jump to…" aria-label="Search"
            className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-3" />
          <span className="rounded border border-line px-1.5 text-[11px] text-ink-3">Esc</span>
        </div>
        <div ref={listRef} className="thin-scroll max-h-[420px] overflow-y-auto p-1.5">
          {items.map((it, i) => {
            const header = it.group !== lastGroup ? (lastGroup = it.group) : null;
            return (
              <div key={it.id}>
                {header && <div className="px-2.5 pt-2.5 pb-1 text-[11.5px] font-medium text-ink-3">{header}</div>}
                <button data-i={i} onMouseMove={() => setHi(i)} onClick={it.run}
                  className={cn('flex h-10 w-full items-center gap-3 rounded-lg px-2.5 text-left', hi === i && 'bg-brand-50')}>
                  <span className="grid w-4 shrink-0 place-items-center text-ink-3">{it.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] text-ink">{it.label}</span>
                  </span>
                  {it.sub && <span className="hidden shrink-0 truncate text-[12px] text-ink-3 sm:block">{it.sub}</span>}
                  {it.right}
                  {hi === i && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-ink-3" />}
                </button>
              </div>
            );
          })}
          {!items.length && <div className="py-10 text-center text-[13px] text-ink-3">No cards match “{q}”.</div>}
        </div>
      </div>
    </div>, document.body);
}

'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar, AvatarStack, Button, IconButton, Skeleton, StatusDot } from './ui';
import { FilterBar } from './filter-bar';
import { cn, todayStr } from '@/lib/utils';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function CalendarView() {
  const t = useTracker();
  const [view, setView] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [expanded, setExpanded] = useState<string | null>(null);
  if (t.loading) return <Skeleton className="h-[70vh]" />;
  const cards = t.visibleCards(t.boardId);
  const byDay = new Map<string, typeof cards>();
  cards.forEach(c => { if (c.due_date) { const l = byDay.get(c.due_date) || []; l.push(c); byDay.set(c.due_date, l); } });
  const noDate = cards.filter(c => !c.due_date && !t.isDone(c)).length;
  const start = new Date(view); start.setDate(1 - ((view.getDay() + 6) % 7));
  const weeks = Math.ceil((((view.getDay() + 6) % 7) + new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const today = todayStr();
  return (
    <>
      <FilterBar />
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-[16px] sm:w-44">{view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
        <IconButton aria-label="Previous month" onClick={() => setView(v => new Date(v.getFullYear(), v.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" /></IconButton>
        <IconButton aria-label="Next month" onClick={() => setView(v => new Date(v.getFullYear(), v.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" /></IconButton>
        <Button size="sm" onClick={() => { const d = new Date(); setView(new Date(d.getFullYear(), d.getMonth(), 1)); }}>Today</Button>
        <span className="ml-auto hidden text-[12.5px] text-ink-3 md:inline">Cards appear on their due date · {noDate} open card{noDate === 1 ? '' : 's'} without one</span>
      </div>
      <Agenda days={days.filter(d => d.getMonth() === view.getMonth())} byDay={byDay} />
      <div className="surface hidden overflow-hidden md:block">
        <div className="grid grid-cols-7 border-b border-line bg-[#f6f8fb] text-[11px] font-bold tracking-wider text-ink-3 uppercase">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="px-2.5 py-2">{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d, i) => {
            const k = iso(d), list = byDay.get(k) ?? [], inMonth = d.getMonth() === view.getMonth(), isToday = k === today;
            const show = expanded === k ? list : list.slice(0, 3);
            return (
              <div key={k} className={cn('group relative min-h-[118px] border-line p-1.5', i % 7 !== 6 && 'border-r', i < days.length - 7 && 'border-b', !inMonth && 'bg-[#fbfbfc]')}>
                <div className="mb-1 flex items-center justify-between px-1">
                  <span className={cn('grid h-6 min-w-6 place-items-center rounded-full text-[12px] tabular', isToday ? 'bg-navy-900 font-bold text-white' : inMonth ? 'text-ink-2' : 'text-ink-3/70')}>{d.getDate()}</span>
                  <IconButton className="h-6 w-6 opacity-0 group-hover:opacity-100" aria-label={`New card due ${k}`} onClick={() => t.newCard({ due_date: k })}><Plus className="h-3.5 w-3.5" /></IconButton>
                </div>
                <div className="space-y-0.5">
                  {show.map(c => {
                    const col = t.column(c.column_id), late = t.isOverdue(c);
                    return (
                      <button key={c.id} onClick={() => t.openCard(c.id)} title={c.title}
                        className={cn('flex h-6 w-full items-center gap-1.5 rounded-md px-1.5 text-left text-[12px] font-medium hover:bg-hover', late ? 'bg-red-50 text-red-700' : t.isDone(c) ? 'text-ink-3 line-through' : 'bg-brand-50/60 text-ink')}>
                        <StatusDot color={col?.color} done={col?.is_done} size={8} /><span className="min-w-0 flex-1 truncate">{c.title}</span>
                        {c.assignee_ids.length > 0 && <AvatarStack members={t.assignees(c)} size={14} max={2} />}
                      </button>
                    );
                  })}
                  {list.length > 3 && (
                    <button onClick={() => setExpanded(expanded === k ? null : k)} className="px-1.5 text-[11.5px] text-ink-3 hover:text-ink">{expanded === k ? 'Show less' : `+${list.length - 3} more`}</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function Agenda({ days, byDay }: { days: Date[]; byDay: Map<string, ReturnType<ReturnType<typeof useTracker>['visibleCards']>> }) {
  const t = useTracker();
  const today = todayStr();
  const withCards = days.filter(d => (byDay.get(iso(d)) ?? []).length);
  return (
    <div className="space-y-3 md:hidden">
      {!withCards.length && <p className="surface p-8 text-center text-[13px] text-ink-3">No cards due this month.</p>}
      {withCards.map(d => {
        const k = iso(d);
        return (
          <section key={k} className="surface overflow-hidden">
            <div className={cn('flex items-center justify-between border-b border-line px-3 py-2 text-[12.5px] font-medium', k === today ? 'bg-selected text-navy-800' : 'bg-[#fbfbfc] text-ink-2')}>
              {d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}{k === today && <span>Today</span>}
            </div>
            {(byDay.get(k) ?? []).map(c => {
              const col = t.column(c.column_id);
              return (
                <button key={c.id} onClick={() => t.openCard(c.id)} className="flex h-11 w-full items-center gap-2.5 border-b border-line px-3 text-left last:border-0">
                  <StatusDot color={col?.color} done={col?.is_done} />
                  <span className={cn('min-w-0 flex-1 truncate text-[13.5px]', t.isOverdue(c) && 'text-[#dc2626]', t.isDone(c) && 'text-ink-3 line-through')}>{c.title}</span>
                  <AvatarStack members={t.assignees(c)} size={20} />
                </button>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

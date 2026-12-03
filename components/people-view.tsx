'use client';
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader, Send, ListTodo } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar, PriorityIcon, Ring, Skeleton, shade } from './ui';
import { FilterBar } from './filter-bar';
import { PRIORITIES } from '@/lib/constants';
import { cn, dueInfo } from '@/lib/utils';

export function PeopleView() {
  const t = useTracker();
  const [tab, setTab] = useState<Record<string, 'open' | 'done'>>({});
  if (t.loading) return <div className="grid gap-6 md:grid-cols-2 2xl:grid-cols-3">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-96" />)}</div>;
  const cards = t.visibleCards(t.boardId);
  const all = t.cardsOf(t.boardId);
  const people = [...t.db.team_members.map(m => ({ id: m.id as string | null, m })), { id: null, m: undefined }];
  const firstCol = t.columnsOf(t.boardId)[0]?.id;

  return (
    <>
      <FilterBar />
      <div className="grid gap-6 md:grid-cols-2 2xl:grid-cols-3">
        {people.map(({ id, m }) => {
          const mine = cards.filter(c => (c.assignee_id || null) === id);
          if (!id && !mine.length) return null;
          const open = mine.filter(c => !t.isDone(c)), done = mine.filter(t.isDone);
          const prog = open.filter(c => c.column_id !== firstCol);
          const overdue = mine.filter(t.isOverdue);
          const created = id ? all.filter(c => c.created_by === id).length : 0;
          const assignedOut = id ? all.filter(c => c.assigned_by === id && c.assignee_id !== id).length : 0;
          const color = m?.color ?? '#94a3b8';
          const view = tab[id ?? 'none'] ?? 'open';
          const list = (view === 'open' ? open : done).sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
          return (
            <section key={id ?? 'none'} className="panel flex flex-col overflow-hidden">
              <div className="relative h-24" style={{ background: `linear-gradient(120deg, ${shade(color, -40)}, ${color})` }}>
                <svg className="absolute inset-0 h-full w-full opacity-20" aria-hidden><pattern id={`p-${id}`} width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.5" fill="#fff" /></pattern><rect width="100%" height="100%" fill={`url(#p-${id})`} /></svg>
                <div className="absolute right-4 bottom-3">
                  <Ring value={mine.length ? done.length / mine.length : 0} size={52} stroke={5} color="#fff" track="rgba(255,255,255,0.25)">
                    <span className="text-xs font-bold text-white">{mine.length ? Math.round((done.length / mine.length) * 100) : 0}%</span>
                  </Ring>
                </div>
              </div>
              <div className="relative -mt-9 px-5">
                <Avatar member={m} size={64} className="ring-4" />
                <h3 className="mt-2 text-lg font-bold">{m?.display_name ?? 'Unassigned'}</h3>
                <p className="text-xs text-slate-500">{m ? `@${m.username} · ${m.title || m.role}` : 'Cards nobody owns yet'}</p>
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2 px-5">
                <Stat icon={ListTodo} label="Open" value={open.length} />
                <Stat icon={Loader} label="Active" value={prog.length} />
                <Stat icon={CheckCircle2} label="Done" value={done.length} good />
                <Stat icon={AlertTriangle} label="Late" value={overdue.length} bad={overdue.length > 0} />
              </div>
              {m && <p className="mt-3 flex items-center gap-1.5 px-5 text-[11px] text-slate-400"><Send className="h-3 w-3" />Created {created} cards · assigned {assignedOut} to teammates</p>}
              <div className="mt-4 flex gap-1 border-b border-slate-100 px-5">
                {(['open', 'done'] as const).map(k => (
                  <button key={k} onClick={() => setTab(s => ({ ...s, [id ?? 'none']: k }))}
                    className={cn('-mb-px border-b-2 px-2 py-2 text-xs font-semibold capitalize', view === k ? 'border-brand-500 text-navy-900' : 'border-transparent text-slate-400 hover:text-slate-600')}>
                    {k} · {k === 'open' ? open.length : done.length}
                  </button>
                ))}
              </div>
              <div className="scrollbar-thin max-h-80 flex-1 space-y-1 overflow-y-auto p-3">
                {list.map(c => {
                  const col = t.column(c.column_id), due = dueInfo(c.due_date, t.isDone(c));
                  return (
                    <button key={c.id} onClick={() => t.openCard(c.id)} className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50">
                      <PriorityIcon p={c.priority} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block truncate text-[13px] font-medium', t.isDone(c) ? 'text-slate-400 line-through' : 'text-slate-700')}>{c.title}</span>
                        <span className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full" style={{ background: col?.color }} />{col?.name}</span>
                          {c.assigned_by && c.assigned_by !== id && <span>· by {t.memberName(c.assigned_by)}</span>}
                        </span>
                      </span>
                      {due && <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold', due.tone === 'bad' ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500')}>{due.label}</span>}
                    </button>
                  );
                })}
                {!list.length && <p className="py-8 text-center text-sm text-slate-400">{view === 'open' ? 'All clear 🎉' : 'Nothing completed yet'}</p>}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

function Stat({ icon: I, label, value, good, bad }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number; good?: boolean; bad?: boolean }) {
  return (
    <div className="rounded-xl bg-slate-50 px-2.5 py-2">
      <I className={cn('h-3.5 w-3.5', bad ? 'text-red-500' : good ? 'text-emerald-500' : 'text-slate-400')} />
      <div className={cn('mt-1 font-display text-xl font-bold tabular-nums', bad ? 'text-red-600' : 'text-navy-900')}>{value}</div>
      <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">{label}</div>
    </div>
  );
}

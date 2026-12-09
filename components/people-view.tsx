'use client';
import { useState } from 'react';
import { useTracker } from './tracker-provider';
import { Avatar, PriorityIcon, Skeleton, StatusDot } from './ui';
import { FilterBar } from './filter-bar';
import { PRIORITIES } from '@/lib/constants';
import { cn, dueInfo } from '@/lib/utils';

export function PeopleView() {
  const t = useTracker();
  const [tab, setTab] = useState<Record<string, 'open' | 'done'>>({});
  if (t.loading) return <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-80" />)}</div>;
  const cards = t.visibleCards(t.boardId);
  const all = t.cardsOf(t.boardId);
  const firstCol = t.columnsOf(t.boardId)[0]?.id;
  const people = [...t.db.team_members.map(m => ({ id: m.id as string | null, m })), { id: null, m: undefined }];
  return (
    <>
      <FilterBar />
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {people.map(({ id, m }) => {
          const mine = cards.filter(c => (id ? c.assignee_ids.includes(id) : !c.assignee_ids.length));
          if (!id && !mine.length) return null;
          const open = mine.filter(c => !t.isDone(c)), done = mine.filter(t.isDone);
          const active = open.filter(c => c.column_id !== firstCol).length, late = mine.filter(t.isOverdue).length;
          const key = id ?? 'none', view = tab[key] ?? 'open';
          const list = (view === 'open' ? open : done).sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
          const created = id ? all.filter(c => c.created_by === id).length : 0;
          return (
            <section key={key} className="surface flex flex-col">
              <div className="flex items-center gap-3 px-4 pt-4">
                <Avatar member={m} size={36} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-[14px]">{m?.display_name ?? 'Unassigned'}</h3>
                  <p className="truncate text-[12.5px] text-ink-3">{m ? `${m.title || m.role} · created ${created} card${created === 1 ? '' : 's'}` : 'Cards without an owner'}</p>
                </div>
                <span className="text-[13px] text-ink-2 tabular">{mine.length ? Math.round((done.length / mine.length) * 100) : 0}%</span>
              </div>
              <div className="mx-4 mt-3 h-1.5 overflow-hidden rounded-full bg-[#e3e8ef]"><div className="h-full rounded-full" style={{ width: `${mine.length ? (done.length / mine.length) * 100 : 0}%`, background: m?.color ?? "#94a3b8" }} /></div>
              <dl className="mx-4 mt-3 grid grid-cols-4 gap-px overflow-hidden rounded-md border border-line bg-line text-center">
                {([['Open', open.length], ['Active', active], ['Done', done.length], ['Late', late]] as const).map(([l, v]) => (
                  <div key={l} className="bg-white py-2"><dd className={cn('text-[15px] font-semibold tabular', l === 'Late' && v ? 'text-[#dc2626]' : '')}>{v}</dd><dt className="text-[11.5px] text-ink-3">{l}</dt></div>
                ))}
              </dl>
              <div className="mt-3 flex gap-4 border-b border-line px-4">
                {(['open', 'done'] as const).map(k => (
                  <button key={k} onClick={() => setTab(s => ({ ...s, [key]: k }))} className={cn('-mb-px border-b-2 pb-2 text-[12.5px] font-medium capitalize', view === k ? 'border-ink text-ink' : 'border-transparent text-ink-3 hover:text-ink-2')}>
                    {k} <span className="text-ink-3">{k === 'open' ? open.length : done.length}</span>
                  </button>
                ))}
              </div>
              <div className="thin-scroll max-h-72 flex-1 overflow-y-auto p-1.5">
                {list.map(c => {
                  const col = t.column(c.column_id), due = dueInfo(c.due_date, t.isDone(c));
                  return (
                    <button key={c.id} onClick={() => t.openCard(c.id)} className="flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left hover:bg-hover">
                      <StatusDot color={col?.color} done={col?.is_done} />
                      <span className={cn('min-w-0 flex-1 truncate text-[13px]', t.isDone(c) && 'text-ink-3')}>{c.title}</span>
                      {due && <span className={cn('shrink-0 text-[12px]', due.tone === 'bad' ? 'text-[#dc2626]' : 'text-ink-3')}>{due.label}</span>}
                      <PriorityIcon p={c.priority} size={13} />
                    </button>
                  );
                })}
                {!list.length && <p className="py-8 text-center text-[13px] text-ink-3">{view === 'open' ? 'Nothing open.' : 'Nothing completed yet.'}</p>}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

'use client';
import { useState } from 'react';
import { Activity as ActivityIcon } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { ActivityItem } from './activity-item';
import { Avatar, EmptyState, Skeleton } from './ui';
import { cn } from '@/lib/utils';

const TYPES = [['', 'Everything'], ['card', 'Cards'], ['checklist', 'Checklists'], ['comment', 'Comments'], ['column', 'Columns'], ['board', 'Boards']] as const;

export function ActivityView() {
  const t = useTracker();
  const [actor, setActor] = useState('');
  const [entity, setEntity] = useState('');
  const [thisBoard, setThisBoard] = useState(false);
  if (t.loading) return <Skeleton className="h-[70vh]" />;
  const list = t.db.activity_log.filter(a => (!actor || (actor === 'sys' ? !a.actor_id : a.actor_id === actor)) && (!entity || a.entity === entity) && (!thisBoard || a.board_id === t.boardId));
  const groups = new Map<string, typeof list>();
  list.slice(0, 500).forEach(a => {
    const d = new Date(a.created_at), today = new Date(), y = new Date(); y.setDate(today.getDate() - 1);
    const k = d.toDateString() === today.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(a);
  });
  const chip = (on: boolean) => cn('inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium transition', on ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300');
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-3 flex flex-wrap gap-2">
        <button className={chip(!actor)} onClick={() => setActor('')}>Everyone</button>
        {t.db.team_members.map(m => <button key={m.id} className={chip(actor === m.id)} onClick={() => setActor(m.id)}><Avatar member={m} size={20} ring={false} />{m.display_name}</button>)}
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {TYPES.map(([k, l]) => <button key={k} className={chip(entity === k)} onClick={() => setEntity(k)}>{l}</button>)}
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-[13px] text-slate-600"><input type="checkbox" checked={thisBoard} onChange={e => setThisBoard(e.target.checked)} className="h-4 w-4 accent-brand-500" />Only this board</label>
      </div>
      <div className="panel p-6">
        {!list.length ? <EmptyState icon={ActivityIcon} title="No activity" body="Changes made by the team show up here automatically." /> : [...groups.entries()].map(([day, items]) => (
          <div key={day} className="mb-6 last:mb-0">
            <div className="sticky top-[72px] z-10 -mx-2 mb-2 bg-white/90 px-2 py-1.5 text-[11px] font-bold tracking-widest text-slate-400 uppercase backdrop-blur">{day} · {items.length}</div>
            <div className="relative ml-4 border-l-2 border-slate-100 pl-6">
              {items.map(a => <div key={a.id} className="-ml-[42px]"><ActivityItem a={a} /></div>)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

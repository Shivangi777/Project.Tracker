'use client';
import { useState } from 'react';
import { Activity as ActivityIcon } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { ActivityItem } from './activity-item';
import { Avatar, EmptyState, Skeleton } from './ui';
import { cn } from '@/lib/utils';

const TYPES = [['', 'All'], ['card', 'Cards'], ['checklist', 'Checklists'], ['comment', 'Comments'], ['column', 'Columns'], ['board', 'Boards']] as const;

export function ActivityView() {
  const t = useTracker();
  const [actor, setActor] = useState('');
  const [entity, setEntity] = useState('');
  const [thisBoard, setThisBoard] = useState(false);
  if (t.loading) return <Skeleton className="h-[70vh]" />;
  const list = t.db.activity_log.filter(a => (!actor || a.actor_id === actor) && (!entity || a.entity === entity) && (!thisBoard || a.board_id === t.boardId));
  const groups = new Map<string, typeof list>();
  list.slice(0, 500).forEach(a => {
    const d = new Date(a.created_at), today = new Date(), y = new Date(); y.setDate(today.getDate() - 1);
    const k = d.toDateString() === today.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(a);
  });
  const seg = (on: boolean) => cn('h-7 rounded-md px-2.5 text-[12.5px] transition-colors', on ? 'bg-[#ececef] font-medium text-ink' : 'text-ink-3 hover:text-ink');
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center gap-1">
        <button className={seg(!actor)} onClick={() => setActor('')}>Everyone</button>
        {t.db.team_members.map(m => <button key={m.id} className={cn(seg(actor === m.id), 'inline-flex items-center gap-1.5')} onClick={() => setActor(m.id)}><Avatar member={m} size={16} />{m.display_name}</button>)}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-1 border-b border-line pb-3">
        {TYPES.map(([k, l]) => <button key={k} className={seg(entity === k)} onClick={() => setEntity(k)}>{l}</button>)}
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-[12.5px] text-ink-2"><input type="checkbox" checked={thisBoard} onChange={e => setThisBoard(e.target.checked)} className="h-3.5 w-3.5 accent-[#17375e]" />Current board only</label>
      </div>
      {!list.length ? <EmptyState icon={ActivityIcon} title="No activity" body="Changes made by the team are recorded here automatically." /> : [...groups.entries()].map(([day, items]) => (
        <section key={day} className="mb-6">
          <h2 className="mb-1 text-[12.5px] font-medium text-ink-3">{day}</h2>
          <div className="divide-y divide-line">{items.map(a => <ActivityItem key={a.id} a={a} />)}</div>
        </section>
      ))}
    </div>
  );
}

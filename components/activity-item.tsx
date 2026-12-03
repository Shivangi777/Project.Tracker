'use client';
import { ArrowRightLeft, CheckCircle2, CirclePlus, MessageSquare, Pencil, Trash2, UserCheck, UserMinus, ListChecks, Sparkles, Undo2 } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar } from './ui';
import { cn, fmtDateTime, timeAgo } from '@/lib/utils';
import type { Activity } from '@/lib/types';

const META: Record<string, { icon: React.ComponentType<{ className?: string }>; tone: string }> = {
  created: { icon: CirclePlus, tone: 'bg-sky-50 text-sky-600' },
  moved: { icon: ArrowRightLeft, tone: 'bg-amber-50 text-amber-600' },
  completed: { icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
  assigned: { icon: UserCheck, tone: 'bg-violet-50 text-violet-600' },
  unassigned: { icon: UserMinus, tone: 'bg-slate-100 text-slate-500' },
  updated: { icon: Pencil, tone: 'bg-slate-100 text-slate-600' },
  renamed: { icon: Pencil, tone: 'bg-slate-100 text-slate-600' },
  deleted: { icon: Trash2, tone: 'bg-red-50 text-red-500' },
  commented: { icon: MessageSquare, tone: 'bg-brand-50 text-brand-600' },
  checked: { icon: ListChecks, tone: 'bg-emerald-50 text-emerald-600' },
  unchecked: { icon: Undo2, tone: 'bg-slate-100 text-slate-500' },
};

export function ActivityItem({ a, compact }: { a: Activity; compact?: boolean }) {
  const t = useTracker();
  const m = META[a.action] ?? { icon: Sparkles, tone: 'bg-slate-100 text-slate-500' };
  const I = m.icon;
  const card = a.card_id ? t.db.cards.find(c => c.id === a.card_id) : null;
  const excerpt = typeof a.details?.excerpt === 'string' ? a.details.excerpt : null;
  return (
    <div className={cn('group relative flex gap-3', compact ? 'py-2' : 'py-3')}>
      <div className="relative">
        <Avatar member={t.member(a.actor_id)} size={compact ? 28 : 34} />
        <span className={cn('absolute -right-1 -bottom-1 grid h-4.5 w-4.5 place-items-center rounded-full ring-2 ring-white', m.tone)}><I className="h-2.5 w-2.5" /></span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] leading-snug text-slate-600">
          <b className="font-semibold text-navy-900">{t.memberName(a.actor_id)}</b>{' '}
          {card && !compact ? (
            <button onClick={() => t.openCard(card.id)} className="text-left hover:text-brand-600 hover:underline">{a.summary}</button>
          ) : a.summary}
        </p>
        {excerpt && <p className="mt-1 line-clamp-2 rounded-lg border-l-2 border-brand-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-500">{excerpt}</p>}
        <p className="mt-0.5 text-[11px] text-slate-400" title={fmtDateTime(a.created_at)}>{timeAgo(a.created_at)}</p>
      </div>
    </div>
  );
}

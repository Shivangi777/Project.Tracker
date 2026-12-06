'use client';
import { useTracker } from './tracker-provider';
import { Avatar } from './ui';
import { cn, fmtDateTime, timeAgo } from '@/lib/utils';
import type { Activity } from '@/lib/types';

export function ActivityItem({ a, compact }: { a: Activity; compact?: boolean }) {
  const t = useTracker();
  const card = a.card_id ? t.db.cards.find(c => c.id === a.card_id) : null;
  const excerpt = typeof a.details?.excerpt === 'string' ? a.details.excerpt : null;
  return (
    <div className={cn('flex gap-2.5', compact ? 'py-1.5' : 'py-2.5')}>
      <Avatar member={t.member(a.actor_id)} size={compact ? 18 : 22} className="mt-px" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] leading-snug text-ink-2">
          <span className="font-medium text-ink">{t.memberName(a.actor_id)}</span>{' '}
          {card && !compact ? <button onClick={() => t.openCard(card.id)} className="text-left hover:text-ink hover:underline hover:underline-offset-2">{a.summary}</button> : a.summary}
          <span className="ml-1.5 text-[12px] text-ink-3" title={fmtDateTime(a.created_at)}>{timeAgo(a.created_at)}</span>
        </p>
        {excerpt && <p className="mt-1 line-clamp-2 border-l-2 border-line pl-2.5 text-[12.5px] text-ink-3">{excerpt}</p>}
      </div>
    </div>
  );
}

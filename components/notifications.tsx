'use client';
import { useRef, useState } from 'react';
import { AtSign, Bell, CheckCheck, Lock, Unlock } from 'lucide-react';
import { toast } from 'sonner';
import { useTracker } from './tracker-provider';
import { Avatar, IconButton, Popover } from './ui';
import { cn, fmtDateTime, timeAgo } from '@/lib/utils';

const KIND_LABEL: Record<string, string> = {
  assigned: 'Assigned to you', unassigned: 'Unassigned', mention: 'Mentioned you', commented: 'New comment', moved: 'Status changed',
  completed: 'Completed', updated: 'Edited', deleted: 'Deleted', checklist: 'Checklist', blocked: 'Blocked', unblocked: 'Unblocked',
};

export function NotificationBell() {
  const t = useTracker();
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const list = t.db.notifications.filter(n => tab === 'all' || !n.read_at);
  const width = typeof window === 'undefined' ? 380 : Math.min(380, window.innerWidth - 16);
  const openNotif = (id: number, cardId: string | null) => {
    t.actions.markRead([id]);
    setOpen(false);
    if (!cardId) return;
    if (t.db.cards.some(c => c.id === cardId)) t.openCard(cardId); else toast('That card has been deleted');
  };
  return (
    <>
      <IconButton ref={ref} onClick={() => setOpen(o => !o)} aria-label={`Notifications${t.unread ? ` (${t.unread} unread)` : ''}`} className="relative h-8 w-8">
        <Bell className="h-4 w-4" />
        {t.unread > 0 && <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#dc2626] px-1 text-[10px] font-semibold text-white tabular">{t.unread > 99 ? '99+' : t.unread}</span>}
      </IconButton>
      <Popover anchor={ref} open={open} onClose={() => setOpen(false)} width={width} align="end">
        <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
          <h3 className="text-[13.5px]">Notifications</h3>
          <div className="ml-2 flex rounded-md bg-hover p-0.5 text-[12px]">
            {(['all', 'unread'] as const).map(k => (
              <button key={k} onClick={() => setTab(k)} className={cn('h-6 rounded-[5px] px-2 capitalize', tab === k ? 'bg-white font-medium text-ink shadow-xs' : 'text-ink-3')}>{k}{k === 'unread' && t.unread ? ` ${t.unread}` : ''}</button>
            ))}
          </div>
          <button disabled={!t.unread} onClick={() => t.actions.markRead(t.db.notifications.filter(n => !n.read_at).map(n => n.id))}
            className="ml-auto flex items-center gap-1 text-[12px] text-ink-3 hover:text-ink disabled:opacity-40"><CheckCheck className="h-3.5 w-3.5" />Mark all read</button>
        </div>
        <div className="thin-scroll max-h-[min(460px,70vh)] overflow-y-auto">
          {!t.featuresReady && <p className="px-4 py-8 text-center text-[13px] text-ink-3">Notifications need a one-time database update. Run <b>migration_002_notifications_dependencies.sql</b> in Supabase.</p>}
          {t.featuresReady && !list.length && <p className="px-4 py-10 text-center text-[13px] text-ink-3">{tab === 'unread' ? 'You’re all caught up.' : 'No notifications yet. You’ll hear about cards you own or are mentioned on.'}</p>}
          {list.map(n => (
            <button key={n.id} onClick={() => openNotif(n.id, n.card_id)} className={cn('flex w-full gap-3 border-b border-line px-3 py-2.5 text-left last:border-0 hover:bg-hover', !n.read_at && 'bg-brand-50/50')}>
              <span className="relative mt-0.5">
                <Avatar member={t.member(n.actor_id)} size={26} />
                {n.kind === 'mention' && <AtSign className="absolute -right-1 -bottom-1 h-3.5 w-3.5 rounded-full bg-white p-px text-navy-800" />}
                {n.kind === 'blocked' && <Lock className="absolute -right-1 -bottom-1 h-3.5 w-3.5 rounded-full bg-white p-px text-[#b45309]" />}
                {n.kind === 'unblocked' && <Unlock className="absolute -right-1 -bottom-1 h-3.5 w-3.5 rounded-full bg-white p-px text-[#15803d]" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[11.5px] text-ink-3">{KIND_LABEL[n.kind] ?? 'Update'}<span title={fmtDateTime(n.created_at)}>· {timeAgo(n.created_at)}</span></span>
                <span className={cn('mt-0.5 line-clamp-2 block text-[13px] leading-snug', n.read_at ? 'text-ink-2' : 'text-ink')}>{n.message}</span>
              </span>
              {!n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />}
            </button>
          ))}
        </div>
      </Popover>
    </>
  );
}

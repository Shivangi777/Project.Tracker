'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Activity, CalendarDays, ChevronDown, Columns3, Keyboard, KanbanSquare, LayoutDashboard, LogOut, Menu as MenuIcon, Pencil, Plus, Rows3, Search, Trash2, Users, X, Layout, Rocket, Folder } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar, Button, IconButton, Kbd, Menu, Modal } from './ui';
import { cn } from '@/lib/utils';
import { CardSheet } from './card-sheet';
import { CreateCardModal } from './create-card';
import { Dialogs } from './dialogs';
import { CommandPalette } from './command-palette';
import { BulkBar } from './bulk-bar';
import { NotificationBell } from './notifications';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, key: 'd' },
  { href: '/board', label: 'Board', icon: KanbanSquare, key: 'b' },
  { href: '/list', label: 'List', icon: Rows3, key: 'l' },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays, key: 'k' },
  { href: '/people', label: 'People', icon: Users, key: 'p' },
  { href: '/activity', label: 'Activity', icon: Activity, key: 'a' },
];
export const BOARD_ICONS: Record<string, React.ComponentType<{ className?: string }>> = { layout: Layout, rocket: Rocket, folder: Folder, kanban: KanbanSquare };

const typing = (e: KeyboardEvent) => {
  const el = e.target as HTMLElement;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useTracker();
  const path = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => setMobileOpen(false), [path]);
  useEffect(() => { t.clearSelection(); }, [path, t.boardId]); // eslint-disable-line react-hooks/exhaustive-deps

  // global keyboard shortcuts
  useEffect(() => {
    let gPressed = 0;
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); t.setPaletteOpen(true); return; }
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role=dialog]')) return;
      const k = e.key.toLowerCase();
      if (k === '/') { e.preventDefault(); t.setPaletteOpen(true); }
      else if (k === 'c' && t.boardId) { e.preventDefault(); t.newCard({}); }
      else if (k === '?') { e.preventDefault(); setHelp(true); }
      else if (k === 'escape' && t.selected.size) t.clearSelection();
      else if (k === 'g') gPressed = Date.now();
      else if (Date.now() - gPressed < 900) { const n = NAV.find(x => x.key === k); if (n) { e.preventDefault(); router.push(n.href); } gPressed = 0; }
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [t, router]);

  return (
    <div className="min-h-screen">
      <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-[236px] flex-col border-r border-line bg-[#fbfbfc] transition-transform lg:translate-x-0',
        mobileOpen ? 'translate-x-0 shadow-modal' : '-translate-x-full')}>
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/dashboard" className="flex items-center"><Image src="/logo.png" alt="Global Teams AI" width={120} height={68} priority className="h-9 w-auto" /></Link>
          <IconButton className="lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X className="h-4 w-4" /></IconButton>
        </div>

        <nav className="space-y-px px-3 pt-1">
          {NAV.map(({ href, label, icon: I }) => {
            const active = path.startsWith(href);
            return (
              <Link key={href} href={href} className={cn('flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13.5px] transition-colors',
                active ? 'bg-[#ececef] font-medium text-ink' : 'text-ink-2 hover:bg-hover hover:text-ink')}>
                <I className={cn('h-4 w-4', active ? 'text-ink' : 'text-ink-3')} />{label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 flex items-center justify-between px-5">
          <span className="text-[12px] font-medium text-ink-3">Boards</span>
          <IconButton className="h-6 w-6" onClick={() => t.setDialog({ kind: 'board' })} aria-label="New board" title="New board"><Plus className="h-3.5 w-3.5" /></IconButton>
        </div>
        <div className="thin-scroll mt-1 flex-1 space-y-px overflow-y-auto px-3">
          {[...t.db.boards].sort((a, b) => a.position - b.position).map(b => {
            const cards = t.cardsOf(b.id), done = cards.filter(t.isDone).length;
            const active = b.id === t.boardId;
            return (
              <button key={b.id} onClick={() => t.setBoardId(b.id)}
                className={cn('flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13.5px] transition-colors', active ? 'bg-[#ececef] font-medium text-ink' : 'text-ink-2 hover:bg-hover')}>
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: b.color }} />
                <span className="flex-1 truncate">{b.name}</span>
                <span className="text-[11.5px] text-ink-3 tabular">{cards.length ? Math.round((done / cards.length) * 100) : 0}%</span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-line p-2">
          <Menu align="left" width={220} trigger={open => (
            <button onClick={open} className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-hover">
              <Avatar member={t.me} size={26} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{t.me.display_name}</span>
                <span className="flex items-center gap-1.5 text-[11.5px] text-ink-3"><span className={cn('h-1.5 w-1.5 rounded-full', t.live ? 'bg-[#16a34a]' : 'bg-[#d4d4d8]')} />{t.live ? 'Synced' : 'Connecting'}</span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-ink-3" />
            </button>
          )} items={[
            { label: 'Keyboard shortcuts', icon: Keyboard, hint: '?', onClick: () => setHelp(true) },
            { divider: true, label: '' },
            { label: 'Sign out', icon: LogOut, onClick: () => { const f = document.getElementById('signout-form') as HTMLFormElement | null; f?.requestSubmit(); } },
          ]} />
          <form id="signout-form" action="/auth/signout" method="post" className="hidden" />
        </div>
      </aside>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/20 lg:hidden" onClick={() => setMobileOpen(false)} />}

      <div className="lg:pl-[236px]">
        <Topbar onMenu={() => setMobileOpen(true)} />
        <main className="px-3 pt-4 pb-24 sm:px-6 sm:pt-5 lg:px-8">
          {t.error ? (
            <div className="surface mx-auto mt-10 max-w-md p-8 text-center">
              <h2 className="text-[15px]">Couldn&apos;t load the tracker</h2>
              <p className="mt-2 text-[13px] text-ink-3">{t.error}</p>
              <Button className="mt-5" onClick={() => t.reload()}>Try again</Button>
            </div>
          ) : children}
        </main>
      </div>

      <CardSheet />
      <CreateCardModal />
      <Dialogs />
      <CommandPalette />
      <BulkBar />
      {help && <ShortcutsHelp onClose={() => setHelp(false)} />}
    </div>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const t = useTracker();
  const path = usePathname();
  const page = NAV.find(n => path.startsWith(n.href))?.label ?? '';
  const b = t.board;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur">
      <div className="flex h-14 items-center gap-1.5 px-3 sm:gap-2 sm:px-6 lg:px-8">
        <IconButton className="lg:hidden" onClick={onMenu} aria-label="Open menu"><MenuIcon className="h-4 w-4" /></IconButton>
        <span className="hidden text-[13.5px] text-ink-3 sm:inline">{page}</span>
        {b && <>
          <span className="hidden text-ink-3 sm:inline">/</span>
          <Menu align="left" width={240} trigger={open => (
            <button onClick={open} className="flex h-7 items-center gap-1.5 rounded-md px-1.5 text-[13.5px] font-medium text-ink hover:bg-hover">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: b.color }} />
              <span className="max-w-[40vw] truncate">{b.name}</span><ChevronDown className="h-3.5 w-3.5 text-ink-3" />
            </button>
          )} items={[
            ...[...t.db.boards].sort((x, y) => x.position - y.position).map(x => ({ label: x.name, hint: x.id === b.id ? '✓' : undefined, onClick: () => t.setBoardId(x.id) })),
            { divider: true, label: '' },
            { label: 'New board', icon: Plus, onClick: () => t.setDialog({ kind: 'board' }) },
            { label: 'Edit board', icon: Pencil, onClick: () => t.setDialog({ kind: 'board', board: b }) },
            { label: 'Add column', icon: Columns3, onClick: () => t.setDialog({ kind: 'column', boardId: b.id }) },
            { divider: true, label: '' },
            { label: 'Delete board', icon: Trash2, danger: true, onClick: () => t.setDialog({
              kind: 'confirm', title: `Delete “${b.name}”?`, danger: true, typeToConfirm: b.name, confirmLabel: 'Delete board',
              body: `This permanently deletes the board and its ${t.cardsOf(b.id).length} cards, checklists and comments. Activity history is kept.`,
              onConfirm: () => { t.actions.deleteBoard(b.id); },
            }) },
          ]} />
        </>}
        <div className="flex-1" />
        <button onClick={() => t.setPaletteOpen(true)} aria-label="Search cards"
          className="hidden h-8 w-full max-w-xs items-center gap-2 rounded-md border border-line-strong bg-white px-2.5 text-[13px] text-ink-3 shadow-xs transition-colors hover:border-[#c4c4cb] md:flex">
          <Search className="h-3.5 w-3.5" /><span className="flex-1 text-left">Search cards…</span><Kbd>⌘K</Kbd>
        </button>
        <IconButton className="md:hidden" onClick={() => t.setPaletteOpen(true)} aria-label="Search"><Search className="h-4 w-4" /></IconButton>
        <NotificationBell />
        <Button variant="primary" onClick={() => t.newCard({})} disabled={!b} aria-label="New card"><Plus className="h-3.5 w-3.5" /><span className="hidden sm:inline">New card</span><span className="ml-0.5 hidden text-[11px] text-white/60 lg:inline">C</span></Button>
      </div>
    </header>
  );
}

function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  const rows: [string, string[]][] = [
    ['Search cards & commands', ['⌘', 'K']], ['Search (alt)', ['/']], ['New card', ['C']],
    ['Go to dashboard', ['G', 'D']], ['Go to board', ['G', 'B']], ['Go to list', ['G', 'L']], ['Go to calendar', ['G', 'K']], ['Go to people', ['G', 'P']], ['Go to activity', ['G', 'A']],
    ['Select a range of cards', ['Shift', 'Click']], ['Clear selection / close', ['Esc']], ['Save from the new-card form', ['⌘', 'Enter']],
  ];
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose} width={420}>
      <div className="divide-y divide-line">
        {rows.map(([l, keys]) => (
          <div key={l} className="flex items-center justify-between py-2 text-[13px] text-ink-2">{l}<span className="flex gap-1">{keys.map(k => <Kbd key={k}>{k}</Kbd>)}</span></div>
        ))}
      </div>
    </Modal>
  );
}

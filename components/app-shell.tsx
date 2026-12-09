'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Activity, CalendarDays, ChevronDown, ChevronsUpDown, Columns3, Keyboard, KanbanSquare, LayoutDashboard, LogOut, Menu as MenuIcon, Pencil, Plus, Rows3, Search, Trash2, Users, X, Layout, Rocket, Folder } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar, Button, IconButton, Kbd, Menu, Modal, modKey } from './ui';
import { cn } from '@/lib/utils';
import { CardSheet } from './card-sheet';
import { CreateCardModal } from './create-card';
import { Dialogs } from './dialogs';
import { CommandPalette } from './command-palette';
import { BulkBar } from './bulk-bar';
import { NotificationBell } from './notifications';
import { THEME_ICONS, ThemeButton, useTheme } from './theme';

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
  const theme = useTheme();
  const path = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => setMobileOpen(false), [path]);
  useEffect(() => { t.clearSelection(); }, [path, t.boardId]); // eslint-disable-line react-hooks/exhaustive-deps
  // fresh filters on every page, unless we arrived from a dashboard drill-down
  const firstPath = useRef(true);
  useEffect(() => { if (firstPath.current) { firstPath.current = false; return; } t.onPageChange(); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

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
      <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col border-r border-line bg-white/95 backdrop-blur-xl transition-transform lg:translate-x-0',
        mobileOpen ? 'translate-x-0 shadow-modal' : '-translate-x-full')}>
        <div className="flex h-[72px] items-center justify-between px-5">
          <Link href="/dashboard" className="flex items-center"><Image src="/logo.png" alt="Global Teams AI" width={150} height={85} priority className="h-11 w-auto dark:hidden" /><Image src="/logo-light.png" alt="Global Teams AI" width={150} height={85} priority className="hidden h-11 w-auto dark:block" /></Link>
          <IconButton className="lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X className="h-4 w-4" /></IconButton>
        </div>

        <nav className="space-y-0.5 px-3 pt-2">
          {NAV.map(({ href, label, icon: I }) => {
            const active = path.startsWith(href);
            return (
              <Link key={href} href={href} className={cn('flex h-10 items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-colors',
                active ? 'bg-navy-900 text-white shadow-lift' : 'text-ink-2 hover:bg-hover hover:text-navy-900')}>
                <I className={cn('h-[18px] w-[18px]', active ? 'text-brand-300' : 'text-ink-3')} />{label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-7 flex items-center justify-between px-6">
          <span className="text-[11px] font-bold tracking-widest text-ink-3 uppercase">Boards</span>
          <IconButton className="h-6 w-6" onClick={() => t.setDialog({ kind: 'board' })} aria-label="New board" title="New board"><Plus className="h-3.5 w-3.5" /></IconButton>
        </div>
        <div className="thin-scroll mt-2 flex-1 space-y-0.5 overflow-y-auto px-3">
          {[...t.db.boards].sort((a, b) => a.position - b.position).map(b => {
            const cards = t.cardsOf(b.id), done = cards.filter(t.isDone).length;
            const active = b.id === t.boardId;
            const I = BOARD_ICONS[b.icon] || Layout;
            return (
              <button key={b.id} onClick={() => t.setBoardId(b.id)}
                className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors', active ? 'bg-[#eef2f7]' : 'hover:bg-hover')}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white" style={{ background: b.color }}><I className="h-3.5 w-3.5" /></span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-[13px]', active ? 'font-semibold text-navy-900' : 'font-medium text-ink-2')}>{b.name}</span>
                  <span className="mt-1 block h-1 overflow-hidden rounded-full bg-[#e3e8ef]"><span className="block h-full rounded-full" style={{ width: `${cards.length ? (done / cards.length) * 100 : 0}%`, background: b.color }} /></span>
                </span>
                <span className="text-[11px] font-semibold text-ink-3 tabular">{done}/{cards.length}</span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-line p-3">
          <Menu align="left" width={220} trigger={open => (
            <button onClick={open} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-hover">
              <Avatar member={t.me} size={34} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-navy-900">{t.me.display_name}</span>
                <span className="block truncate text-[11.5px] text-ink-3">{t.me.title || (t.me.role === 'admin' ? 'Admin' : 'Team member')}</span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-ink-3" />
            </button>
          )} items={[
            { label: 'Keyboard shortcuts', icon: Keyboard, hint: 'Shift + /', onClick: () => setHelp(true) },
            { divider: true, label: '' },
            ...(['light', 'dark', 'system'] as const).map(m => ({ label: m === 'system' ? 'Match my device' : m === 'dark' ? 'Dark mode' : 'Light mode', icon: THEME_ICONS[m], hint: theme.pref === m ? '✓' : undefined, onClick: () => theme.set(m) })),
            { divider: true, label: '' },
            { label: 'Sign out', icon: LogOut, onClick: () => { const f = document.getElementById('signout-form') as HTMLFormElement | null; f?.requestSubmit(); } },
          ]} />
          <form id="signout-form" action="/auth/signout" method="post" className="hidden" />
        </div>
      </aside>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/20 lg:hidden" onClick={() => setMobileOpen(false)} />}

      <div className="lg:pl-[256px]">
        <Topbar onMenu={() => setMobileOpen(true)} theme={theme} />
        <main className="px-3 pt-4 pb-24 sm:px-6 sm:pt-6 lg:px-8">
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

function Topbar({ onMenu, theme }: { onMenu: () => void; theme: ReturnType<typeof useTheme> }) {
  const t = useTracker();
  const path = usePathname();
  const page = NAV.find(n => path.startsWith(n.href))?.label ?? '';
  const b = t.board;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-xl">
      <div className="flex h-[72px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <IconButton className="lg:hidden" onClick={onMenu} aria-label="Open menu"><MenuIcon className="h-5 w-5" /></IconButton>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold tracking-wider text-ink-3 uppercase">{page}</div>
          {b ? (
            <Menu align="left" width={250} trigger={open => (
              <button onClick={open} className="-ml-1 flex max-w-[60vw] items-center gap-1.5 rounded-lg px-1 py-0.5 text-left hover:bg-hover sm:max-w-none">
                <span className="truncate font-display text-[17px] font-bold text-navy-900 sm:text-lg">{b.name}</span>
                <ChevronsUpDown className="h-4 w-4 shrink-0 text-ink-3" />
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
          ) : <span className="font-display text-lg font-bold text-navy-900">No board</span>}
        </div>
        <div className="flex-1" />
        <button onClick={() => t.setPaletteOpen(true)} aria-label="Search cards"
          className="hidden h-10 w-full max-w-xs items-center gap-2 rounded-xl border border-line bg-[#f6f8fb] px-3 text-[13.5px] text-ink-3 transition-colors hover:border-line-strong hover:bg-white md:flex">
          <Search className="h-4 w-4" /><span className="flex-1 text-left">Search cards…</span><Kbd>{modKey()} K</Kbd>
        </button>
        <IconButton className="md:hidden" onClick={() => t.setPaletteOpen(true)} aria-label="Search"><Search className="h-4 w-4" /></IconButton>
        <ThemeButton theme={theme} />
        <NotificationBell />
        <Button variant="primary" onClick={() => t.newCard({})} disabled={!b} aria-label="New card"><Plus className="h-4 w-4" /><span className="hidden sm:inline">New card</span></Button>
      </div>
    </header>
  );
}

function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  const mod = modKey();
  const rows: [string, string[]][] = [
    ['Search cards & commands', [mod, 'K']], ['Search (alt)', ['/']], ['New card', ['C']],
    ['Go to dashboard', ['G', 'D']], ['Go to board', ['G', 'B']], ['Go to list', ['G', 'L']], ['Go to calendar', ['G', 'K']], ['Go to people', ['G', 'P']], ['Go to activity', ['G', 'A']],
    ['Select a range of cards', ['Shift', 'Click']], ['Select / unselect one card', [mod, 'Click']], ['Clear selection / close', ['Esc']], ['Save the new-card form', [mod, 'Enter']], ['Show this list', ['Shift', '/']],
  ];
  return (
    <Modal title="Keyboard shortcuts" subtitle={mod === '⌘' ? 'You’re on a Mac' : 'You’re on Windows / Linux, so use Ctrl'} onClose={onClose} width={440}>
      <div className="divide-y divide-line">
        {rows.map(([l, keys]) => (
          <div key={l} className="flex items-center justify-between py-2 text-[13px] text-ink-2">{l}<span className="flex gap-1">{keys.map(k => <Kbd key={k}>{k}</Kbd>)}</span></div>
        ))}
      </div>
    </Modal>
  );
}

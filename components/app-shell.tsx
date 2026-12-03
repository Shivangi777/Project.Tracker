'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Activity, ChevronsUpDown, Columns3, KanbanSquare, LayoutDashboard, LogOut, Menu as MenuIcon, Pencil, Plus, Rows3, Search, Trash2, Users, X, Layout, Rocket, Folder } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar, Button, IconButton, Menu } from './ui';
import { cn } from '@/lib/utils';
import { CardSheet, CreateCardSheet } from './card-sheet';
import { Dialogs } from './dialogs';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/board', label: 'Board', icon: KanbanSquare },
  { href: '/list', label: 'List', icon: Rows3 },
  { href: '/people', label: 'People', icon: Users },
  { href: '/activity', label: 'Activity', icon: Activity },
];
export const BOARD_ICONS: Record<string, React.ComponentType<{ className?: string }>> = { layout: Layout, rocket: Rocket, folder: Folder, kanban: KanbanSquare };

export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useTracker();
  const path = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => setMobileOpen(false), [path]);

  return (
    <div className="bg-mesh min-h-screen">
      {/* Sidebar */}
      <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-slate-200/70 bg-white/90 backdrop-blur-xl transition-transform lg:translate-x-0',
        mobileOpen ? 'translate-x-0 shadow-float' : '-translate-x-full')}>
        <div className="flex h-[72px] items-center justify-between px-5">
          <Link href="/dashboard" className="flex items-center"><Image src="/logo.png" alt="Global Teams AI" width={150} height={85} priority className="h-12 w-auto" /></Link>
          <IconButton className="lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X className="h-4 w-4" /></IconButton>
        </div>
        <div className="mx-4 mb-4 rounded-xl border border-brand-100 bg-gradient-to-br from-brand-50 to-white px-3 py-2.5">
          <div className="text-[10px] font-bold tracking-widest text-brand-600 uppercase">Project</div>
          <div className="text-sm font-semibold text-navy-900">Website migration</div>
          <div className="text-[11px] text-slate-500">gteams.ai → gteams-v2</div>
        </div>

        <nav className="space-y-0.5 px-3">
          {NAV.map(({ href, label, icon: I }) => {
            const active = path.startsWith(href);
            return (
              <Link key={href} href={href} className={cn('group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                active ? 'bg-navy-900 text-white shadow-lift' : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900')}>
                <I className={cn('h-[18px] w-[18px]', active ? 'text-brand-300' : 'text-slate-400 group-hover:text-brand-500')} />{label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-7 flex items-center justify-between px-6">
          <span className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">Boards</span>
          <IconButton className="h-6 w-6" onClick={() => t.setDialog({ kind: 'board' })} aria-label="New board" title="New board"><Plus className="h-3.5 w-3.5" /></IconButton>
        </div>
        <div className="scrollbar-thin mt-2 flex-1 space-y-0.5 overflow-y-auto px-3">
          {[...t.db.boards].sort((a, b) => a.position - b.position).map(b => {
            const cards = t.cardsOf(b.id), done = cards.filter(t.isDone).length;
            const I = BOARD_ICONS[b.icon] || Layout;
            const active = b.id === t.boardId;
            return (
              <button key={b.id} onClick={() => t.setBoardId(b.id)}
                className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition', active ? 'bg-slate-100' : 'hover:bg-slate-50')}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white" style={{ background: `linear-gradient(135deg, ${b.color}, ${b.color}cc)` }}><I className="h-3.5 w-3.5" /></span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-[13px]', active ? 'font-semibold text-navy-900' : 'font-medium text-slate-600')}>{b.name}</span>
                  <span className="mt-1 block h-1 overflow-hidden rounded-full bg-slate-200"><span className="block h-full rounded-full" style={{ width: `${cards.length ? (done / cards.length) * 100 : 0}%`, background: b.color }} /></span>
                </span>
                <span className="text-[11px] font-semibold text-slate-400 tabular-nums">{done}/{cards.length}</span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-slate-100 p-3">
          <div className="mb-2 flex items-center gap-2 px-2 text-[11px] text-slate-500">
            <span className={cn('h-2 w-2 rounded-full', t.live ? 'bg-emerald-500 shadow-[0_0_0_3px_rgb(16_185_129/0.2)]' : 'bg-slate-300')} />
            {t.live ? 'Live sync on' : 'Connecting…'}
          </div>
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <Avatar member={t.me} size={36} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-navy-900">{t.me.display_name}</div>
              <div className="truncate text-[11px] text-slate-500">{t.me.title || t.me.role}</div>
            </div>
            <form action="/auth/signout" method="post">
              <IconButton type="submit" title="Sign out" aria-label="Sign out"><LogOut className="h-4 w-4" /></IconButton>
            </form>
          </div>
        </div>
      </aside>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-navy-950/30 lg:hidden" onClick={() => setMobileOpen(false)} />}

      {/* Main */}
      <div className="lg:pl-[264px]">
        <Topbar onMenu={() => setMobileOpen(true)} />
        <main className="px-4 pt-5 pb-10 sm:px-6 lg:px-8">
          {t.error ? (
            <div className="panel mx-auto mt-10 max-w-lg p-8 text-center">
              <h2 className="text-lg font-bold">Couldn&apos;t load the tracker</h2>
              <p className="mt-2 text-sm text-slate-500">{t.error}</p>
              <p className="mt-2 text-xs text-slate-400">Check that schema.sql and seed.sql were run in Supabase and your account is on the team list.</p>
              <Button className="mt-5" onClick={() => t.reload()}>Try again</Button>
            </div>
          ) : children}
        </main>
      </div>

      <CardSheet />
      <CreateCardSheet />
      <Dialogs />
    </div>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const t = useTracker();
  const path = usePathname();
  const searchRef = useRef<HTMLInputElement>(null);
  const page = NAV.find(n => path.startsWith(n.href))?.label ?? '';
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); } };
    document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h);
  }, []);
  const b = t.board;
  return (
    <header className="glass sticky top-0 z-30 border-b border-slate-200/70">
      <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <IconButton className="lg:hidden" onClick={onMenu} aria-label="Open menu"><MenuIcon className="h-5 w-5" /></IconButton>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{page}</div>
          {b ? (
            <Menu align="left" width={240} trigger={open => (
              <button onClick={open} className="-ml-1 flex items-center gap-1.5 rounded-lg px-1 py-0.5 text-left hover:bg-slate-100">
                <span className="truncate font-display text-lg font-bold text-navy-900">{b.name}</span>
                <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            )} items={[
              ...[...t.db.boards].sort((x, y) => x.position - y.position).map(x => ({ label: (x.id === b.id ? '✓  ' : '     ') + x.name, onClick: () => t.setBoardId(x.id) })),
              { divider: true, label: '' },
              { label: 'New board', icon: Plus, onClick: () => t.setDialog({ kind: 'board' }) },
              { label: 'Edit board', icon: Pencil, onClick: () => t.setDialog({ kind: 'board', board: b }) },
              { label: 'Add column', icon: Columns3, onClick: () => t.setDialog({ kind: 'column', boardId: b.id }) },
              { divider: true, label: '' },
              { label: 'Delete board', icon: Trash2, danger: true, onClick: () => t.setDialog({
                kind: 'confirm', title: `Delete "${b.name}"?`, danger: true, typeToConfirm: b.name, confirmLabel: 'Delete board',
                body: `This permanently deletes the board, its ${t.cardsOf(b.id).length} cards, checklists and comments. Activity history is kept.`,
                onConfirm: () => { t.actions.deleteBoard(b.id); },
              }) },
            ]} />
          ) : <span className="font-display text-lg font-bold text-navy-900">No board</span>}
        </div>
        <div className="flex-1" />
        <div className="relative hidden w-full max-w-xs md:block">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input ref={searchRef} value={t.search} onChange={e => t.setSearch(e.target.value)} placeholder="Search cards…" aria-label="Search cards"
            className="field-input h-10 rounded-xl bg-slate-50/80 pr-12 pl-9" />
          <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md border border-slate-200 bg-white px-1.5 text-[10px] font-semibold text-slate-400">⌘K</kbd>
        </div>
        <Button variant="primary" onClick={() => t.newCard({})} disabled={!b}><Plus className="h-4 w-4" /><span className="hidden sm:inline">New card</span></Button>
      </div>
      <div className="px-4 pb-3 md:hidden">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={t.search} onChange={e => t.setSearch(e.target.value)} placeholder="Search cards…" aria-label="Search cards" className="field-input h-10 pl-9" />
        </div>
      </div>
    </header>
  );
}

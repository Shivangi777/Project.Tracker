'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getSupabase } from '@/lib/supabase/client';
import type { Board, Card, ChecklistItem, Column, Comment, DB, Dependency, Member, Notification } from '@/lib/types';
import { DEFAULT_COLUMNS } from '@/lib/constants';
import { positionBetween, todayStr } from '@/lib/utils';

export interface Filters { assignee: string; priority: string; section: string; category: string; change_type: string; label: string; status: string; }
export const EMPTY_FILTERS: Filters = { assignee: '', priority: '', section: '', category: '', change_type: '', label: '', status: '' };

type Dialog =
  | { kind: 'board'; board?: Board }
  | { kind: 'column'; column?: Column; boardId: string }
  | { kind: 'deleteColumn'; column: Column }
  | { kind: 'confirm'; title: string; body: string; confirmLabel?: string; danger?: boolean; typeToConfirm?: string; onConfirm: () => void | Promise<void> }
  | null;

const EMPTY_DB: DB = { team_members: [], boards: [], board_columns: [], cards: [], checklist_items: [], comments: [], activity_log: [], card_dependencies: [], notifications: [] };

function useTrackerState(me: Member) {
  const supabase = getSupabase();
  const [db, setDb] = useState<DB>(EMPTY_DB);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [boardId, setBoardIdState] = useState<string | null>(null);
  const [filters, setFiltersState] = useState<Filters>(EMPTY_FILTERS);
  const [search, setSearch] = useState('');
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  const [creating, setCreating] = useState<Partial<Card> | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [live, setLive] = useState(false);
  const [featuresReady, setFeaturesReady] = useState(true);
  // migration 003 (several assignees per card) — falls back to one assignee until it has been run
  const multiAssign = useRef(true);
  const [multiAssignReady, setMultiAssignReady] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [paletteOpen, setPaletteOpen] = useState(false);
  const lastSelected = useRef<string | null>(null);
  /** set when we navigate *with* filters on purpose (e.g. clicking a dashboard tile) */
  const keepFilters = useRef(false);

  /* ------------ load ------------ */
  const seenNotif = useRef<number | null>(null);
  const load = useCallback(async () => {
    const q = (t: string, order = 'position') => supabase.from(t).select('*').order(order, { ascending: true });
    const res = await Promise.all([
      supabase.from('team_members').select('id, username, display_name, role, color, title').eq('active', true).order('display_name'),
      q('boards'), q('board_columns'), q('cards'), q('checklist_items'),
      supabase.from('comments').select('*').order('created_at'),
      supabase.from('activity_log').select('*').order('id', { ascending: false }).limit(1500),
    ]);
    const bad = res.find(r => r.error);
    if (bad?.error) { setError(bad.error.message); setLoading(false); return; }
    // optional tables (migration 002) — the app still works without them
    const [deps, notifs, multi] = await Promise.all([
      supabase.from('card_dependencies').select('*'),
      supabase.from('notifications').select('*').order('id', { ascending: false }).limit(200),
      supabase.from('cards').select('assignee_ids').limit(1),
    ]);
    multiAssign.current = !multi.error;
    setMultiAssignReady(!multi.error);
    const [m, b, c, k, ch, co, a] = res.map(r => r.data ?? []);
    const notifications = (notifs.error ? [] : notifs.data ?? []) as Notification[];
    // pop a toast for notifications that arrived since the last load
    if (seenNotif.current !== null) {
      notifications.filter(n => n.id > seenNotif.current! && !n.read_at).slice(0, 3).reverse().forEach(n => toast(n.message, { icon: '🔔' }));
    }
    seenNotif.current = Math.max(seenNotif.current ?? 0, ...notifications.map(n => n.id), 0);
    setDb({ team_members: m as Member[], boards: b as Board[], board_columns: c as Column[], cards: (k as Card[]).map(x => ({ ...x, assignee_ids: x.assignee_ids?.length ? x.assignee_ids : x.assignee_id ? [x.assignee_id] : [] })), checklist_items: ch as ChecklistItem[], comments: co as Comment[], activity_log: a as DB['activity_log'],
      card_dependencies: (deps.error ? [] : deps.data ?? []) as Dependency[], notifications });
    setFeaturesReady(!deps.error && !notifs.error);
    setError(null);
    setLoading(false);
  }, [supabase]);

  const reloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reloadSoon = useCallback(() => {
    if (reloadTimer.current) clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(load, 300);
  }, [load]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('gt-tracker-ui') || '{}');
      if (saved.boardId) setBoardIdState(saved.boardId);
    } catch {}
    const params = new URLSearchParams(location.search);
    const c = params.get('card');
    if (c && /^[0-9a-f-]{36}$/i.test(c)) setOpenCardId(c);
    load();
    const ch = supabase.channel('tracker-live');
    ['boards', 'board_columns', 'cards', 'checklist_items', 'comments', 'activity_log', 'card_dependencies', 'notifications'].forEach(t =>
      ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => reloadSoon()));
    ch.subscribe((status: string) => setLive(status === 'SUBSCRIBED'));
    const onFocus = () => reloadSoon();
    window.addEventListener('focus', onFocus);
    return () => { supabase.removeChannel(ch); window.removeEventListener('focus', onFocus); };
  }, [load, reloadSoon, supabase]);

  // keep a valid board selected
  useEffect(() => {
    if (!db.boards.length) return;
    if (!boardId || !db.boards.some(b => b.id === boardId)) setBoardIdState([...db.boards].sort((a, b) => a.position - b.position)[0].id);
  }, [db.boards, boardId]);

  useEffect(() => {
    setSelected(prev => { const ids = new Set(db.cards.map(c => c.id)); const n = new Set([...prev].filter(x => ids.has(x))); return n.size === prev.size ? prev : n; });
  }, [db.cards]);

  useEffect(() => {
    try { localStorage.setItem('gt-tracker-ui', JSON.stringify({ boardId })); } catch {}
  }, [boardId]);

  /* ------------ selectors ------------ */
  const sel = useMemo(() => {
    const colById = new Map(db.board_columns.map(c => [c.id, c]));
    const memberById = new Map(db.team_members.map(m => [m.id, m]));
    const checklistByCard = new Map<string, ChecklistItem[]>();
    db.checklist_items.forEach(i => { const l = checklistByCard.get(i.card_id) || []; l.push(i); checklistByCard.set(i.card_id, l); });
    checklistByCard.forEach(l => l.sort((a, b) => a.position - b.position));
    const commentCount = new Map<string, number>();
    db.comments.forEach(c => commentCount.set(c.card_id, (commentCount.get(c.card_id) || 0) + 1));
    const isDone = (c: Card) => !!colById.get(c.column_id)?.is_done;
    const isOverdue = (c: Card) => !!c.due_date && !isDone(c) && c.due_date < todayStr();
    return {
      column: (id: string) => colById.get(id),
      member: (id?: string | null) => (id ? memberById.get(id) : undefined),
      memberName: (id?: string | null) => (id ? memberById.get(id)?.display_name ?? 'Former member' : 'System'),
      /** assignees of a card as members, in order */
      assignees: (c: Card) => c.assignee_ids.map(id => memberById.get(id)).filter(Boolean) as Member[],
      columnsOf: (bid: string | null) => db.board_columns.filter(c => c.board_id === bid).sort((a, b) => a.position - b.position),
      cardsOf: (bid: string | null) => db.cards.filter(c => c.board_id === bid),
      checklistOf: (cid: string) => checklistByCard.get(cid) || [],
      commentsOf: (cid: string) => db.comments.filter(c => c.card_id === cid).sort((a, b) => a.created_at.localeCompare(b.created_at)),
      commentCount: (cid: string) => commentCount.get(cid) || 0,
      isDone, isOverdue,
      blockersOf: (cid: string) => db.card_dependencies.filter(d => d.card_id === cid).map(d => db.cards.find(c => c.id === d.depends_on)).filter(Boolean) as Card[],
      blockingOf: (cid: string) => db.card_dependencies.filter(d => d.depends_on === cid).map(d => db.cards.find(c => c.id === d.card_id)).filter(Boolean) as Card[],
      openBlockers: (cid: string) => db.card_dependencies.filter(d => d.card_id === cid).map(d => db.cards.find(c => c.id === d.depends_on)).filter(c => c && !isDone(c)) as Card[],
      unread: db.notifications.filter(n => !n.read_at).length,
      sections: [...new Set(db.cards.map(c => c.section).filter(Boolean) as string[])].sort(),
      labels: [...new Set(db.cards.flatMap(c => c.labels || []))].sort(),
      categories: [...new Set(db.cards.map(c => c.category).filter(Boolean) as string[])].sort(),
    };
  }, [db]);

  const matches = useCallback((c: Card) => {
    const f = filters;
    if (f.assignee === '__none' && c.assignee_ids.length) return false;
    if (f.assignee && f.assignee !== '__none' && !c.assignee_ids.includes(f.assignee)) return false;
    if (f.priority && c.priority !== f.priority) return false;
    if (f.section && c.section !== f.section) return false;
    if (f.category && c.category !== f.category) return false;
    if (f.change_type && c.change_type !== f.change_type) return false;
    if (f.label && !(c.labels || []).includes(f.label)) return false;
    if (f.status === 'open' && sel.isDone(c)) return false;
    if (f.status === 'done' && !sel.isDone(c)) return false;
    if (f.status === 'overdue' && !sel.isOverdue(c)) return false;
    if (f.status === 'active') { const col = sel.column(c.column_id); if (!col || col.is_done || sel.columnsOf(col.board_id)[0]?.id === col.id) return false; }
    if (search) {
      const q = search.toLowerCase();
      const hay = [c.title, c.description, c.section, c.category, c.change_notes, (c.labels || []).join(' '), c.assignee_ids.map(sel.memberName).join(' ')].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }, [filters, search, sel]);
  const visibleCards = useCallback((bid: string | null) => db.cards.filter(c => c.board_id === bid && matches(c)), [db.cards, matches]);
  const filtersActive = Object.values(filters).some(Boolean) || !!search;

  /* ------------ mutations ------------ */
  const run = useCallback(async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | null> => {
    try {
      const r = await fn();
      if (ok) toast.success(ok);
      reloadSoon();
      return r;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Something went wrong';
      toast.error(msg.includes('JWT') ? 'Your session expired — please sign in again.' : msg);
      reloadSoon();
      return null;
    }
  }, [reloadSoon]);

  const must = <T,>({ data, error }: { data: T | null; error: { message: string } | null }) => { if (error) throw new Error(error.message); return data as T; };

  /** local copy keeps assignee_id = first assignee; the DB gets assignee_ids (or assignee_id before migration 003) */
  const withAssignees = (patch: Partial<Card>): Partial<Card> =>
    patch.assignee_ids ? { ...patch, assignee_ids: [...new Set(patch.assignee_ids)], assignee_id: patch.assignee_ids[0] ?? null } : patch;
  const toDb = (patch: Partial<Card>): Record<string, unknown> => {
    if (!('assignee_ids' in patch)) return patch;
    const { assignee_ids, assignee_id: _ignored, ...rest } = withAssignees(patch); void _ignored;
    if (multiAssign.current) return { ...rest, assignee_ids };
    if ((assignee_ids?.length ?? 0) > 1) toast.warning('Only the first person was saved — run migration_003 in Supabase to assign several people.');
    return { ...rest, assignee_id: assignee_ids?.[0] ?? null };
  };

  const patchLocal = (table: keyof DB, id: string, patch: Record<string, unknown>) =>
    setDb(d => ({ ...d, [table]: (d[table] as { id: string | number }[]).map(r => (r.id === id ? { ...r, ...patch } : r)) }));
  const removeLocal = (table: keyof DB, id: string) =>
    setDb(d => ({ ...d, [table]: (d[table] as { id: string | number }[]).filter(r => r.id !== id) }));

  const actions = {
    async createBoard(row: { name: string; description: string | null; color: string; icon: string }, withDefaults: boolean) {
      return run(async () => {
        const b = must<Board>(await supabase.from('boards').insert({ ...row, position: Math.max(0, ...db.boards.map(x => x.position)) + 1 }).select().single());
        if (withDefaults) must(await supabase.from('board_columns').insert(DEFAULT_COLUMNS.map(([name, color, is_done], i) => ({ board_id: b.id, name, color, is_done, position: i }))));
        setBoardIdState(b.id);
        await load();
        return b;
      }, 'Board created');
    },
    updateBoard: (id: string, patch: Partial<Board>) => run(async () => { patchLocal('boards', id, patch); must(await supabase.from('boards').update(patch).eq('id', id)); }, 'Board updated'),
    deleteBoard: (id: string) => run(async () => { must(await supabase.from('boards').delete().eq('id', id)); removeLocal('boards', id); }, 'Board deleted'),

    createColumn: (row: Partial<Column> & { board_id: string }) => run(async () => {
      const cols = sel.columnsOf(row.board_id);
      must(await supabase.from('board_columns').insert({ ...row, position: positionBetween(cols, cols.length) }));
      await load();
    }, 'Column added'),
    updateColumn: (id: string, patch: Partial<Column>) => run(async () => { patchLocal('board_columns', id, patch); must(await supabase.from('board_columns').update(patch).eq('id', id)); }),
    deleteColumn: (col: Column, moveTo: string | null) => run(async () => {
      if (moveTo) {
        const list = db.cards.filter(c => c.column_id === moveTo).sort((a, b) => a.position - b.position);
        let p = positionBetween(list, list.length);
        for (const c of db.cards.filter(c => c.column_id === col.id)) { must(await supabase.from('cards').update({ column_id: moveTo, position: p }).eq('id', c.id)); p += 1000; }
      }
      must(await supabase.from('board_columns').delete().eq('id', col.id));
      await load();
    }, 'Column deleted'),
    moveColumn: (col: Column, dir: -1 | 1) => {
      const cols = sel.columnsOf(col.board_id).filter(c => c.id !== col.id);
      const idx = sel.columnsOf(col.board_id).findIndex(c => c.id === col.id) + dir;
      const position = positionBetween(cols, Math.max(0, Math.min(cols.length, idx)));
      return run(async () => { patchLocal('board_columns', col.id, { position }); must(await supabase.from('board_columns').update({ position }).eq('id', col.id)); });
    },

    createCard: (row: Partial<Card> & { board_id: string; column_id: string; title: string }, checklist: string[] = []) => run(async () => {
      const list = db.cards.filter(c => c.column_id === row.column_id).sort((a, b) => a.position - b.position);
      const card = must<Card>(await supabase.from('cards').insert({ ...toDb(row), position: row.position ?? positionBetween(list, list.length) }).select().single());
      const items = checklist.map(t => t.trim()).filter(Boolean);
      if (items.length) must(await supabase.from('checklist_items').insert(items.map((text, i) => ({ card_id: card.id, text, position: (i + 1) * 1000 }))));
      await load();
      return card;
    }, 'Card created'),
    updateCard: (id: string, patch: Partial<Card>, ok?: string) => run(async () => {
      patchLocal('cards', id, withAssignees(patch));
      must(await supabase.from('cards').update(toDb(patch)).eq('id', id));
    }, ok),
    moveCard: (id: string, column_id: string, position: number) => run(async () => {
      const blockers = sel.openBlockers(id);
      if (sel.column(column_id)?.is_done && blockers.length) toast.warning(`Heads up: still blocked by “${blockers[0].title}”${blockers.length > 1 ? ` and ${blockers.length - 1} more` : ''}`);
      patchLocal('cards', id, { column_id, position });
      must(await supabase.from('cards').update({ column_id, position }).eq('id', id));
    }),
    deleteCard: (id: string) => run(async () => { removeLocal('cards', id); must(await supabase.from('cards').delete().eq('id', id)); }, 'Card deleted'),
    duplicateCard: (id: string) => run(async () => {
      const c = db.cards.find(x => x.id === id)!;
      const { title, description, section, category, change_type, change_notes, old_url, new_url, priority, labels, start_date, due_date, board_id, column_id, assignee_ids } = c;
      const nc = must<Card>(await supabase.from('cards').insert(toDb({ title: `${title} (copy)`, description, section, category, change_type, change_notes, old_url, new_url, priority, labels, start_date, due_date, board_id, column_id, assignee_ids, position: c.position + 1 })).select().single());
      const items = sel.checklistOf(id);
      if (items.length) must(await supabase.from('checklist_items').insert(items.map(i => ({ card_id: nc.id, text: i.text, position: i.position }))));
      await load();
      return nc;
    }, 'Card duplicated'),

    addChecklist: (card_id: string, text: string) => run(async () => {
      const items = sel.checklistOf(card_id);
      const row = must<ChecklistItem>(await supabase.from('checklist_items').insert({ card_id, text, position: positionBetween(items, items.length) }).select().single());
      setDb(d => ({ ...d, checklist_items: [...d.checklist_items, row] }));
    }),
    updateChecklist: (id: string, patch: Partial<ChecklistItem>) => run(async () => { patchLocal('checklist_items', id, patch); must(await supabase.from('checklist_items').update(patch).eq('id', id)); }),
    deleteChecklist: (id: string) => run(async () => { removeLocal('checklist_items', id); must(await supabase.from('checklist_items').delete().eq('id', id)); }),

    addComment: (card_id: string, body: string) => run(async () => {
      const row = must<Comment>(await supabase.from('comments').insert({ card_id, body }).select().single());
      setDb(d => ({ ...d, comments: [...d.comments, row] }));
    }),
    updateComment: (id: string, body: string) => run(async () => { patchLocal('comments', id, { body }); must(await supabase.from('comments').update({ body }).eq('id', id)); }),
    deleteComment: (id: string) => run(async () => { removeLocal('comments', id); must(await supabase.from('comments').delete().eq('id', id)); }),

    /* ---- dependencies ---- */
    addDependency: (card_id: string, depends_on: string) => run(async () => {
      must(await supabase.from('card_dependencies').insert({ card_id, depends_on }));
      setDb(d => ({ ...d, card_dependencies: [...d.card_dependencies, { card_id, depends_on, created_by: me.id, created_at: new Date().toISOString() }] }));
    }, 'Dependency added'),
    removeDependency: (card_id: string, depends_on: string) => run(async () => {
      setDb(d => ({ ...d, card_dependencies: d.card_dependencies.filter(x => !(x.card_id === card_id && x.depends_on === depends_on)) }));
      must(await supabase.from('card_dependencies').delete().eq('card_id', card_id).eq('depends_on', depends_on));
    }),

    /* ---- notifications ---- */
    markRead: (ids: number[]) => run(async () => {
      if (!ids.length) return;
      const now = new Date().toISOString();
      setDb(d => ({ ...d, notifications: d.notifications.map(n => (ids.includes(n.id) ? { ...n, read_at: now } : n)) }));
      must(await supabase.from('notifications').update({ read_at: now }).in('id', ids));
    }),

    /* ---- bulk ---- */
    bulkUpdate: (ids: string[], patch: Partial<Card>, ok?: string) => run(async () => {
      setDb(d => ({ ...d, cards: d.cards.map(c => (ids.includes(c.id) ? { ...c, ...withAssignees(patch) } : c)) }));
      must(await supabase.from('cards').update(toDb(patch)).in('id', ids));
    }, ok ?? `Updated ${ids.length} card${ids.length === 1 ? '' : 's'}`),
    /** add one person to every selected card (keeps existing assignees); null = unassign everyone */
    bulkAssign: (ids: string[], memberId: string | null) => run(async () => {
      for (const id of ids) {
        const c = db.cards.find(x => x.id === id); if (!c) continue;
        const next = memberId ? (c.assignee_ids.includes(memberId) ? null : [...c.assignee_ids, memberId]) : (c.assignee_ids.length ? [] : null);
        if (!next) continue;
        patchLocal('cards', id, withAssignees({ assignee_ids: next }));
        must(await supabase.from('cards').update(toDb({ assignee_ids: next })).eq('id', id));
      }
    }, memberId ? `Assigned ${sel.memberName(memberId)} to ${ids.length} card${ids.length === 1 ? '' : 's'}` : `Unassigned ${ids.length} card${ids.length === 1 ? '' : 's'}`),
    bulkMove: (ids: string[], column_id: string) => run(async () => {
      const col = sel.column(column_id);
      const list = db.cards.filter(c => c.column_id === column_id);
      let p = Math.max(0, ...list.map(c => c.position)) + 1000;
      const moves = ids.map(id => { const c = db.cards.find(x => x.id === id)!; return { id, board_id: c.board_id, position: (p += 1000) }; });
      setDb(d => ({ ...d, cards: d.cards.map(c => { const m = moves.find(x => x.id === c.id); return m && c.board_id === col?.board_id ? { ...c, column_id, position: m.position } : c; }) }));
      for (const m of moves) {
        if (m.board_id !== col?.board_id) continue; // status must belong to the card's board
        must(await supabase.from('cards').update({ column_id, position: m.position }).eq('id', m.id));
      }
    }, `Moved ${ids.length} card${ids.length === 1 ? '' : 's'}`),
    bulkLabel: (ids: string[], label: string) => run(async () => {
      for (const id of ids) {
        const c = db.cards.find(x => x.id === id); if (!c || c.labels.includes(label)) continue;
        const labels = [...c.labels, label];
        patchLocal('cards', id, { labels });
        must(await supabase.from('cards').update({ labels }).eq('id', id));
      }
    }, `Labelled ${ids.length} card${ids.length === 1 ? '' : 's'}`),
    bulkDelete: (ids: string[]) => run(async () => {
      setDb(d => ({ ...d, cards: d.cards.filter(c => !ids.includes(c.id)) }));
      must(await supabase.from('cards').delete().in('id', ids));
      setSelected(new Set());
    }, `Deleted ${ids.length} card${ids.length === 1 ? '' : 's'}`),
  };

  return {
    me, db, loading, error, live, reload: load, featuresReady, multiAssignReady,
    boardId, setBoardId: setBoardIdState, board: db.boards.find(b => b.id === boardId) ?? null,
    filters, setFilters: setFiltersState, search, setSearch, filtersActive, visibleCards, matches,
    openCardId, openCard: (id: string) => { setCreating(null); setOpenCardId(id); }, closeCard: () => setOpenCardId(null),
    creating, newCard: (defaults: Partial<Card> = {}) => { setOpenCardId(null); setCreating(defaults); }, closeCreate: () => setCreating(null),
    dialog, setDialog,
    paletteOpen, setPaletteOpen,
    /** apply filters and open a page, keeping those filters (used by dashboard drill-downs) */
    goWithFilters: (f: Partial<Filters>, navigate: () => void) => { keepFilters.current = true; setFiltersState({ ...EMPTY_FILTERS, ...f }); setSearch(''); navigate(); },
    /** called on every page change: clears filters unless a drill-down asked to keep them */
    onPageChange: () => {
      if (keepFilters.current) { keepFilters.current = false; return; }
      setFiltersState(EMPTY_FILTERS); setSearch('');
    },
    selected,
    /** toggle one card; shift+click selects the range in `ordered` */
    toggleSelect: (id: string, opts: { range?: boolean; ordered?: string[] } = {}) => {
      setSelected(prev => {
        const n = new Set(prev);
        if (opts.range && opts.ordered && lastSelected.current) {
          const a = opts.ordered.indexOf(lastSelected.current), b = opts.ordered.indexOf(id);
          if (a >= 0 && b >= 0) { opts.ordered.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(x => n.add(x)); return n; }
        }
        if (n.has(id)) n.delete(id); else n.add(id);
        lastSelected.current = id;
        return n;
      });
    },
    selectMany: (ids: string[], on = true) => setSelected(prev => { const n = new Set(prev); ids.forEach(i => (on ? n.add(i) : n.delete(i))); return n; }),
    clearSelection: () => { setSelected(new Set()); lastSelected.current = null; },
    ...sel, actions,
  };
}

export type Tracker = ReturnType<typeof useTrackerState>;
const Ctx = createContext<Tracker | null>(null);

export function TrackerProvider({ me, children }: { me: Member; children: React.ReactNode }) {
  const value = useTrackerState(me);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useTracker() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTracker outside provider');
  return v;
}

'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getSupabase } from '@/lib/supabase/client';
import type { Board, Card, ChecklistItem, Column, Comment, DB, Member } from '@/lib/types';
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

const EMPTY_DB: DB = { team_members: [], boards: [], board_columns: [], cards: [], checklist_items: [], comments: [], activity_log: [] };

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

  /* ------------ load ------------ */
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
    const [m, b, c, k, ch, co, a] = res.map(r => r.data ?? []);
    setDb({ team_members: m as Member[], boards: b as Board[], board_columns: c as Column[], cards: k as Card[], checklist_items: ch as ChecklistItem[], comments: co as Comment[], activity_log: a as DB['activity_log'] });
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
      if (saved.filters) setFiltersState({ ...EMPTY_FILTERS, ...saved.filters });
    } catch {}
    const params = new URLSearchParams(location.search);
    const c = params.get('card');
    if (c && /^[0-9a-f-]{36}$/i.test(c)) setOpenCardId(c);
    load();
    const ch = supabase.channel('tracker-live');
    ['boards', 'board_columns', 'cards', 'checklist_items', 'comments', 'activity_log'].forEach(t =>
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
    try { localStorage.setItem('gt-tracker-ui', JSON.stringify({ boardId, filters })); } catch {}
  }, [boardId, filters]);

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
      columnsOf: (bid: string | null) => db.board_columns.filter(c => c.board_id === bid).sort((a, b) => a.position - b.position),
      cardsOf: (bid: string | null) => db.cards.filter(c => c.board_id === bid),
      checklistOf: (cid: string) => checklistByCard.get(cid) || [],
      commentsOf: (cid: string) => db.comments.filter(c => c.card_id === cid).sort((a, b) => a.created_at.localeCompare(b.created_at)),
      commentCount: (cid: string) => commentCount.get(cid) || 0,
      isDone, isOverdue,
      sections: [...new Set(db.cards.map(c => c.section).filter(Boolean) as string[])].sort(),
      labels: [...new Set(db.cards.flatMap(c => c.labels || []))].sort(),
      categories: [...new Set(db.cards.map(c => c.category).filter(Boolean) as string[])].sort(),
    };
  }, [db]);

  const matches = useCallback((c: Card) => {
    const f = filters;
    if (f.assignee === '__none' && c.assignee_id) return false;
    if (f.assignee && f.assignee !== '__none' && c.assignee_id !== f.assignee) return false;
    if (f.priority && c.priority !== f.priority) return false;
    if (f.section && c.section !== f.section) return false;
    if (f.category && c.category !== f.category) return false;
    if (f.change_type && c.change_type !== f.change_type) return false;
    if (f.label && !(c.labels || []).includes(f.label)) return false;
    if (f.status === 'open' && sel.isDone(c)) return false;
    if (f.status === 'done' && !sel.isDone(c)) return false;
    if (f.status === 'overdue' && !sel.isOverdue(c)) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = [c.title, c.description, c.section, c.category, c.change_notes, (c.labels || []).join(' '), sel.memberName(c.assignee_id)].join(' ').toLowerCase();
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
      const card = must<Card>(await supabase.from('cards').insert({ ...row, position: row.position ?? positionBetween(list, list.length) }).select().single());
      const items = checklist.map(t => t.trim()).filter(Boolean);
      if (items.length) must(await supabase.from('checklist_items').insert(items.map((text, i) => ({ card_id: card.id, text, position: (i + 1) * 1000 }))));
      await load();
      return card;
    }, 'Card created'),
    updateCard: (id: string, patch: Partial<Card>, ok?: string) => run(async () => {
      patchLocal('cards', id, patch);
      must(await supabase.from('cards').update(patch).eq('id', id));
    }, ok),
    moveCard: (id: string, column_id: string, position: number) => run(async () => {
      patchLocal('cards', id, { column_id, position });
      must(await supabase.from('cards').update({ column_id, position }).eq('id', id));
    }),
    deleteCard: (id: string) => run(async () => { removeLocal('cards', id); must(await supabase.from('cards').delete().eq('id', id)); }, 'Card deleted'),
    duplicateCard: (id: string) => run(async () => {
      const c = db.cards.find(x => x.id === id)!;
      const { title, description, section, category, change_type, change_notes, old_url, new_url, priority, labels, start_date, due_date, board_id, column_id } = c;
      const nc = must<Card>(await supabase.from('cards').insert({ title: `${title} (copy)`, description, section, category, change_type, change_notes, old_url, new_url, priority, labels, start_date, due_date, board_id, column_id, position: c.position + 1 }).select().single());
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
  };

  return {
    me, db, loading, error, live, reload: load,
    boardId, setBoardId: setBoardIdState, board: db.boards.find(b => b.id === boardId) ?? null,
    filters, setFilters: setFiltersState, search, setSearch, filtersActive, visibleCards, matches,
    openCardId, openCard: (id: string) => { setCreating(null); setOpenCardId(id); }, closeCard: () => setOpenCardId(null),
    creating, newCard: (defaults: Partial<Card> = {}) => { setOpenCardId(null); setCreating(defaults); }, closeCreate: () => setCreating(null),
    dialog, setDialog,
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

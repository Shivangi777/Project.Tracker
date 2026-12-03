'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, MessageSquare, MoreHorizontal, Pencil, Plus, Trash2, KanbanSquare } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar, Chip, EmptyState, IconButton, Menu, PriorityIcon, Ring, Skeleton, Button } from './ui';
import { FilterBar } from './filter-bar';
import { CHANGE_TYPES, PRIORITY_META } from '@/lib/constants';
import { cn, dueInfo, positionBetween } from '@/lib/utils';
import type { Card, Column } from '@/lib/types';

export function BoardView() {
  const t = useTracker();
  const cols = t.columnsOf(t.boardId);
  const visible = t.visibleCards(t.boardId);
  const build = () => Object.fromEntries(cols.map(c => [c.id, visible.filter(x => x.column_id === c.id).sort((a, b) => a.position - b.position).map(x => x.id)]));
  const [items, setItems] = useState<Record<string, string[]>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const origin = useRef<string | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!activeId) setItems(build()); }, [t.db, t.filters, t.search, t.boardId, activeId]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const cardById = useMemo(() => new Map(t.db.cards.map(c => [c.id, c])), [t.db.cards]);
  const findCol = (id: string) => (id in items ? id : Object.keys(items).find(k => items[k].includes(id)));

  const onStart = (e: DragStartEvent) => { setActiveId(String(e.active.id)); origin.current = findCol(String(e.active.id)) ?? null; };
  const onOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const a = String(active.id), o = String(over.id);
    const from = findCol(a), to = findCol(o);
    if (!from || !to || from === to) return;
    setItems(prev => {
      const src = prev[from].filter(x => x !== a);
      const dst = [...prev[to]];
      const idx = o in prev ? dst.length : Math.max(0, dst.indexOf(o));
      dst.splice(idx, 0, a);
      return { ...prev, [from]: src, [to]: dst };
    });
  };
  const onEnd = ({ active, over }: DragEndEvent) => {
    const a = String(active.id);
    setActiveId(null);
    if (!over) { setItems(build()); return; }
    const col = findCol(a);
    if (!col) return;
    let list = items[col];
    const o = String(over.id);
    if (!(o in items) && list.includes(o) && o !== a) list = arrayMove(list, list.indexOf(a), list.indexOf(o));
    setItems(p => ({ ...p, [col]: list }));
    const others = list.filter(x => x !== a).map(id => cardById.get(id)!).filter(Boolean);
    const idx = list.indexOf(a);
    const position = positionBetween(others, idx);
    const card = cardById.get(a)!;
    if (card.column_id === col && list.join() === build()[col]?.join()) return;
    const target = t.column(col)!;
    if (target.wip_limit && card.column_id !== col && t.db.cards.filter(c => c.column_id === col).length >= target.wip_limit) {
      import('sonner').then(({ toast }) => toast.warning(`“${target.name}” is over its WIP limit of ${target.wip_limit}`));
    }
    t.actions.moveCard(a, col, position);
  };

  if (t.loading) return <div className="flex gap-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[60vh] w-[300px] shrink-0" />)}</div>;
  if (!t.board) return <EmptyState icon={KanbanSquare} title="No boards yet" body="Create your first board to start tracking work." action={<Button variant="primary" onClick={() => t.setDialog({ kind: 'board' })}><Plus className="h-4 w-4" />Create board</Button>} />;

  return (
    <>
      <FilterBar />
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onStart} onDragOver={onOver} onDragEnd={onEnd} onDragCancel={() => { setActiveId(null); setItems(build()); }}>
        <div className="scrollbar-thin -mx-4 flex items-start gap-4 overflow-x-auto px-4 pb-6 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8" style={{ minHeight: 'calc(100vh - 230px)' }}>
          {cols.map(col => <BoardColumn key={col.id} col={col} ids={items[col.id] ?? []} cardById={cardById} />)}
          <button onClick={() => t.setDialog({ kind: 'column', boardId: t.boardId! })}
            className="flex h-14 w-[300px] shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 text-sm font-semibold text-slate-400 transition hover:border-brand-300 hover:bg-white hover:text-brand-600">
            <Plus className="h-4 w-4" />Add column
          </button>
        </div>
        <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(.22,1,.36,1)' }}>
          {activeId && cardById.get(activeId) ? <CardTile card={cardById.get(activeId)!} overlay /> : null}
        </DragOverlay>
      </DndContext>
    </>
  );
}

function BoardColumn({ col, ids, cardById }: { col: Column; ids: string[]; cardById: Map<string, Card> }) {
  const t = useTracker();
  const { setNodeRef, isOver } = useDroppable({ id: col.id });
  const all = t.db.cards.filter(c => c.column_id === col.id).length;
  const over = col.wip_limit && all > col.wip_limit;
  const [adding, setAdding] = useState(false);
  const cols = t.columnsOf(col.board_id);
  const idx = cols.findIndex(c => c.id === col.id);
  return (
    <section className="flex max-h-[calc(100vh-190px)] w-[300px] shrink-0 flex-col rounded-2xl bg-slate-200/40 ring-1 ring-slate-200/60">
      <div className="h-1 rounded-t-2xl" style={{ background: col.color }} />
      <header className="flex items-center gap-2 px-3.5 pt-3 pb-2">
        {col.is_done ? <CheckCircle2 className="h-4 w-4" style={{ color: col.color }} /> : <span className="h-2.5 w-2.5 rounded-full" style={{ background: col.color, boxShadow: `0 0 0 3px ${col.color}22` }} />}
        <h3 className="truncate text-sm font-bold">{col.name}</h3>
        <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums', over ? 'bg-red-100 text-red-600' : 'bg-white text-slate-500 shadow-soft')}>
          {ids.length !== all ? `${ids.length}/` : ''}{all}{col.wip_limit ? ` / ${col.wip_limit}` : ''}
        </span>
        <div className="flex-1" />
        <IconButton className="h-7 w-7" onClick={() => setAdding(true)} aria-label="Add card"><Plus className="h-4 w-4" /></IconButton>
        <Menu trigger={open => <IconButton className="h-7 w-7" onClick={open} aria-label="Column options"><MoreHorizontal className="h-4 w-4" /></IconButton>} items={[
          { label: 'Add card', icon: Plus, onClick: () => t.newCard({ column_id: col.id }) },
          { label: 'Edit column', icon: Pencil, onClick: () => t.setDialog({ kind: 'column', column: col, boardId: col.board_id }) },
          { label: 'Move left', icon: ArrowLeft, disabled: idx === 0, onClick: () => t.actions.moveColumn(col, -1) },
          { label: 'Move right', icon: ArrowRight, disabled: idx === cols.length - 1, onClick: () => t.actions.moveColumn(col, 1) },
          { divider: true, label: '' },
          { label: 'Delete column', icon: Trash2, danger: true, onClick: () => t.setDialog({ kind: 'deleteColumn', column: col }) },
        ]} />
      </header>
      <div ref={setNodeRef} className={cn('scrollbar-thin flex min-h-24 flex-1 flex-col gap-2.5 overflow-y-auto px-2.5 pt-1 pb-3 transition-colors', isOver && 'bg-brand-50/60')}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {ids.map(id => cardById.get(id) && <SortableCard key={id} card={cardById.get(id)!} />)}
        </SortableContext>
        {!ids.length && !adding && <div className="grid flex-1 place-items-center rounded-xl border-2 border-dashed border-slate-300/60 py-8 text-xs font-medium text-slate-400">Drop cards here</div>}
        {adding ? <QuickAdd col={col} onDone={() => setAdding(false)} /> : (
          <button onClick={() => setAdding(true)} className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-[13px] font-medium text-slate-500 transition hover:bg-white hover:text-navy-900 hover:shadow-soft">
            <Plus className="h-4 w-4" />Add card
          </button>
        )}
      </div>
    </section>
  );
}

function QuickAdd({ col, onDone }: { col: Column; onDone: () => void }) {
  const t = useTracker();
  const [v, setV] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  const add = async () => {
    const title = v.trim(); if (!title) return;
    setV('');
    await t.actions.createCard({ title, board_id: col.board_id, column_id: col.id });
    ref.current?.focus();
  };
  return (
    <div className="animate-pop rounded-xl bg-white p-2 shadow-lift ring-1 ring-brand-200">
      <textarea ref={ref} autoFocus rows={2} value={v} maxLength={300} data-noesc="1" placeholder="What needs doing?" onChange={e => setV(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(); } if (e.key === 'Escape') onDone(); }}
        className="w-full resize-none bg-transparent px-1.5 py-1 text-sm outline-none placeholder:text-slate-400" />
      <div className="flex items-center gap-1.5">
        <Button size="sm" variant="primary" onClick={add} disabled={!v.trim()}>Add</Button>
        <Button size="sm" variant="ghost" onClick={() => t.newCard({ column_id: col.id, title: v.trim() })}>More details</Button>
        <div className="flex-1" />
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  );
}

function SortableCard({ card }: { card: Card }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: card.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} {...attributes} {...listeners}
      className={cn('touch-manipulation', isDragging && 'opacity-30')}>
      <CardTile card={card} />
    </div>
  );
}

export function CardTile({ card, overlay }: { card: Card; overlay?: boolean }) {
  const t = useTracker();
  const done = t.isDone(card);
  const items = t.checklistOf(card.id);
  const itemsDone = items.filter(i => i.done).length;
  const comments = t.commentCount(card.id);
  const due = dueInfo(card.due_date, done);
  return (
    <article onClick={() => !overlay && t.openCard(card.id)} onKeyDown={e => e.key === 'Enter' && t.openCard(card.id)} tabIndex={0}
      className={cn('group relative cursor-pointer overflow-hidden rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-soft transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lift',
        overlay && 'rotate-[2deg] cursor-grabbing shadow-float ring-2 ring-brand-300')}>
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: PRIORITY_META[card.priority].color, opacity: card.priority === 'low' ? 0.4 : 0.9 }} />
      {(card.section || card.change_type) && (
        <div className="mb-2 flex flex-wrap gap-1">
          {card.section && <Chip color="#1593b8">{card.section}</Chip>}
          {card.change_type && <Chip>{CHANGE_TYPES[card.change_type]}</Chip>}
        </div>
      )}
      <h4 className={cn('text-[13.5px] leading-snug font-semibold', done ? 'text-slate-400 line-through decoration-slate-300' : 'text-navy-900')}>{card.title}</h4>
      {card.labels?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">{card.labels.slice(0, 4).map(l => <span key={l} className="text-[11px] font-medium text-slate-400">#{l}</span>)}</div>
      )}
      <div className="mt-3 flex items-center gap-2.5 text-[11px] font-medium text-slate-500">
        <span className="inline-flex items-center gap-1" title={`${PRIORITY_META[card.priority].label} priority`}><PriorityIcon p={card.priority} /></span>
        {due && (
          <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5',
            due.tone === 'bad' ? 'bg-red-50 text-red-600' : due.tone === 'warn' ? 'bg-amber-50 text-amber-700' : due.tone === 'soon' ? 'bg-sky-50 text-sky-700' : 'text-slate-500')}>
            <CalendarDays className="h-3 w-3" />{due.label}
          </span>
        )}
        {items.length > 0 && (
          <span className={cn('inline-flex items-center gap-1', itemsDone === items.length && 'text-emerald-600')} title="Checklist">
            <Ring value={itemsDone / items.length} size={14} stroke={2.5} color={itemsDone === items.length ? '#10b981' : '#1593b8'} />{itemsDone}/{items.length}
          </span>
        )}
        {comments > 0 && <span className="inline-flex items-center gap-1"><MessageSquare className="h-3 w-3" />{comments}</span>}
        <span className="flex-1" />
        <Avatar member={t.member(card.assignee_id)} size={24} />
      </div>
    </article>
  );
}

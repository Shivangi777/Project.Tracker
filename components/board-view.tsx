'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, CalendarDays, Lock, MessageSquare, MoreHorizontal, Pencil, Plus, Trash2, KanbanSquare, ListChecks } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar, AvatarStack, Button, Checkbox, EmptyState, IconButton, Menu, PriorityIcon, Skeleton, StatusDot, Tag } from './ui';
import { FilterBar } from './filter-bar';
import { cn, dueInfo, positionBetween } from '@/lib/utils';
import { PRIORITY_META } from '@/lib/constants';
import type { Card, Column } from '@/lib/types';

export function BoardView() {
  const t = useTracker();
  const cols = t.columnsOf(t.boardId);
  const visible = t.visibleCards(t.boardId);
  const build = () => Object.fromEntries(cols.map(c => [c.id, visible.filter(x => x.column_id === c.id).sort((a, b) => a.position - b.position).map(x => x.id)]));
  const [items, setItems] = useState<Record<string, string[]>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!activeId) setItems(build()); }, [t.db, t.filters, t.search, t.boardId, activeId]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const cardById = useMemo(() => new Map(t.db.cards.map(c => [c.id, c])), [t.db.cards]);
  const ordered = useMemo(() => cols.flatMap(c => items[c.id] ?? []), [cols, items]);
  const findCol = (id: string) => (id in items ? id : Object.keys(items).find(k => items[k].includes(id)));

  const onStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const a = String(active.id), o = String(over.id);
    const from = findCol(a), to = findCol(o);
    if (!from || !to || from === to) return;
    setItems(prev => {
      const dst = [...prev[to]];
      const idx = o in prev ? dst.length : Math.max(0, dst.indexOf(o));
      dst.splice(idx, 0, a);
      return { ...prev, [from]: prev[from].filter(x => x !== a), [to]: dst };
    });
  };
  const onEnd = ({ active, over }: DragEndEvent) => {
    const a = String(active.id);
    setActiveId(null);
    if (!over) { setItems(build()); return; }
    const col = findCol(a); if (!col) return;
    let list = items[col];
    const o = String(over.id);
    if (!(o in items) && list.includes(o) && o !== a) list = arrayMove(list, list.indexOf(a), list.indexOf(o));
    setItems(p => ({ ...p, [col]: list }));
    const card = cardById.get(a)!;
    if (card.column_id === col && list.join() === build()[col]?.join()) return;
    const others = list.filter(x => x !== a).map(id => cardById.get(id)!).filter(Boolean);
    const target = t.column(col)!;
    if (target.wip_limit && card.column_id !== col && t.db.cards.filter(c => c.column_id === col).length >= target.wip_limit)
      toast.warning(`“${target.name}” is over its limit of ${target.wip_limit}`);
    t.actions.moveCard(a, col, positionBetween(others, list.indexOf(a)));
  };

  if (t.loading) return <div className="flex gap-3">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[60vh] w-[284px] shrink-0" />)}</div>;
  if (!t.board) return <EmptyState icon={KanbanSquare} title="No boards yet" body="Create a board to start tracking work." action={<Button variant="primary" onClick={() => t.setDialog({ kind: 'board' })}><Plus className="h-3.5 w-3.5" />Create board</Button>} />;

  return (
    <>
      <FilterBar />
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onStart} onDragOver={onOver} onDragEnd={onEnd} onDragCancel={() => { setActiveId(null); setItems(build()); }}>
        <div className="thin-scroll -mx-3 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-3 pb-6 sm:-mx-6 sm:snap-none sm:px-6 lg:-mx-8 lg:px-8" style={{ minHeight: 'calc(100vh - 160px)' }}>
          {cols.map(col => <BoardColumn key={col.id} col={col} ids={items[col.id] ?? []} cardById={cardById} ordered={ordered} />)}
          <button onClick={() => t.setDialog({ kind: 'column', boardId: t.boardId! })}
            className="flex h-12 w-[296px] shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong text-[13px] font-semibold text-ink-3 transition-colors hover:border-brand-300 hover:bg-white hover:text-brand-700">
            <Plus className="h-4 w-4" />Add column
          </button>
        </div>
        <DragOverlay dropAnimation={{ duration: 150, easing: 'ease-out' }}>
          {activeId && cardById.get(activeId) ? <CardTile card={cardById.get(activeId)!} overlay ordered={[]} /> : null}
        </DragOverlay>
      </DndContext>
    </>
  );
}

function BoardColumn({ col, ids, cardById, ordered }: { col: Column; ids: string[]; cardById: Map<string, Card>; ordered: string[] }) {
  const t = useTracker();
  const { setNodeRef, isOver } = useDroppable({ id: col.id });
  const all = t.db.cards.filter(c => c.column_id === col.id).length;
  const over = col.wip_limit && all > col.wip_limit;
  const [adding, setAdding] = useState(false);
  const cols = t.columnsOf(col.board_id);
  const idx = cols.findIndex(c => c.id === col.id);
  const selCount = ids.filter(id => t.selected.has(id)).length;
  return (
    <section className="group/col flex max-h-[calc(100vh-170px)] w-[82vw] max-w-[296px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-[#e9eef4]/70 ring-1 ring-[#dfe5ec] sm:w-[296px]">
      <div className="h-1" style={{ background: col.color }} />
      <header className="flex h-11 items-center gap-2 px-3.5">
        {ids.length > 0 && (
          <span className={cn('-ml-0.5 transition-opacity', selCount ? 'opacity-100' : 'opacity-0 group-hover/col:opacity-100')}>
            <Checkbox label={`Select all in ${col.name}`} checked={selCount === ids.length} indeterminate={selCount > 0 && selCount < ids.length}
              onChange={() => t.selectMany(ids, selCount !== ids.length)} />
          </span>
        )}
        <StatusDot color={col.color} done={col.is_done} />
        <h3 className="truncate font-sans text-[13.5px] font-bold">{col.name}</h3>
        <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold tabular', over ? 'bg-red-100 text-red-600' : 'bg-white text-ink-3 shadow-xs')}>
          {ids.length !== all ? `${ids.length}/` : ''}{all}{col.wip_limit ? ` · max ${col.wip_limit}` : ''}
        </span>
        <div className="flex-1" />
        <IconButton className="h-6 w-6" onClick={() => setAdding(true)} aria-label={`Add card to ${col.name}`}><Plus className="h-3.5 w-3.5" /></IconButton>
        <Menu trigger={open => <IconButton className="h-6 w-6" onClick={open} aria-label="Column options"><MoreHorizontal className="h-3.5 w-3.5" /></IconButton>} items={[
          { label: 'Add card with details', icon: Plus, onClick: () => t.newCard({ column_id: col.id }) },
          { label: 'Edit column', icon: Pencil, onClick: () => t.setDialog({ kind: 'column', column: col, boardId: col.board_id }) },
          { label: 'Move left', icon: ArrowLeft, disabled: idx === 0, onClick: () => t.actions.moveColumn(col, -1) },
          { label: 'Move right', icon: ArrowRight, disabled: idx === cols.length - 1, onClick: () => t.actions.moveColumn(col, 1) },
          { divider: true, label: '' },
          { label: 'Delete column', icon: Trash2, danger: true, onClick: () => t.setDialog({ kind: 'deleteColumn', column: col }) },
        ]} />
      </header>
      <div ref={setNodeRef} className={cn('thin-scroll flex min-h-16 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2 transition-colors', isOver && 'bg-brand-50/70')}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {ids.map(id => cardById.get(id) && <SortableCard key={id} card={cardById.get(id)!} ordered={ordered} />)}
        </SortableContext>
        {adding ? <QuickAdd col={col} onDone={() => setAdding(false)} /> : (
          <button onClick={() => setAdding(true)} className="flex h-9 shrink-0 items-center gap-2 rounded-xl px-2.5 text-[13px] font-medium text-ink-3 transition hover:bg-white hover:text-navy-900 hover:shadow-xs">
            <Plus className="h-3.5 w-3.5" />Add card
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
    <div className="rounded-xl border border-brand-300 bg-white p-2 shadow-soft ring-4 ring-brand-100">
      <textarea ref={ref} autoFocus rows={2} value={v} maxLength={300} placeholder="Card title" onChange={e => setV(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); add(); } if (e.key === 'Escape') { e.preventDefault(); onDone(); } }}
        onBlur={() => { if (!v.trim()) onDone(); }}
        className="w-full resize-none bg-transparent text-[13.5px] outline-none placeholder:text-ink-3" />
      <div className="flex items-center gap-1">
        <Button size="sm" variant="primary" onMouseDown={e => e.preventDefault()} onClick={add} disabled={!v.trim()}>Add</Button>
        <Button size="sm" variant="ghost" onMouseDown={e => e.preventDefault()} onClick={() => { t.newCard({ column_id: col.id, title: v.trim() }); onDone(); }}>More options</Button>
      </div>
    </div>
  );
}

function SortableCard({ card, ordered }: { card: Card; ordered: string[] }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: card.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} {...attributes} {...listeners} className={cn(isDragging && 'opacity-40')}>
      <CardTile card={card} ordered={ordered} />
    </div>
  );
}

export function CardTile({ card, overlay, ordered }: { card: Card; overlay?: boolean; ordered: string[] }) {
  const t = useTracker();
  const done = t.isDone(card);
  const items = t.checklistOf(card.id);
  const itemsDone = items.filter(i => i.done).length;
  const comments = t.commentCount(card.id);
  const due = dueInfo(card.due_date, done);
  const selected = t.selected.has(card.id);
  const selecting = t.selected.size > 0;
  const blocked = done ? 0 : t.openBlockers(card.id).length;
  const onClick = (e: React.MouseEvent) => {
    if (overlay) return;
    if (e.shiftKey || e.metaKey || e.ctrlKey || selecting) { t.toggleSelect(card.id, { range: e.shiftKey, ordered }); return; }
    t.openCard(card.id);
  };
  return (
    <article onClick={onClick} onKeyDown={e => e.key === 'Enter' && t.openCard(card.id)} tabIndex={0} aria-selected={selected}
      className={cn('group relative cursor-pointer overflow-hidden rounded-xl border bg-white px-3.5 pt-3 pb-2.5 transition-[border-color,box-shadow]',
        selected ? 'border-brand-500 ring-2 ring-brand-200' : 'border-line shadow-soft hover:border-line-strong hover:shadow-lift',
        overlay && 'cursor-grabbing rotate-1 shadow-lift')}>
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: PRIORITY_META[card.priority].color, opacity: card.priority === 'low' ? 0.45 : 0.9 }} />
      <span className={cn('absolute top-2.5 right-2.5 transition-opacity', selected || selecting ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 max-sm:opacity-40')}>
        <Checkbox label="Select card" checked={selected} onChange={(_, e) => t.toggleSelect(card.id, { range: e.shiftKey, ordered })} />
      </span>
      <h4 className={cn('pr-6 font-sans text-[13.5px] leading-[1.4] font-semibold', done ? 'text-ink-3 line-through decoration-ink-3/40' : 'text-navy-900')}>{card.title}</h4>
      {(card.section || card.labels?.length > 0) && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {card.section && <Tag className="bg-brand-50 text-brand-700">{card.section}</Tag>}
          {card.labels?.slice(0, 3).map(l => <Tag key={l} className="gap-1"><span className="h-1.5 w-1.5 rounded-full bg-ink-3" />{l}</Tag>)}
        </div>
      )}
      <div className="mt-2.5 flex h-6 items-center gap-2.5 text-[11.5px] font-medium text-ink-3">
        <span title={card.priority}><PriorityIcon p={card.priority} size={13} /></span>
        {blocked > 0 && <span className="inline-flex items-center gap-1 font-medium text-[#b45309]" title={`Blocked by ${blocked} unfinished card${blocked > 1 ? 's' : ''}`}><Lock className="h-3 w-3" />Blocked</span>}
        {due && (
          <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5', due.tone === 'bad' ? 'bg-red-50 text-red-600' : due.tone === 'warn' ? 'bg-amber-50 text-amber-700' : due.tone === 'soon' ? 'bg-sky-50 text-sky-700' : '')}>
            <CalendarDays className="h-3 w-3" />{due.label}
          </span>
        )}
        {items.length > 0 && <span className={cn('inline-flex items-center gap-1 tabular', itemsDone === items.length && 'text-[#15803d]')}><ListChecks className="h-3 w-3" />{itemsDone}/{items.length}</span>}
        {comments > 0 && <span className="inline-flex items-center gap-1"><MessageSquare className="h-3 w-3" />{comments}</span>}
        <span className="flex-1" />
        <AvatarStack members={t.assignees(card)} size={22} />
      </div>
    </article>
  );
}

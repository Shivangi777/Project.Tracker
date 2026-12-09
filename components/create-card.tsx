'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, ListChecks, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTracker } from './tracker-provider';
import { Button, IconButton, Modal, modKey } from './ui';
import { AssigneePicker, CategoryPicker, ChangeTypePicker, DatePicker, LabelsPicker, PriorityPicker, SectionPicker, StatusPicker } from './pickers';
import { cn } from '@/lib/utils';
import type { Card } from '@/lib/types';

export function CreateCardModal() {
  const t = useTracker();
  const d = t.creating;
  const boardId = d?.board_id ?? t.boardId;
  const firstCol = t.columnsOf(boardId)[0]?.id;
  const [draft, setDraft] = useState<Partial<Card>>({});
  const [items, setItems] = useState<string[]>([]);
  const [itemText, setItemText] = useState('');
  const [showChecklist, setShowChecklist] = useState(false);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);

  const reset = (keepProps: boolean) => {
    setDraft(x => keepProps ? { ...x, title: '', description: null } : { priority: 'medium', labels: [], column_id: firstCol, ...d });
    setItems([]); setItemText(''); setShowChecklist(false); setBusy(false);
    setTimeout(() => titleRef.current?.focus(), 0);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (d) reset(false); }, [d, firstCol]);
  useEffect(() => { const el = descRef.current; if (el) { el.style.height = 'auto'; el.style.height = Math.max(60, el.scrollHeight) + 'px'; } }, [draft.description]);

  const createRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!d) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); createRef.current(); } };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [d]);

  if (!d || !boardId) return null;
  const set = (p: Partial<Card>) => setDraft(x => ({ ...x, ...p }));
  const addItem = () => { const v = itemText.trim(); if (v) { setItems(l => [...l, v.slice(0, 500)]); setItemText(''); } };
  const create = async () => {
    const title = (draft.title ?? '').trim();
    if (!title) { titleRef.current?.focus(); return; }
    if (busy) return;
    setBusy(true);
    const pending = itemText.trim() ? [...items, itemText.trim()] : items;
    const card = await t.actions.createCard({ ...draft, title, description: draft.description?.trim() || null, board_id: boardId, column_id: draft.column_id || firstCol! }, pending);
    setBusy(false);
    if (!card) return;
    if (more) { toast.success(`Created “${title}”`); reset(true); }
    else { t.closeCreate(); }
  };
  createRef.current = create;

  return (
    <Modal bare width={680} onClose={t.closeCreate}>
      <div>
        <div className="flex items-center gap-1.5 px-5 pt-4 text-[12.5px] text-ink-3">
          <span className="rounded-md bg-[#eef2f6] px-2 py-0.5 font-semibold text-ink-2">{t.db.boards.find(b => b.id === boardId)?.name}</span>
          <ChevronRight className="h-3.5 w-3.5" /><span>New card</span>
          <div className="flex-1" />
          <IconButton onClick={t.closeCreate} aria-label="Close"><X className="h-4 w-4" /></IconButton>
        </div>

        <div className="px-5 pt-2">
          <textarea ref={titleRef} rows={1} placeholder="Card title" value={draft.title ?? ''} maxLength={300} aria-label="Card title" 
            onChange={e => set({ title: e.target.value.replace(/\n/g, '') })}
            onKeyDown={e => { if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); descRef.current?.focus(); } }}
            className="w-full resize-none bg-transparent font-display text-[20px] font-bold tracking-[-0.01em] text-navy-900 outline-none placeholder:text-ink-3/70" />
          <textarea ref={descRef} placeholder="Add a description…" value={draft.description ?? ''} maxLength={20000}
            onChange={e => set({ description: e.target.value })}
            className="mt-1 max-h-60 w-full resize-none bg-transparent text-[14px] leading-relaxed text-ink outline-none placeholder:text-ink-3" />

          {(showChecklist || items.length > 0) && (
            <div className="mt-1 mb-2 rounded-xl border border-line bg-[#fbfcfd]">
              <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 text-[12.5px] font-semibold text-ink-2">
                <ListChecks className="h-3.5 w-3.5" />Checklist<span className="font-normal text-ink-3">{items.length || ''}</span>
                <IconButton className="ml-auto h-7 w-7" title="Remove checklist" aria-label="Remove checklist"
                  onClick={() => { setItems([]); setItemText(''); setShowChecklist(false); }}><X className="h-3.5 w-3.5" /></IconButton>
              </div>
              <div className="px-1 py-1">
                {items.map((it, i) => (
                  <div key={i} className="group flex h-8 items-center gap-2.5 rounded-md px-2 hover:bg-hover/70">
                    <span className="h-4 w-4 shrink-0 rounded-[4px] border border-[#c4c4cb]" />
                    <input value={it} maxLength={500} onChange={e => setItems(l => l.map((x, j) => (j === i ? e.target.value : x)))} className="flex-1 bg-transparent text-[13.5px] outline-none" />
                    <IconButton className="h-6 w-6 opacity-0 group-hover:opacity-100" onClick={() => setItems(l => l.filter((_, j) => j !== i))} aria-label="Remove item"><X className="h-3.5 w-3.5" /></IconButton>
                  </div>
                ))}
                <div className="flex h-8 items-center gap-2.5 px-2">
                  <Plus className="h-4 w-4 shrink-0 text-ink-3" />
                  <input autoFocus={showChecklist && !items.length} value={itemText} maxLength={500} placeholder="Add an item, press Enter" onChange={e => setItemText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) { e.preventDefault(); addItem(); } }}
                    className="flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-ink-3" />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 px-5 pt-1 pb-4">
          <StatusPicker variant="chip" boardId={boardId} value={draft.column_id} onChange={v => set({ column_id: v })} />
          <PriorityPicker variant="chip" value={draft.priority} onChange={v => set({ priority: v })} />
          <AssigneePicker variant="chip" value={draft.assignee_ids ?? []} onChange={v => set({ assignee_ids: v })} />
          <DatePicker variant="chip" value={draft.due_date} placeholder="Due date" onChange={v => set({ due_date: v })} />
          <SectionPicker variant="chip" value={draft.section} onChange={v => set({ section: v })} />
          <CategoryPicker variant="chip" value={draft.category} onChange={v => set({ category: v })} />
          <ChangeTypePicker variant="chip" value={draft.change_type} onChange={v => set({ change_type: v })} />
          <LabelsPicker variant="chip" value={draft.labels ?? []} onChange={v => set({ labels: v })} />
          {!showChecklist && !items.length && (
            <button type="button" onClick={() => setShowChecklist(true)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-line-strong px-2 text-[12.5px] text-ink-3 hover:bg-hover hover:text-ink-2">
              <ListChecks className="h-3.5 w-3.5" />Checklist
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-line px-5 py-3">
          <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-ink-2 select-none">
            <button type="button" role="switch" aria-checked={more} onClick={() => setMore(m => !m)}
              className={cn('relative h-4 w-7 rounded-full transition-colors', more ? 'bg-brand-500' : 'bg-[#cfd6df]')}>
              <span className={cn('absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all', more ? 'left-3.5' : 'left-0.5')} />
            </button>
            Create more
          </label>
          <div className="flex-1" />
          <Button variant="ghost" onClick={t.closeCreate}>Cancel</Button>
          <Button variant="primary" onClick={create} disabled={busy || !(draft.title ?? '').trim()}>Create card <span className="ml-1 hidden text-[11px] font-medium text-white/60 sm:inline">{modKey()} + Enter</span></Button>
        </div>
      </div>
    </Modal>
  );
}

'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Link2, Lock, MoreHorizontal, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTracker } from './tracker-provider';
import { Avatar, Checkbox, IconButton, Menu, Popover, Sheet, Button, StatusDot, modKey } from './ui';
import { OptionList, AssigneePicker, CategoryPicker, ChangeTypePicker, DatePicker, LabelsPicker, PriorityPicker, SectionPicker, StatusPicker } from './pickers';
import { cn, dueInfo, fmtDateTime, safeUrl, timeAgo } from '@/lib/utils';
import type { Card } from '@/lib/types';
import { ActivityItem } from './activity-item';
import { MentionTextarea, RichText } from './mention-input';

type Draft = Partial<Card>;

function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[84px_1fr] items-start gap-1">
      <div className="pt-[7px] text-[12.5px] text-ink-3">{label}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function UrlField({ value, placeholder, onSave }: { value: string | null; placeholder: string; onSave: (v: string | null) => void }) {
  const [v, setV] = useState(value ?? '');
  useEffect(() => setV(value ?? ''), [value]);
  const save = () => {
    const raw = v.trim();
    if (!raw) { if (value) onSave(null); return; }
    const u = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    if (!safeUrl(u)) { toast.error('That doesn’t look like a valid link'); return; }
    if (u !== value) onSave(u);
  };
  const href = safeUrl(value);
  return (
    <div className="group flex items-center">
      <input value={v} placeholder={placeholder} onChange={e => setV(e.target.value)} onBlur={save} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        className="h-8 w-full min-w-0 truncate rounded-md bg-transparent px-2 text-[13px] text-ink outline-none placeholder:text-ink-3 hover:bg-hover focus:bg-white focus:ring-1 focus:ring-line-strong" />
      {href && <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Open link" className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink"><ArrowUpRight className="h-3.5 w-3.5" /></a>}
    </div>
  );
}

export function PropertiesPanel({ card, onChange }: { card: Draft & { board_id: string }; onChange: (p: Draft) => void }) {
  const t = useTracker();
  const done = card.column_id ? !!t.column(card.column_id)?.is_done : false;
  const due = dueInfo(card.due_date ?? null, done);
  return (
    <div className="space-y-0.5">
      <Prop label="Status"><StatusPicker boardId={card.board_id} value={card.column_id} onChange={v => onChange({ column_id: v })} /></Prop>
      <Prop label="Assignees"><AssigneePicker value={card.assignee_ids} onChange={v => onChange({ assignee_ids: v })} /></Prop>
      <Prop label="Priority"><PriorityPicker value={card.priority} onChange={v => onChange({ priority: v })} /></Prop>
      <Prop label="Start date"><DatePicker value={card.start_date} placeholder="No start date" onChange={v => onChange({ start_date: v })} /></Prop>
      <Prop label="Due date"><DatePicker value={card.due_date} placeholder="No due date" min={card.start_date} tone={due?.tone === 'bad' ? 'bad' : due?.tone === 'warn' ? 'warn' : null} onChange={v => onChange({ due_date: v })} /></Prop>
      <div className="my-2 h-px bg-line" />
      <Prop label="Section"><SectionPicker value={card.section} onChange={v => onChange({ section: v })} /></Prop>
      <Prop label="Category"><CategoryPicker value={card.category} onChange={v => onChange({ category: v })} /></Prop>
      <Prop label="Change"><ChangeTypePicker value={card.change_type} onChange={v => onChange({ change_type: v })} /></Prop>
      <Prop label="Labels"><LabelsPicker value={card.labels ?? []} onChange={v => onChange({ labels: v })} /></Prop>
      <div className="my-2 h-px bg-line" />
      <Prop label="Old page"><UrlField value={card.old_url ?? null} placeholder="https://gteams.ai/…" onSave={v => onChange({ old_url: v })} /></Prop>
      <Prop label="New page"><UrlField value={card.new_url ?? null} placeholder="https://site.gteams.ai/…" onSave={v => onChange({ new_url: v })} /></Prop>
    </div>
  );
}

function AutoTextarea({ value, onSave, placeholder, className }: { value: string; onSave: (v: string | null) => void; placeholder: string; className?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [v, setV] = useState(value);
  useEffect(() => { if (document.activeElement !== ref.current) setV(value); }, [value]);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } }, [v]);
  return (
    <textarea ref={ref} rows={1} value={v} placeholder={placeholder} maxLength={20000} onChange={e => setV(e.target.value)}
      onBlur={() => { const x = v.trim(); if (x !== (value || '').trim()) onSave(x || null); }}
      className={cn('-mx-2 w-[calc(100%+16px)] resize-none rounded-md bg-transparent px-2 py-1.5 text-[14px] leading-relaxed text-ink outline-none placeholder:text-ink-3 hover:bg-hover/60 focus:bg-white focus:ring-1 focus:ring-line-strong', className)} />
  );
}

function Heading({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return <div className="mt-7 mb-2 flex items-center gap-2"><h3 className="text-[13px] font-semibold">{children}</h3><div className="ml-auto">{right}</div></div>;
}

/* =================== card detail =================== */
export function CardSheet() {
  const t = useTracker();
  const card = t.db.cards.find(c => c.id === t.openCardId);
  const [tab, setTab] = useState<'comments' | 'history'>('comments');
  useEffect(() => {
    if (t.openCardId && !t.loading && !card) { t.closeCard(); toast.error('That card no longer exists'); }
  }, [t, card]);
  if (!card) return null;
  const board = t.db.boards.find(b => b.id === card.board_id);
  const update = (patch: Draft) => {
    if (patch.column_id) { const list = t.db.cards.filter(c => c.column_id === patch.column_id); patch.position = Math.max(0, ...list.map(c => c.position)) + 1000; }
    return t.actions.updateCard(card.id, patch);
  };
  const historyCount = t.db.activity_log.filter(a => a.card_id === card.id).length;

  return (
    <Sheet onClose={t.closeCard} width={880}>
      <div className="h-1 shrink-0" style={{ background: t.column(card.column_id)?.color ?? '#94a3b8' }} />
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4 sm:px-5">
        <span className="truncate text-[13px] text-ink-3">{board?.name}</span>
        <span className="text-ink-3">/</span>
        <span className="truncate text-[13px] text-ink-2">{card.section || 'Card'}</span>
        <div className="flex-1" />
        <IconButton title="Copy link" aria-label="Copy link" onClick={() => { navigator.clipboard?.writeText(`${location.origin}/board?card=${card.id}`); toast.success('Link copied'); }}><Link2 className="h-4 w-4" /></IconButton>
        <Menu trigger={open => <IconButton onClick={open} aria-label="More actions"><MoreHorizontal className="h-4 w-4" /></IconButton>} items={[
          { label: 'Duplicate', icon: Copy, onClick: async () => { const nc = await t.actions.duplicateCard(card.id); if (nc) t.openCard(nc.id); } },
          { divider: true, label: '' },
          { label: 'Delete card', icon: Trash2, danger: true, onClick: () => t.setDialog({ kind: 'confirm', title: 'Delete this card?', danger: true, confirmLabel: 'Delete',
            body: `“${card.title}” and its checklist and comments will be permanently deleted.`, onConfirm: () => { t.closeCard(); t.actions.deleteCard(card.id); } }) },
        ]} />
        <IconButton onClick={t.closeCard} aria-label="Close"><X className="h-4 w-4" /></IconButton>
      </header>

      <div className="thin-scroll grid min-h-0 flex-1 content-start overflow-y-auto md:content-stretch md:grid-cols-[1fr_280px] md:overflow-hidden">
        <div className="thin-scroll order-2 px-4 pt-5 pb-12 sm:px-8 sm:pt-6 md:order-1 md:min-h-0 md:overflow-y-auto">
          {t.openBlockers(card.id).length > 0 && (
            <div className="mb-4 flex items-center gap-2 rounded-md border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[13px] text-[#92400e]">
              <Lock className="h-3.5 w-3.5 shrink-0" />Blocked by {t.openBlockers(card.id).length} unfinished card{t.openBlockers(card.id).length > 1 ? 's' : ''}. See Dependencies below.
            </div>
          )}
          <TitleInput value={card.title} onSave={v => update({ title: v })} />
          <AutoTextarea className="mt-2" value={card.description ?? ''} onSave={v => update({ description: v })} placeholder="Add a description…" />

          <Heading>What changed</Heading>
          <AutoTextarea value={card.change_notes ?? ''} onSave={v => update({ change_notes: v })} placeholder="Note what’s different on the new site compared with gteams.ai…" />

          <Checklist cardId={card.id} />
          <Dependencies cardId={card.id} />

          <div className="mt-8 flex gap-4 border-b border-line">
            {(['comments', 'history'] as const).map(k => (
              <button key={k} onClick={() => setTab(k)} className={cn('-mb-px border-b-2 pb-2 text-[13px] font-medium capitalize transition-colors',
                tab === k ? 'border-ink text-ink' : 'border-transparent text-ink-3 hover:text-ink-2')}>
                {k} <span className="text-ink-3">{k === 'comments' ? t.commentCount(card.id) : historyCount}</span>
              </button>
            ))}
          </div>
          {tab === 'comments' ? <Comments cardId={card.id} /> : (
            <div className="pt-3">{t.db.activity_log.filter(a => a.card_id === card.id).slice(0, 80).map(a => <ActivityItem key={a.id} a={a} compact />)}</div>
          )}
        </div>

        <aside className="thin-scroll order-1 border-b border-line bg-[#f8fafc] px-3 py-4 md:order-2 md:min-h-0 md:overflow-y-auto md:border-b-0 md:border-l">
          <PropertiesPanel card={card} onChange={update} />
          <div className="mt-4 space-y-2 border-t border-line px-2 pt-4 text-[12px] text-ink-3">
            <MetaLine label="Created" id={card.created_by} when={card.created_at} />
            {card.assignee_ids.length > 0 && <MetaLine label="Assigned" id={card.assigned_by} when={card.assigned_at} />}
            <MetaLine label="Updated" id={card.updated_by} when={card.updated_at} />
            {card.completed_at && <div className="flex items-center gap-1.5 text-[#15803d]"><Check className="h-3.5 w-3.5" />Completed {timeAgo(card.completed_at)}</div>}
          </div>
        </aside>
      </div>
    </Sheet>
  );
}

function MetaLine({ label, id, when }: { label: string; id: string | null; when?: string | null }) {
  const t = useTracker();
  return (
    <div className="flex items-center gap-1.5" title={fmtDateTime(when)}>
      <span className="w-16 shrink-0">{label}</span>
      <span className="truncate text-ink-2">{id ? t.memberName(id) : 'System'}</span>
      <span className="ml-auto shrink-0">{timeAgo(when)}</span>
    </div>
  );
}

function TitleInput({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [v, setV] = useState(value);
  useEffect(() => { if (document.activeElement !== ref.current) setV(value); }, [value]);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } }, [v]);
  return (
    <textarea ref={ref} rows={1} value={v} onChange={e => setV(e.target.value.replace(/\n/g, ''))} maxLength={300} aria-label="Card title"
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); ref.current?.blur(); } }}
      onBlur={() => { const x = v.trim(); if (!x) setV(value); else if (x !== value) onSave(x); }}
      className="-mx-2 w-[calc(100%+16px)] resize-none rounded-lg bg-transparent px-2 py-1 font-display text-[22px] leading-snug font-bold tracking-[-0.015em] text-navy-900 outline-none hover:bg-hover focus:bg-white focus:ring-4 focus:ring-brand-100" />
  );
}

/* =================== checklist =================== */
function Checklist({ cardId }: { cardId: string }) {
  const t = useTracker();
  const items = t.checklistOf(cardId);
  const done = items.filter(i => i.done).length;
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const add = async () => { const v = text.trim(); if (!v) return; setText(''); await t.actions.addChecklist(cardId, v.slice(0, 500)); };
  return (
    <>
      <Heading right={items.length ? <span className="text-[12px] text-ink-3 tabular">{done} of {items.length}</span> : null}>Checklist</Heading>
      {items.length > 0 && <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-[#e3e8ef]"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(done / items.length) * 100}%` }} /></div>}
      <div>
        {items.map(i => (
          <div key={i.id} className="group -mx-2 flex min-h-8 items-center gap-2.5 rounded-md px-2 hover:bg-hover/70">
            <Checkbox checked={i.done} onChange={v => t.actions.updateChecklist(i.id, { done: v })} label={i.text} />
            {editing === i.id ? (
              <input autoFocus defaultValue={i.text} maxLength={500} className="h-7 flex-1 rounded border border-line-strong bg-white px-2 text-[13.5px] outline-none"
                onBlur={e => { const v = e.target.value.trim(); setEditing(null); if (v && v !== i.text) t.actions.updateChecklist(i.id, { text: v }); }}
                onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { e.preventDefault(); setEditing(null); } }} />
            ) : (
              <span onDoubleClick={() => setEditing(i.id)} className={cn('flex-1 py-1 text-[13.5px]', i.done ? 'text-ink-3 line-through' : 'text-ink')}>{i.text}</span>
            )}
            {i.done && i.done_by && <span className="hidden text-[11.5px] text-ink-3 group-hover:inline">{t.memberName(i.done_by)}</span>}
            <span className="flex opacity-0 group-hover:opacity-100">
              <IconButton className="h-6 w-6" onClick={() => setEditing(i.id)} aria-label="Edit item"><Pencil className="h-3 w-3" /></IconButton>
              <IconButton className="h-6 w-6 hover:text-[#dc2626]" onClick={() => t.actions.deleteChecklist(i.id)} aria-label="Delete item"><Trash2 className="h-3 w-3" /></IconButton>
            </span>
          </div>
        ))}
      </div>
      {adding ? (
        <div className="-mx-2 flex items-center gap-2.5 px-2 py-1">
          <span className="h-4 w-4 shrink-0 rounded-[4px] border border-[#c4c4cb]" />
          <input autoFocus value={text} maxLength={500} placeholder="Add an item, press Enter" onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') add(); if (e.key === 'Escape') { e.preventDefault(); setAdding(false); setText(''); } }}
            onBlur={() => { if (!text.trim()) setAdding(false); }} className="h-7 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-ink-3" />
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className="-mx-2 mt-0.5 flex h-8 items-center gap-2 rounded-md px-2 text-[13px] text-ink-3 hover:bg-hover hover:text-ink-2"><Plus className="h-3.5 w-3.5" />Add item</button>
      )}
    </>
  );
}

/* =================== comments =================== */
function Comments({ cardId }: { cardId: string }) {
  const t = useTracker();
  const list = t.commentsOf(cardId);
  const [body, setBody] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const post = async () => { const v = body.trim(); if (!v) return; setBody(''); await t.actions.addComment(cardId, v.slice(0, 5000)); };
  return (
    <div className="pt-4">
      <div className="space-y-5">
        {list.map(c => {
          const mine = c.author_id === t.me.id;
          return (
            <div key={c.id} className="group flex gap-3">
              <Avatar member={t.member(c.author_id)} size={24} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[13px]">
                  <span className="font-medium">{t.memberName(c.author_id)}</span>
                  <span className="text-[12px] text-ink-3" title={fmtDateTime(c.created_at)}>{timeAgo(c.created_at)}{new Date(c.updated_at).getTime() - new Date(c.created_at).getTime() > 2000 ? ' · edited' : ''}</span>
                  {mine && editing !== c.id && (
                    <span className="ml-auto flex opacity-0 group-hover:opacity-100">
                      <IconButton className="h-6 w-6" onClick={() => { setEditing(c.id); setEditBody(c.body); }} aria-label="Edit comment"><Pencil className="h-3 w-3" /></IconButton>
                      <IconButton className="h-6 w-6 hover:text-[#dc2626]" aria-label="Delete comment" onClick={() => t.setDialog({ kind: 'confirm', title: 'Delete comment?', body: 'This can’t be undone.', danger: true, confirmLabel: 'Delete', onConfirm: () => { t.actions.deleteComment(c.id); } })}><Trash2 className="h-3 w-3" /></IconButton>
                    </span>
                  )}
                </div>
                {editing === c.id ? (
                  <div className="mt-1.5">
                    <MentionTextarea autoFocus value={editBody} onChange={setEditBody} rows={3} className="input resize-none" />
                    <div className="mt-2 flex gap-2"><Button size="sm" variant="primary" onClick={() => { const v = editBody.trim(); if (v) t.actions.updateComment(c.id, v); setEditing(null); }}>Save</Button><Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button></div>
                  </div>
                ) : <p className="mt-0.5 text-[13.5px] leading-relaxed whitespace-pre-wrap text-ink-2"><RichText text={c.body} /></p>}
              </div>
            </div>
          );
        })}
      </div>
      <div className={cn('rounded-xl border border-line-strong bg-white transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100', list.length && 'mt-6')}>
        <MentionTextarea value={body} onChange={setBody} onSubmit={post} rows={2} placeholder="Leave a comment… type @ to mention someone"
          className="block w-full resize-none rounded-lg bg-transparent px-3 pt-2.5 text-[13.5px] outline-none placeholder:text-ink-3" />
        <div className="flex items-center justify-end gap-2 px-2 pb-2">
          <span className="mr-auto pl-1 text-[11.5px] text-ink-3">@ to mention</span><span className="hidden text-[11.5px] text-ink-3 sm:inline">{modKey()} + Enter</span>
          <Button size="sm" variant="primary" disabled={!body.trim()} onClick={post}>Comment</Button>
        </div>
      </div>
    </div>
  );
}

/* =================== dependencies =================== */
function Dependencies({ cardId }: { cardId: string }) {
  const t = useTracker();
  const blockers = t.blockersOf(cardId), blocking = t.blockingOf(cardId);
  if (!t.featuresReady) return null;
  const row = (c: Card, remove: () => void) => {
    const col = t.column(c.column_id), board = t.db.boards.find(b => b.id === c.board_id);
    return (
      <div key={c.id} className="group -mx-2 flex h-9 items-center gap-2.5 rounded-md px-2 hover:bg-hover/70">
        <StatusDot color={col?.color} done={col?.is_done} />
        <button onClick={() => t.openCard(c.id)} className={cn('min-w-0 flex-1 truncate text-left text-[13.5px] hover:underline hover:underline-offset-2', t.isDone(c) ? 'text-ink-3 line-through' : 'text-ink')}>{c.title}</button>
        <span className="hidden shrink-0 text-[12px] text-ink-3 sm:inline">{board?.name} · {col?.name}</span>
        <IconButton className="h-6 w-6 opacity-0 group-hover:opacity-100 max-md:opacity-100" onClick={remove} aria-label="Remove dependency"><X className="h-3.5 w-3.5" /></IconButton>
      </div>
    );
  };
  return (
    <>
      <Heading right={<span className="flex gap-1"><AddDependency cardId={cardId} mode="blockedBy" /><AddDependency cardId={cardId} mode="blocks" /></span>}>Dependencies</Heading>
      {!blockers.length && !blocking.length && <p className="text-[13px] text-ink-3">No dependencies. Use “Blocked by” if this card can’t start until another is done.</p>}
      {blockers.length > 0 && <div className="mb-2"><div className="mb-0.5 text-[12px] font-medium text-ink-3">Blocked by</div>{blockers.map(c => row(c, () => t.actions.removeDependency(cardId, c.id)))}</div>}
      {blocking.length > 0 && <div><div className="mb-0.5 text-[12px] font-medium text-ink-3">Blocking</div>{blocking.map(c => row(c, () => t.actions.removeDependency(c.id, cardId)))}</div>}
    </>
  );
}

function AddDependency({ cardId, mode }: { cardId: string; mode: 'blockedBy' | 'blocks' }) {
  const t = useTracker();
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const taken = new Set([cardId, ...(mode === 'blockedBy' ? t.blockersOf(cardId) : t.blockingOf(cardId)).map(c => c.id)]);
  const options = t.db.cards.filter(c => !taken.has(c.id)).sort((a, b) => Number(t.isDone(a)) - Number(t.isDone(b)) || a.title.localeCompare(b.title))
    .map(c => { const col = t.column(c.column_id); return { value: c.id, label: c.title, icon: <StatusDot color={col?.color} done={col?.is_done} />, hint: t.db.boards.find(b => b.id === c.board_id)?.name.split(' ')[0] }; });
  return (
    <>
      <button ref={ref} onClick={() => setOpen(o => !o)} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[12.5px] text-ink-3 hover:bg-hover hover:text-ink">
        <Plus className="h-3.5 w-3.5" />{mode === 'blockedBy' ? 'Blocked by' : 'Blocks'}
      </button>
      <Popover anchor={ref} open={open} onClose={() => setOpen(false)} width={340} align="end">
        <OptionList placeholder={mode === 'blockedBy' ? 'Which card must finish first?' : 'Which card is waiting on this one?'} selected={[]} options={options}
          onPick={v => { setOpen(false); if (mode === 'blockedBy') t.actions.addDependency(cardId, v); else t.actions.addDependency(v, cardId); }} />
      </Popover>
    </>
  );
}

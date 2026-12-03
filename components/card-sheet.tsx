'use client';
import { useEffect, useRef, useState } from 'react';
import { AlignLeft, ArrowUpRight, Calendar, Check, CheckCircle2, CircleDot, Copy, Flag, GitCompareArrows, Layers, Link2, ListChecks, MessageSquare, MoreHorizontal, Pencil, Plus, Shapes, Tag, Trash2, User, X, History, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useTracker } from './tracker-provider';
import { Avatar, Button, IconButton, Menu, PriorityIcon, Sheet } from './ui';
import { CATEGORIES, CHANGE_TYPES, PRIORITIES, PRIORITY_META } from '@/lib/constants';
import { cn, dueInfo, fmtDateTime, safeUrl, timeAgo } from '@/lib/utils';
import type { Card, ChangeType, Priority } from '@/lib/types';
import { ActivityItem } from './activity-item';

type Draft = Partial<Card>;

/* ---------------- property rows (shared by view & create) ---------------- */
function Row({ icon: I, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[132px_1fr] items-center gap-3 py-1.5">
      <div className="flex items-center gap-2 text-[13px] text-slate-500"><I className="h-4 w-4 text-slate-400" />{label}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
const ghost = 'w-full rounded-lg border border-transparent bg-transparent px-2.5 py-1.5 text-sm text-slate-800 transition hover:border-slate-200 hover:bg-slate-50 focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100 focus:outline-none';

function Properties({ value, onChange, boardId }: { value: Draft; onChange: (patch: Draft) => void; boardId: string }) {
  const t = useTracker();
  const cols = t.columnsOf(boardId);
  const col = t.column(value.column_id || '');
  const [urls, setUrls] = useState({ old_url: value.old_url ?? '', new_url: value.new_url ?? '' });
  useEffect(() => setUrls({ old_url: value.old_url ?? '', new_url: value.new_url ?? '' }), [value.old_url, value.new_url]);
  const text = (k: keyof Card) => ({
    defaultValue: (value[k] as string) ?? '',
    onBlur: (e: React.FocusEvent<HTMLInputElement>) => { const v = e.target.value.trim() || null; if (v !== (value[k] ?? null)) onChange({ [k]: v }); },
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); },
  });
  const saveUrl = (k: 'old_url' | 'new_url') => {
    const raw = urls[k].trim();
    if (!raw) { if (value[k]) onChange({ [k]: null }); return; }
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    if (!safeUrl(withProto)) { toast.error('That doesn’t look like a valid URL'); return; }
    if (withProto !== value[k]) onChange({ [k]: withProto });
  };
  return (
    <div className="divide-y divide-transparent">
      <Row icon={CircleDot} label="Status">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-2.5 h-2.5 w-2.5 -translate-y-1/2 rounded-full" style={{ background: col?.color }} />
          <select className={cn(ghost, 'appearance-none pl-7 font-medium')} value={value.column_id} onChange={e => onChange({ column_id: e.target.value })}>
            {cols.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </Row>
      <Row icon={User} label="Assignee">
        <div className="flex items-center gap-1">
          <Avatar member={t.member(value.assignee_id)} size={24} ring={false} className="ml-2" />
          <select className={cn(ghost, 'appearance-none')} value={value.assignee_id ?? ''} onChange={e => onChange({ assignee_id: e.target.value || null })}>
            <option value="">Unassigned</option>
            {t.db.team_members.map(m => <option key={m.id} value={m.id}>{m.display_name}</option>)}
          </select>
        </div>
      </Row>
      <Row icon={Flag} label="Priority">
        <div className="flex flex-wrap gap-1.5 px-1">
          {PRIORITIES.map(p => (
            <button type="button" key={p} onClick={() => onChange({ priority: p })}
              className={cn('inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition',
                value.priority === p ? `${PRIORITY_META[p].bg} ${PRIORITY_META[p].text} border-transparent ring-1 ring-current/20` : 'border-slate-200 text-slate-500 hover:bg-slate-50')}>
              <PriorityIcon p={p as Priority} />{PRIORITY_META[p].label}
            </button>
          ))}
        </div>
      </Row>
      <Row icon={Calendar} label="Dates">
        <div className="grid grid-cols-2 gap-2">
          <label className="flex items-center gap-1"><span className="pl-2 text-[11px] font-semibold text-slate-400 uppercase">Start</span>
            <input type="date" aria-label="Start date" className={ghost} value={value.start_date ?? ''} onChange={e => onChange({ start_date: e.target.value || null })} /></label>
          <label className="flex items-center gap-1"><span className="pl-2 text-[11px] font-semibold text-slate-400 uppercase">Due</span>
            <input type="date" aria-label="Due date" className={ghost} value={value.due_date ?? ''} onChange={e => onChange({ due_date: e.target.value || null })} /></label>
        </div>
      </Row>
      <Row icon={Layers} label="Section"><input key={`s-${value.section ?? ''}`} list="dl-sections" placeholder="e.g. Hero, FAQ, Footer" className={ghost} maxLength={80} {...text('section')} /></Row>
      <Row icon={Shapes} label="Category"><input key={`c-${value.category ?? ''}`} list="dl-categories" placeholder="Content, Design…" className={ghost} maxLength={60} {...text('category')} /></Row>
      <Row icon={GitCompareArrows} label="Change type">
        <select className={cn(ghost, 'appearance-none')} value={value.change_type ?? ''} onChange={e => onChange({ change_type: (e.target.value || null) as ChangeType | null })}>
          <option value="">—</option>
          {Object.entries(CHANGE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Row>
      <Row icon={Tag} label="Labels"><LabelInput value={value.labels ?? []} onChange={labels => onChange({ labels })} /></Row>
      {(['old_url', 'new_url'] as const).map(k => (
        <Row key={k} icon={k === 'old_url' ? Link2 : Sparkles} label={k === 'old_url' ? 'Old site' : 'New site'}>
          <div className="flex items-center gap-1">
            <input className={ghost} value={urls[k]} placeholder={k === 'old_url' ? 'https://gteams.ai/…' : 'https://gteams-v2.vercel.app/…'}
              onChange={e => setUrls(u => ({ ...u, [k]: e.target.value }))} onBlur={() => saveUrl(k)} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
            {safeUrl(value[k]) && <a href={safeUrl(value[k])!} target="_blank" rel="noopener noreferrer" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-brand-600" aria-label="Open link"><ArrowUpRight className="h-4 w-4" /></a>}
          </div>
        </Row>
      ))}
      <datalist id="dl-sections">{t.sections.map(s => <option key={s} value={s} />)}</datalist>
      <datalist id="dl-categories">{[...new Set([...CATEGORIES, ...t.categories])].map(s => <option key={s} value={s} />)}</datalist>
    </div>
  );
}

function LabelInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [v, setV] = useState('');
  const add = () => { const x = v.trim().replace(/^#/, '').slice(0, 40); if (x && !value.includes(x) && value.length < 20) onChange([...value, x]); setV(''); };
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg px-1.5 py-1 hover:bg-slate-50">
      {value.map(l => (
        <span key={l} className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
          #{l}<button type="button" onClick={() => onChange(value.filter(x => x !== l))} aria-label={`Remove ${l}`} className="text-brand-400 hover:text-brand-700"><X className="h-3 w-3" /></button>
        </span>
      ))}
      <input value={v} onChange={e => setV(e.target.value)} onBlur={add} placeholder={value.length ? '' : 'Add label…'}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } if (e.key === 'Backspace' && !v && value.length) onChange(value.slice(0, -1)); }}
        className="min-w-[90px] flex-1 bg-transparent px-1 py-0.5 text-sm outline-none placeholder:text-slate-400" />
    </div>
  );
}

function AutoTextarea({ value, onSave, placeholder, minRows = 3 }: { value: string; onSave: (v: string | null) => void; placeholder: string; minRows?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [v, setV] = useState(value);
  useEffect(() => { if (document.activeElement !== ref.current) setV(value); }, [value]);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; } }, [v]);
  return (
    <textarea ref={ref} rows={minRows} value={v} placeholder={placeholder} onChange={e => setV(e.target.value)}
      onBlur={() => { const x = v.trim(); if (x !== (value || '').trim()) onSave(x || null); }}
      className="field-input resize-none leading-relaxed" maxLength={20000} />
  );
}

function SectionTitle({ icon: I, children, right }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode; right?: React.ReactNode }) {
  return <div className="mt-8 mb-3 flex items-center gap-2"><I className="h-4 w-4 text-brand-500" /><h3 className="text-sm font-bold">{children}</h3><div className="ml-auto">{right}</div></div>;
}

/* ---------------- existing card ---------------- */
export function CardSheet() {
  const t = useTracker();
  const card = t.db.cards.find(c => c.id === t.openCardId);
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<'comments' | 'history'>('comments');
  useEffect(() => {
    if (t.openCardId && !t.loading && !card) { t.closeCard(); toast.error('That card no longer exists'); }
  }, [t, card]);
  if (!card) return null;
  const col = t.column(card.column_id);
  const board = t.db.boards.find(b => b.id === card.board_id);
  const update = async (patch: Draft) => {
    if (patch.column_id) { const list = t.db.cards.filter(c => c.column_id === patch.column_id).sort((a, b) => a.position - b.position); patch.position = (list.at(-1)?.position ?? 0) + 1000; }
    const r = await t.actions.updateCard(card.id, patch);
    if (r !== null) { setSaved(true); setTimeout(() => setSaved(false), 1400); }
  };
  const done = t.isDone(card);
  const due = dueInfo(card.due_date, done);

  return (
    <Sheet onClose={t.closeCard}>
      <div className="h-1.5 shrink-0" style={{ background: `linear-gradient(90deg, ${col?.color}, ${board?.color})` }} />
      <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-6 py-3">
        <span className="truncate text-xs font-medium text-slate-500">{board?.name}</span>
        <span className="text-slate-300">/</span>
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: (col?.color ?? '#94a3b8') + '1f', color: col?.color }}>
          {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <span className="h-2 w-2 rounded-full" style={{ background: col?.color }} />}{col?.name}
        </span>
        <span className={cn('ml-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-600 transition-opacity', saved ? 'opacity-100' : 'opacity-0')}><Check className="h-3.5 w-3.5" />Saved</span>
        <div className="flex-1" />
        <IconButton title="Copy link" aria-label="Copy link" onClick={() => { navigator.clipboard?.writeText(`${location.origin}/board?card=${card.id}`); toast.success('Link copied'); }}><Link2 className="h-4 w-4" /></IconButton>
        <Menu trigger={open => <IconButton onClick={open} aria-label="More"><MoreHorizontal className="h-4 w-4" /></IconButton>} items={[
          { label: 'Duplicate card', icon: Copy, onClick: async () => { const nc = await t.actions.duplicateCard(card.id); if (nc) t.openCard(nc.id); } },
          { divider: true, label: '' },
          { label: 'Delete card', icon: Trash2, danger: true, onClick: () => t.setDialog({ kind: 'confirm', title: 'Delete this card?', danger: true, confirmLabel: 'Delete',
            body: `"${card.title}" and its checklist and comments will be permanently deleted.`, onConfirm: () => { t.closeCard(); t.actions.deleteCard(card.id); } }) },
        ]} />
        <IconButton onClick={t.closeCard} aria-label="Close"><X className="h-4 w-4" /></IconButton>
      </div>

      <div className="scrollbar-thin flex-1 overflow-y-auto px-6 pt-5 pb-10 sm:px-8">
        <TitleInput value={card.title} onSave={v => update({ title: v })} />
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {card.section && <span className="rounded-md bg-brand-50 px-2 py-0.5 font-semibold text-brand-700">{card.section}</span>}
          {due && <span className={cn('rounded-md px-2 py-0.5 font-semibold', due.tone === 'bad' ? 'bg-red-50 text-red-600' : due.tone === 'warn' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600')}>{due.label}</span>}
          {card.completed_at && <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">Completed {timeAgo(card.completed_at)}</span>}
        </div>

        <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/50 p-3">
          <Properties value={card} boardId={card.board_id} onChange={update} />
        </div>

        <div className="mt-4 grid gap-2 rounded-2xl border border-slate-100 p-4 text-[13px] text-slate-600 sm:grid-cols-2">
          <Meta label="Created by" id={card.created_by} when={card.created_at} />
          <Meta label="Assigned by" id={card.assigned_by} when={card.assigned_at} empty={card.assignee_id ? 'System' : 'Not assigned'} />
          <Meta label="Last edited by" id={card.updated_by} when={card.updated_at} />
          {card.assignee_id && <Meta label="Assigned to" id={card.assignee_id} />}
        </div>

        <SectionTitle icon={AlignLeft}>Description</SectionTitle>
        <AutoTextarea value={card.description ?? ''} onSave={v => update({ description: v })} placeholder="What needs to happen? Add context and acceptance criteria…" minRows={4} />

        <SectionTitle icon={GitCompareArrows}>What changed <span className="font-normal text-slate-400">old → new</span></SectionTitle>
        <AutoTextarea value={card.change_notes ?? ''} onSave={v => update({ change_notes: v })} placeholder="e.g. Hero copy rewritten, background GIF replaced with a 300 KB video…" minRows={2} />

        <Checklist cardId={card.id} />

        <div className="mt-8 flex items-center gap-1 border-b border-slate-100">
          {(['comments', 'history'] as const).map(k => (
            <button key={k} onClick={() => setTab(k)} className={cn('-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-semibold capitalize transition',
              tab === k ? 'border-brand-500 text-navy-900' : 'border-transparent text-slate-500 hover:text-slate-700')}>
              {k === 'comments' ? <MessageSquare className="h-4 w-4" /> : <History className="h-4 w-4" />}{k}
              <span className="rounded-full bg-slate-100 px-1.5 text-[11px] text-slate-500">{k === 'comments' ? t.commentCount(card.id) : t.db.activity_log.filter(a => a.card_id === card.id).length}</span>
            </button>
          ))}
        </div>
        {tab === 'comments' ? <Comments cardId={card.id} /> : (
          <div className="pt-4">{t.db.activity_log.filter(a => a.card_id === card.id).slice(0, 60).map(a => <ActivityItem key={a.id} a={a} compact />)}</div>
        )}
      </div>
    </Sheet>
  );
}

function Meta({ label, id, when, empty = 'System' }: { label: string; id: string | null; when?: string | null; empty?: string }) {
  const t = useTracker();
  const m = t.member(id);
  return (
    <div className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-slate-400">{label}</span>
      {m ? <><Avatar member={m} size={20} ring={false} /><b className="font-semibold text-navy-900">{m.display_name}</b></> : <span className="text-slate-500">{empty}</span>}
      {when && <span className="truncate text-slate-400" title={fmtDateTime(when)}>· {timeAgo(when)}</span>}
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
      className="-mx-2 w-[calc(100%+16px)] resize-none rounded-xl border border-transparent bg-transparent px-2 py-1 font-display text-2xl leading-tight font-bold text-navy-900 transition hover:border-slate-200 focus:border-brand-400 focus:ring-4 focus:ring-brand-100 focus:outline-none" />
  );
}

/* ---------------- checklist ---------------- */
function Checklist({ cardId }: { cardId: string }) {
  const t = useTracker();
  const items = t.checklistOf(cardId);
  const done = items.filter(i => i.done).length;
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const add = async () => { const v = text.trim(); if (!v) return; setText(''); await t.actions.addChecklist(cardId, v.slice(0, 500)); };
  return (
    <>
      <SectionTitle icon={ListChecks} right={items.length ? <span className="text-xs font-semibold text-slate-500">{done}/{items.length} · {Math.round((done / items.length) * 100)}%</span> : null}>Checklist</SectionTitle>
      {items.length > 0 && <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-500" style={{ width: `${(done / items.length) * 100}%` }} /></div>}
      <div className="space-y-0.5">
        {items.map(i => (
          <div key={i.id} className="group flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-slate-50">
            <button onClick={() => t.actions.updateChecklist(i.id, { done: !i.done })} aria-label={i.done ? 'Mark not done' : 'Mark done'}
              className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition', i.done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 hover:border-emerald-400')}>
              {i.done && <Check className="h-3 w-3" strokeWidth={3} />}
            </button>
            {editing === i.id ? (
              <input autoFocus defaultValue={i.text} data-noesc="1" className="field-input h-8 flex-1 py-1" maxLength={500}
                onBlur={e => { const v = e.target.value.trim(); setEditing(null); if (v && v !== i.text) t.actions.updateChecklist(i.id, { text: v }); }}
                onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { e.stopPropagation(); setEditing(null); } }} />
            ) : (
              <span onDoubleClick={() => setEditing(i.id)} className={cn('flex-1 text-sm', i.done ? 'text-slate-400 line-through' : 'text-slate-700')}>{i.text}</span>
            )}
            {i.done && i.done_by && <span className="hidden text-[11px] text-slate-400 sm:inline">✓ {t.memberName(i.done_by)}</span>}
            <span className="flex opacity-0 transition group-hover:opacity-100">
              <IconButton className="h-7 w-7" onClick={() => setEditing(i.id)} aria-label="Edit item"><Pencil className="h-3.5 w-3.5" /></IconButton>
              <IconButton className="h-7 w-7 hover:text-red-600" onClick={() => t.actions.deleteChecklist(i.id)} aria-label="Delete item"><Trash2 className="h-3.5 w-3.5" /></IconButton>
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <div className="relative flex-1">
          <Plus className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="Add a checklist item…" className="field-input pl-9" maxLength={500} />
        </div>
        <Button onClick={add} disabled={!text.trim()}>Add</Button>
      </div>
    </>
  );
}

/* ---------------- comments ---------------- */
function Comments({ cardId }: { cardId: string }) {
  const t = useTracker();
  const list = [...t.commentsOf(cardId)].reverse();
  const [body, setBody] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const post = async () => { const v = body.trim(); if (!v) return; setBody(''); await t.actions.addComment(cardId, v.slice(0, 5000)); };
  return (
    <div className="pt-4">
      <div className="flex gap-3">
        <Avatar member={t.me} size={32} ring={false} />
        <div className="flex-1">
          <textarea value={body} onChange={e => setBody(e.target.value)} rows={2} maxLength={5000} placeholder="Write a comment…  (⌘/Ctrl + Enter to send)"
            onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); post(); } }} className="field-input resize-none" />
          {body.trim() && <div className="mt-2 flex justify-end"><Button size="sm" variant="primary" onClick={post}>Comment</Button></div>}
        </div>
      </div>
      <div className="mt-5 space-y-4">
        {list.map(c => {
          const mine = c.author_id === t.me.id;
          return (
            <div key={c.id} className="group flex gap-3">
              <Avatar member={t.member(c.author_id)} size={32} ring={false} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm">
                  <b className="font-semibold text-navy-900">{t.memberName(c.author_id)}</b>
                  <span className="text-xs text-slate-400" title={fmtDateTime(c.created_at)}>{timeAgo(c.created_at)}{new Date(c.updated_at).getTime() - new Date(c.created_at).getTime() > 2000 ? ' · edited' : ''}</span>
                  {mine && editing !== c.id && (
                    <span className="ml-auto flex opacity-0 transition group-hover:opacity-100">
                      <IconButton className="h-7 w-7" onClick={() => { setEditing(c.id); setEditBody(c.body); }} aria-label="Edit comment"><Pencil className="h-3.5 w-3.5" /></IconButton>
                      <IconButton className="h-7 w-7 hover:text-red-600" aria-label="Delete comment" onClick={() => t.setDialog({ kind: 'confirm', title: 'Delete comment?', body: 'This can’t be undone.', danger: true, confirmLabel: 'Delete', onConfirm: () => { t.actions.deleteComment(c.id); } })}><Trash2 className="h-3.5 w-3.5" /></IconButton>
                    </span>
                  )}
                </div>
                {editing === c.id ? (
                  <div className="mt-1.5">
                    <textarea autoFocus data-noesc="1" value={editBody} onChange={e => setEditBody(e.target.value)} rows={3} maxLength={5000} className="field-input resize-none" />
                    <div className="mt-2 flex gap-2"><Button size="sm" variant="primary" onClick={() => { const v = editBody.trim(); if (v) t.actions.updateComment(c.id, v); setEditing(null); }}>Save</Button><Button size="sm" onClick={() => setEditing(null)}>Cancel</Button></div>
                  </div>
                ) : <div className="mt-1 rounded-2xl rounded-tl-md bg-slate-50 px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-slate-700">{c.body}</div>}
              </div>
            </div>
          );
        })}
        {!list.length && <p className="py-6 text-center text-sm text-slate-400">No comments yet. Start the conversation.</p>}
      </div>
    </div>
  );
}

/* ---------------- create card ---------------- */
export function CreateCardSheet() {
  const t = useTracker();
  const d = t.creating;
  const boardId = t.boardId;
  const firstCol = t.columnsOf(boardId)[0]?.id;
  const [draft, setDraft] = useState<Draft>({});
  const [items, setItems] = useState<string[]>([]);
  const [itemText, setItemText] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (d) { setDraft({ priority: 'medium', labels: [], column_id: firstCol, ...d }); setItems([]); setItemText(''); setBusy(false); }
  }, [d, firstCol]);
  if (!d || !boardId || !draft.column_id) return null;
  const set = (p: Draft) => setDraft(x => ({ ...x, ...p }));
  const addItem = () => { const v = itemText.trim(); if (v) { setItems(l => [...l, v.slice(0, 500)]); setItemText(''); } };
  const create = async () => {
    const title = (draft.title ?? '').trim();
    if (!title) { toast.error('Give the card a title'); return; }
    setBusy(true);
    const pending = itemText.trim() ? [...items, itemText.trim()] : items;
    const card = await t.actions.createCard({ ...draft, title, board_id: boardId, column_id: draft.column_id! }, pending);
    setBusy(false);
    if (card) { t.closeCreate(); t.openCard(card.id); }
  };
  return (
    <Sheet onClose={t.closeCreate}>
      <div className="h-1.5 shrink-0 bg-gradient-to-r from-navy-800 to-brand-400" />
      <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-6 py-3">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-navy-900"><Plus className="h-4 w-4 text-brand-500" />New card</span>
        <span className="text-xs text-slate-400">in {t.board?.name}</span>
        <div className="flex-1" />
        <IconButton onClick={t.closeCreate} aria-label="Close"><X className="h-4 w-4" /></IconButton>
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto px-6 pt-5 pb-8 sm:px-8">
        <textarea autoFocus rows={1} placeholder="Card title" value={draft.title ?? ''} maxLength={300} onChange={e => set({ title: e.target.value.replace(/\n/g, '') })}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); create(); } }}
          className="w-full resize-none bg-transparent font-display text-2xl font-bold text-navy-900 outline-none placeholder:text-slate-300" />
        <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/50 p-3">
          <Properties value={draft} boardId={boardId} onChange={set} />
        </div>
        <SectionTitle icon={AlignLeft}>Description</SectionTitle>
        <textarea rows={4} className="field-input resize-y" placeholder="What needs to happen?" maxLength={20000} value={draft.description ?? ''} onChange={e => set({ description: e.target.value || null })} />
        <SectionTitle icon={GitCompareArrows}>What changed <span className="font-normal text-slate-400">old → new</span></SectionTitle>
        <textarea rows={2} className="field-input resize-y" placeholder="Optional" maxLength={20000} value={draft.change_notes ?? ''} onChange={e => set({ change_notes: e.target.value || null })} />

        <SectionTitle icon={ListChecks} right={items.length ? <span className="text-xs font-semibold text-slate-500">{items.length} item{items.length > 1 ? 's' : ''}</span> : null}>Checklist</SectionTitle>
        <div className="space-y-1">
          {items.map((it, i) => (
            <div key={i} className="group flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-slate-50">
              <span className="h-5 w-5 shrink-0 rounded-md border-2 border-slate-300" />
              <input value={it} maxLength={500} onChange={e => setItems(l => l.map((x, j) => (j === i ? e.target.value : x)))} className="flex-1 bg-transparent text-sm outline-none" />
              <IconButton className="h-7 w-7 opacity-0 group-hover:opacity-100 hover:text-red-600" onClick={() => setItems(l => l.filter((_, j) => j !== i))} aria-label="Remove item"><X className="h-3.5 w-3.5" /></IconButton>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <div className="relative flex-1">
            <Plus className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={itemText} onChange={e => setItemText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addItem(); } }}
              placeholder="Add a checklist item and press Enter" className="field-input pl-9" maxLength={500} />
          </div>
          <Button onClick={addItem} disabled={!itemText.trim()}>Add</Button>
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
        <Button onClick={t.closeCreate}>Cancel</Button>
        <Button variant="primary" onClick={create} disabled={busy || !(draft.title ?? '').trim()}><Plus className="h-4 w-4" />Create card</Button>
      </div>
    </Sheet>
  );
}


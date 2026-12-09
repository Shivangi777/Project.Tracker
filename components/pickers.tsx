'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalIcon, Check, ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import { Avatar, AvatarStack, Popover, PriorityIcon, StatusDot } from './ui';
import { useTracker } from './tracker-provider';
import { CATEGORIES, CHANGE_TYPES, PRIORITIES, PRIORITY_META } from '@/lib/constants';
import { cn, fmtDate, todayStr } from '@/lib/utils';
import type { ChangeType, Priority } from '@/lib/types';

export type Variant = 'field' | 'chip' | 'cell';

/* =================== trigger =================== */
type TriggerProps = { variant: Variant; empty?: boolean; disabled?: boolean; className?: string; children: React.ReactNode; onClick: () => void; label: string; active?: boolean };
const Trigger = ({ ref, variant, empty, disabled, className, children, onClick, label, active }: TriggerProps & { ref: React.Ref<HTMLButtonElement> }) => (
  <button ref={ref} type="button" disabled={disabled} aria-label={label} aria-haspopup="listbox"
    onClick={e => { e.stopPropagation(); onClick(); }}
    className={cn('inline-flex min-w-0 items-center gap-1.5 text-left transition-colors disabled:cursor-default',
      variant === 'field' && 'h-9 w-full rounded-lg px-2.5 text-[13.5px] hover:bg-hover',
      variant === 'chip' && 'h-8 rounded-lg border border-line-strong bg-white px-2.5 text-[12.5px] font-medium shadow-xs hover:border-[#c2cbd7] hover:bg-hover',
      variant === 'cell' && 'h-8 max-w-full rounded-lg px-1.5 text-[13px] hover:bg-hover',
      active && 'bg-hover',
      empty ? 'text-ink-3' : 'text-ink', className)}>
    {children}
  </button>
);

/* =================== option list =================== */
export interface Opt { value: string; label: string; icon?: React.ReactNode; hint?: string }
export function OptionList({ options, selected, onPick, searchable = true, placeholder = 'Search…', onCreate, multi, footer }: {
  options: Opt[]; selected: string[]; onPick: (v: string) => void; searchable?: boolean; placeholder?: string;
  onCreate?: (q: string) => void; multi?: boolean; footer?: React.ReactNode;
}) {
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const shown = useMemo(() => { const s = q.trim().toLowerCase(); return s ? options.filter(o => o.label.toLowerCase().includes(s)) : options; }, [q, options]);
  const canCreate = !!onCreate && q.trim() && !options.some(o => o.label.toLowerCase() === q.trim().toLowerCase());
  const total = shown.length + (canCreate ? 1 : 0);
  useEffect(() => setHi(0), [q]);
  useEffect(() => { listRef.current?.querySelector(`[data-i="${hi}"]`)?.scrollIntoView({ block: 'nearest' }); }, [hi]);
  const choose = (i: number) => { if (i < shown.length) onPick(shown[i].value); else if (canCreate) { onCreate!(q.trim()); setQ(''); } };
  return (
    <div onKeyDown={e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(total - 1, h + 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
      if (e.key === 'Enter') { e.preventDefault(); choose(hi); }
    }}>
      {searchable && (
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Search className="h-3.5 w-3.5 text-ink-3" />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={placeholder} className="h-9 flex-1 bg-transparent text-[13px] outline-none placeholder:text-ink-3" />
        </div>
      )}
      <div ref={listRef} className="thin-scroll max-h-64 overflow-y-auto p-1.5" role="listbox" tabIndex={searchable ? -1 : 0} autoFocus={!searchable}>
        {shown.map((o, i) => {
          const on = selected.includes(o.value);
          return (
            <button key={o.value || '__none'} data-i={i} role="option" aria-selected={on} type="button" onMouseEnter={() => setHi(i)} onClick={() => choose(i)}
              className={cn('flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] text-ink', hi === i && 'bg-hover')}>
              {multi && <span className={cn('grid h-4 w-4 place-items-center rounded-[5px] border', on ? 'border-brand-500 bg-brand-500 text-white' : 'border-[#c2cbd7]')}>{on && <Check className="h-3 w-3" strokeWidth={3} />}</span>}
              {o.icon && <span className="grid w-4 shrink-0 place-items-center">{o.icon}</span>}
              <span className="flex-1 truncate">{o.label}</span>
              {o.hint && <span className="text-[11.5px] text-ink-3">{o.hint}</span>}
              {!multi && on && <Check className="h-3.5 w-3.5 text-brand-600" />}
            </button>
          );
        })}
        {canCreate && (
          <button type="button" data-i={shown.length} onMouseEnter={() => setHi(shown.length)} onClick={() => choose(shown.length)}
            className={cn('flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] text-ink', hi === shown.length && 'bg-hover')}>
            <Plus className="h-3.5 w-3.5 text-ink-3" />Create “{q.trim()}”
          </button>
        )}
        {!total && <div className="px-2 py-6 text-center text-[12.5px] text-ink-3">No matches</div>}
      </div>
      {footer && <div className="border-t border-line p-1">{footer}</div>}
    </div>
  );
}

function usePicker() {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return { ref, open, setOpen, close: () => setOpen(false), toggle: () => setOpen(o => !o) };
}

/* =================== Status =================== */
export function StatusPicker({ boardId, value, onChange, variant = 'field', disabled, placeholder = 'Status' }: { boardId: string | null; value?: string | null; onChange: (columnId: string) => void; variant?: Variant; disabled?: boolean; placeholder?: string }) {
  const t = useTracker(); const p = usePicker();
  const cols = t.columnsOf(boardId); const cur = value ? t.column(value) : undefined;
  return (
    <>
      <Trigger ref={p.ref} variant={variant} disabled={disabled} onClick={p.toggle} label="Status" empty={!cur} active={p.open}>
        {cur ? <><StatusDot color={cur.color} done={cur.is_done} /><span className="truncate">{cur.name}</span></> : <><StatusDot />{placeholder}</>}
      </Trigger>
      <Popover anchor={p.ref} open={p.open} onClose={p.close} width={220}>
        <OptionList placeholder="Change status…" selected={value ? [value] : []}
          options={cols.map((c, i) => ({ value: c.id, label: c.name, icon: <StatusDot color={c.color} done={c.is_done} />, hint: String(i + 1) }))}
          onPick={v => { onChange(v); p.close(); }} />
      </Popover>
    </>
  );
}

/* =================== Assignee =================== */
/**
 * Pick any number of assignees. The list stays open so several people can be ticked.
 * `bulk`: for many selected cards — picking a person adds them to every card; "Unassign everyone" clears.
 */
export function AssigneePicker({ value, onChange, variant = 'field', disabled, compact, bulk }: {
  value?: string[] | null; onChange: (ids: string[]) => void; variant?: Variant; disabled?: boolean; compact?: boolean; bulk?: boolean;
}) {
  const t = useTracker(); const p = usePicker();
  const ids = value ?? [];
  const members = ids.map(id => t.member(id)).filter(Boolean) as NonNullable<ReturnType<typeof t.member>>[];
  const label = bulk ? 'Assign' : !members.length ? 'Unassigned' : members.length === 1 ? members[0].display_name : members.length === 2 ? `${members[0].display_name} & ${members[1].display_name}` : `${members[0].display_name} +${members.length - 1}`;
  const toggle = (id: string) => {
    if (bulk) { onChange(id ? [id] : []); p.close(); return; }
    if (!id) { onChange([]); return; }
    onChange(ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]);
  };
  // me first, then everyone else
  const people = [...t.db.team_members].sort((a, b) => (a.id === t.me.id ? -1 : b.id === t.me.id ? 1 : 0));
  return (
    <>
      <Trigger ref={p.ref} variant={variant} disabled={disabled} onClick={p.toggle} label={bulk ? 'Assign' : 'Assignees'} empty={!members.length} active={p.open}>
        {bulk ? <AvatarStack members={[]} size={18} /> : <AvatarStack members={members} size={18} max={compact ? 2 : 3} />}
        {!compact && <span className="truncate">{label}</span>}
      </Trigger>
      <Popover anchor={p.ref} open={p.open} onClose={p.close} width={240}>
        <OptionList multi={!bulk} placeholder={bulk ? 'Add to selected cards…' : 'Assign people…'} selected={bulk ? [] : ids}
          options={[{ value: '', label: bulk ? 'Unassign everyone' : 'Clear all', icon: <Avatar size={16} /> },
            ...people.map(x => ({ value: x.id, label: x.display_name, icon: <Avatar member={x} size={16} />, hint: x.id === t.me.id ? 'You' : undefined }))]}
          onPick={toggle}
          footer={!t.multiAssignReady ? <div className="px-3 py-2 text-[11.5px] text-amber-700">Only one person is saved until <b>migration_003_multiple_assignees.sql</b> is run in Supabase.</div>
            : !bulk && ids.length > 0 ? <div className="px-3 py-2 text-[11.5px] text-ink-3">{ids.length} assigned · click a name to add or remove</div> : undefined} />
      </Popover>
    </>
  );
}

/* =================== Priority =================== */
export function PriorityPicker({ value, onChange, variant = 'field', disabled, compact }: { value?: Priority | null; onChange: (p: Priority) => void; variant?: Variant; disabled?: boolean; compact?: boolean }) {
  const p = usePicker();
  return (
    <>
      <Trigger ref={p.ref} variant={variant} disabled={disabled} onClick={p.toggle} label="Priority" empty={!value} active={p.open}>
        {value ? <><PriorityIcon p={value} />{!compact && <span>{PRIORITY_META[value].label}</span>}</> : <><PriorityIcon p="low" />Priority</>}
      </Trigger>
      <Popover anchor={p.ref} open={p.open} onClose={p.close} width={190}>
        <OptionList searchable={false} selected={value ? [value] : []}
          options={PRIORITIES.map((x, i) => ({ value: x, label: PRIORITY_META[x].label, icon: <PriorityIcon p={x} />, hint: String(i + 1) }))}
          onPick={v => { onChange(v as Priority); p.close(); }} />
      </Popover>
    </>
  );
}

/* =================== Change type =================== */
export function ChangeTypePicker({ value, onChange, variant = 'field', disabled }: { value?: ChangeType | null; onChange: (v: ChangeType | null) => void; variant?: Variant; disabled?: boolean }) {
  const p = usePicker();
  return (
    <>
      <Trigger ref={p.ref} variant={variant} disabled={disabled} onClick={p.toggle} label="Change type" empty={!value} active={p.open}>
        <span className="truncate">{value ? CHANGE_TYPES[value] : 'Change type'}</span>
      </Trigger>
      <Popover anchor={p.ref} open={p.open} onClose={p.close} width={210}>
        <OptionList searchable={false} selected={[value ?? '']}
          options={[{ value: '', label: 'None' }, ...Object.entries(CHANGE_TYPES).map(([k, v]) => ({ value: k, label: v }))]}
          onPick={v => { onChange((v || null) as ChangeType | null); p.close(); }} />
      </Popover>
    </>
  );
}

/* =================== Free text option (section / category) =================== */
export function TextOptionPicker({ value, onChange, options, label, icon, variant = 'field', disabled }: {
  value?: string | null; onChange: (v: string | null) => void; options: string[]; label: string; icon?: React.ReactNode; variant?: Variant; disabled?: boolean;
}) {
  const p = usePicker();
  return (
    <>
      <Trigger ref={p.ref} variant={variant} disabled={disabled} onClick={p.toggle} label={label} empty={!value} active={p.open}>
        {icon}<span className="truncate">{value || label}</span>
      </Trigger>
      <Popover anchor={p.ref} open={p.open} onClose={p.close} width={240}>
        <OptionList placeholder={`Find or create ${label.toLowerCase()}…`} selected={value ? [value] : []}
          options={[...(value ? [{ value: '', label: `Clear ${label.toLowerCase()}`, icon: <X className="h-3.5 w-3.5 text-ink-3" /> }] : []), ...options.map(o => ({ value: o, label: o }))]}
          onPick={v => { onChange(v || null); p.close(); }} onCreate={q => { onChange(q.slice(0, 80)); p.close(); }} />
      </Popover>
    </>
  );
}
export function SectionPicker(props: { value?: string | null; onChange: (v: string | null) => void; variant?: Variant; disabled?: boolean }) {
  const t = useTracker();
  return <TextOptionPicker {...props} label="Section" options={t.sections} />;
}
export function CategoryPicker(props: { value?: string | null; onChange: (v: string | null) => void; variant?: Variant; disabled?: boolean }) {
  const t = useTracker();
  return <TextOptionPicker {...props} label="Category" options={[...new Set([...CATEGORIES, ...t.categories])].sort()} />;
}

/* =================== Labels (multi) =================== */
export function LabelsPicker({ value, onChange, variant = 'field', disabled }: { value: string[]; onChange: (v: string[]) => void; variant?: Variant; disabled?: boolean }) {
  const t = useTracker(); const p = usePicker();
  const all = [...new Set([...t.labels, ...value])].sort();
  const toggle = (l: string) => onChange(value.includes(l) ? value.filter(x => x !== l) : [...value, l].slice(0, 20));
  return (
    <>
      <Trigger ref={p.ref} variant={variant} disabled={disabled} onClick={p.toggle} label="Labels" empty={!value.length} active={p.open} className={variant === 'field' ? 'h-auto min-h-8 flex-wrap py-1' : ''}>
        {value.length ? value.map(l => <span key={l} className="inline-flex h-5 items-center gap-1 rounded border border-line bg-white px-1.5 text-[12px] text-ink-2"><span className="h-1.5 w-1.5 rounded-full bg-ink-3" />{l}</span>) : 'Labels'}
      </Trigger>
      <Popover anchor={p.ref} open={p.open} onClose={p.close} width={230}>
        <OptionList multi placeholder="Find or create label…" selected={value}
          options={all.map(l => ({ value: l, label: l }))} onPick={toggle} onCreate={q => toggle(q.replace(/^#/, '').slice(0, 40))} />
      </Popover>
    </>
  );
}

/* =================== Date picker =================== */
const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s: string) => new Date(s + 'T00:00:00');

export function Calendar({ value, onPick, min }: { value?: string | null; onPick: (d: string | null) => void; min?: string | null }) {
  const [view, setView] = useState(() => { const d = value ? parse(value) : new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const today = todayStr();
  const start = new Date(view); start.setDate(1 - ((view.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const add = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const nextMon = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return iso(d); };
  const quick: [string, string][] = [['Today', today], ['Tomorrow', add(1)], ['Next Monday', nextMon()], ['In 2 weeks', add(14)]];
  return (
    <div className="w-[264px] select-none">
      <div className="grid grid-cols-2 gap-1 border-b border-line p-2">
        {quick.map(([l, d]) => (
          <button key={l} type="button" onClick={() => onPick(d)} className={cn('flex h-7 items-center justify-between rounded-md px-2 text-[12.5px] hover:bg-hover', value === d ? 'bg-hover font-medium text-ink' : 'text-ink-2')}>
            {l}<span className="text-[11px] text-ink-3">{fmtDate(d, { weekday: 'short' }).split(',')[0]}</span>
          </button>
        ))}
      </div>
      <div className="p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[13px] font-semibold">{view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
          <span className="flex gap-0.5">
            <button type="button" aria-label="Previous month" onClick={() => setView(v => new Date(v.getFullYear(), v.getMonth() - 1, 1))} className="grid h-6 w-6 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink"><ChevronLeft className="h-4 w-4" /></button>
            <button type="button" aria-label="Next month" onClick={() => setView(v => new Date(v.getFullYear(), v.getMonth() + 1, 1))} className="grid h-6 w-6 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink"><ChevronRight className="h-4 w-4" /></button>
          </span>
        </div>
        <div className="grid grid-cols-7 text-center text-[11px] font-medium text-ink-3">{WEEK.map(w => <div key={w} className="py-1">{w}</div>)}</div>
        <div className="grid grid-cols-7 gap-y-0.5">
          {days.map(d => {
            const s = iso(d), inMonth = d.getMonth() === view.getMonth(), sel = s === value, isToday = s === today, before = !!min && s < min;
            return (
              <button key={s} type="button" disabled={before} onClick={() => onPick(s)}
                className={cn('mx-auto grid h-8 w-8 place-items-center rounded-lg text-[12.5px] tabular transition-colors disabled:cursor-not-allowed disabled:opacity-30',
                  sel ? 'bg-navy-800 font-semibold text-white' : isToday ? 'bg-brand-50 font-semibold text-brand-700 hover:bg-brand-100' : inMonth ? 'text-ink hover:bg-hover' : 'text-ink-3/60 hover:bg-hover')}>
                {d.getDate()}
              </button>
            );
          })}
        </div>
      </div>
      {value && (
        <div className="flex items-center justify-between border-t border-line px-3 py-2">
          <span className="text-[12px] text-ink-3">{parse(value).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
          <button type="button" onClick={() => onPick(null)} className="text-[12px] font-medium text-ink-2 hover:text-ink">Clear</button>
        </div>
      )}
    </div>
  );
}

export function DatePicker({ value, onChange, placeholder = 'Set date', variant = 'field', disabled, tone, min }: {
  value?: string | null; onChange: (d: string | null) => void; placeholder?: string; variant?: Variant; disabled?: boolean; tone?: 'bad' | 'warn' | null; min?: string | null;
}) {
  const p = usePicker();
  return (
    <>
      <Trigger ref={p.ref} variant={variant} disabled={disabled} onClick={p.toggle} label={placeholder} empty={!value} active={p.open}
        className={cn(tone === 'bad' && 'text-[#dc2626]', tone === 'warn' && 'text-[#b45309]')}>
        <CalIcon className="h-3.5 w-3.5 shrink-0 opacity-70" /><span className="truncate">{value ? fmtDate(value, { weekday: 'short' }) : placeholder}</span>
      </Trigger>
      <Popover anchor={p.ref} open={p.open} onClose={p.close} width={264}>
        <Calendar value={value} min={min} onPick={d => { onChange(d); p.close(); }} />
      </Popover>
    </>
  );
}

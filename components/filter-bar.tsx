'use client';
import { useRef, useState } from 'react';
import { ChevronDown, ListFilter, Search, X } from 'lucide-react';
import { useTracker, EMPTY_FILTERS, type Filters } from './tracker-provider';
import { Avatar, Popover, PriorityIcon, StatusDot } from './ui';
import { OptionList, type Opt } from './pickers';
import { CHANGE_TYPES, PRIORITIES, PRIORITY_META } from '@/lib/constants';
import { cn } from '@/lib/utils';

function FilterPill({ k, label, options, searchable = true }: { k: keyof Filters; label: string; options: Opt[]; searchable?: boolean }) {
  const t = useTracker();
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const v = t.filters[k];
  const cur = options.find(o => o.value === v);
  return (
    <>
      <button ref={ref} type="button" onClick={() => setOpen(o => !o)}
        className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors',
          v ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-line-strong bg-white text-ink-2 hover:border-[#c2cbd7]')}>
        {cur ? <>{cur.icon}<span className="text-ink-3">{label}:</span><span className="max-w-[140px] truncate font-medium">{cur.label}</span></> : <>{label}<ChevronDown className="h-3 w-3 text-ink-3" /></>}
        {v && <span role="button" aria-label={`Clear ${label}`} onClick={e => { e.stopPropagation(); t.setFilters({ ...t.filters, [k]: '' }); }} className="-mr-0.5 ml-0.5 rounded text-ink-3 hover:text-ink"><X className="h-3 w-3" /></span>}
      </button>
      <Popover anchor={ref} open={open} onClose={() => setOpen(false)} width={230}>
        <OptionList searchable={searchable && options.length > 6} selected={[v]} options={options} placeholder={`Filter by ${label.toLowerCase()}…`}
          onPick={x => { t.setFilters({ ...t.filters, [k]: x === v ? '' : x }); setOpen(false); }} />
      </Popover>
    </>
  );
}

export function FilterBar({ right }: { right?: React.ReactNode }) {
  const t = useTracker();
  const mine = t.filters.assignee === t.me.id;
  const total = t.cardsOf(t.boardId).length, shown = t.visibleCards(t.boardId).length;
  return (
    <div className="thin-scroll -mx-3 mb-5 flex items-center gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&>*]:shrink-0">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
        <input value={t.search} onChange={e => t.setSearch(e.target.value)} placeholder="Filter cards…" aria-label="Filter cards by text"
          className="h-9 w-40 rounded-full border border-line-strong bg-white pr-3 pl-9 text-[13px] outline-none placeholder:text-ink-3 focus:border-brand-400 focus:ring-4 focus:ring-brand-100 sm:w-48" />
      </div>
      <button onClick={() => t.setFilters({ ...t.filters, assignee: mine ? '' : t.me.id })}
        className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors',
          mine ? 'border-navy-900 bg-navy-900 text-white' : 'border-line-strong bg-white text-ink-2 hover:border-[#c2cbd7]')}>
        <Avatar member={t.me} size={14} />My cards
      </button>
      <span className="mx-1 hidden h-4 w-px bg-line sm:block" />
      <ListFilter className="hidden h-3.5 w-3.5 text-ink-3 sm:block" />
      <FilterPill k="assignee" label="Assignee" options={[{ value: '__none', label: 'Unassigned', icon: <Avatar size={14} /> }, ...t.db.team_members.map(m => ({ value: m.id, label: m.display_name, icon: <Avatar member={m} size={14} /> }))]} />
      <FilterPill k="status" label="Status" searchable={false} options={[
        { value: 'open', label: 'Open', icon: <StatusDot color="#a1a1aa" /> }, { value: 'active', label: 'In progress', icon: <StatusDot color="#f59e0b" /> }, { value: 'done', label: 'Done', icon: <StatusDot color="#16a34a" done /> }, { value: 'overdue', label: 'Overdue', icon: <StatusDot color="#dc2626" /> }]} />
      <FilterPill k="priority" label="Priority" searchable={false} options={PRIORITIES.map(p => ({ value: p, label: PRIORITY_META[p].label, icon: <PriorityIcon p={p} /> }))} />
      <FilterPill k="section" label="Section" options={t.sections.map(s => ({ value: s, label: s }))} />
      <FilterPill k="category" label="Category" options={t.categories.map(s => ({ value: s, label: s }))} />
      <FilterPill k="change_type" label="Change" searchable={false} options={Object.entries(CHANGE_TYPES).map(([k, v]) => ({ value: k, label: v }))} />
      {t.labels.length > 0 && <FilterPill k="label" label="Label" options={t.labels.map(l => ({ value: l, label: l }))} />}
      {t.filtersActive && (
        <button onClick={() => { t.setFilters(EMPTY_FILTERS); t.setSearch(''); }} className="h-9 rounded-full px-3 text-[13px] font-medium text-ink-3 hover:bg-hover hover:text-ink">Clear all</button>
      )}
      <div className="ml-auto flex items-center gap-2">
        <span className="text-[12px] text-ink-3 tabular">{shown === total ? `${total} cards` : `${shown} of ${total}`}</span>
        {right}
      </div>
    </div>
  );
}

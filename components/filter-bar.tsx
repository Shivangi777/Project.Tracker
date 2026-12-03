'use client';
import { ChevronDown, FilterX, User } from 'lucide-react';
import { useTracker, EMPTY_FILTERS, type Filters } from './tracker-provider';
import { CHANGE_TYPES, PRIORITIES, PRIORITY_META } from '@/lib/constants';
import { cn } from '@/lib/utils';

function Pill({ k, label, options }: { k: keyof Filters; label: string; options: [string, string][] }) {
  const t = useTracker();
  const v = t.filters[k];
  const active = !!v;
  return (
    <div className="relative">
      <select value={v} onChange={e => t.setFilters({ ...t.filters, [k]: e.target.value })} aria-label={label}
        className={cn('h-9 cursor-pointer appearance-none rounded-full border pr-8 pl-3.5 text-[13px] font-medium transition focus:ring-4 focus:ring-brand-100 focus:outline-none',
          active ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300')}>
        <option value="">{label}</option>
        {options.map(([val, l]) => <option key={val} value={val}>{l}</option>)}
      </select>
      <ChevronDown className={cn('pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2', active ? 'text-brand-500' : 'text-slate-400')} />
    </div>
  );
}

export function FilterBar({ right }: { right?: React.ReactNode }) {
  const t = useTracker();
  const mine = t.filters.assignee === t.me.id;
  const total = t.cardsOf(t.boardId).length, shown = t.visibleCards(t.boardId).length;
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      <button onClick={() => t.setFilters({ ...t.filters, assignee: mine ? '' : t.me.id })}
        className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition',
          mine ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300')}>
        <User className="h-3.5 w-3.5" />My cards
      </button>
      <Pill k="assignee" label="Anyone" options={[['__none', 'Unassigned'], ...t.db.team_members.map(m => [m.id, m.display_name] as [string, string])]} />
      <Pill k="status" label="Any status" options={[['open', 'Open'], ['done', 'Done'], ['overdue', 'Overdue']]} />
      <Pill k="priority" label="Any priority" options={PRIORITIES.map(p => [p, PRIORITY_META[p].label])} />
      <Pill k="section" label="All sections" options={t.sections.map(s => [s, s])} />
      <Pill k="category" label="All categories" options={t.categories.map(s => [s, s])} />
      <Pill k="change_type" label="Any change" options={Object.entries(CHANGE_TYPES)} />
      {t.labels.length > 0 && <Pill k="label" label="Any label" options={t.labels.map(l => [l, '#' + l])} />}
      {t.filtersActive && (
        <button onClick={() => { t.setFilters(EMPTY_FILTERS); t.setSearch(''); }} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800">
          <FilterX className="h-3.5 w-3.5" />Clear
        </button>
      )}
      <div className="ml-auto flex items-center gap-3">
        <span className="text-xs font-medium text-slate-400 tabular-nums">{shown === total ? `${total} cards` : `${shown} of ${total} cards`}</span>
        {right}
      </div>
    </div>
  );
}

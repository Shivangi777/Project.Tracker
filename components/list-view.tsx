'use client';
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Rows3, ChevronRight } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar, Button, Chip, EmptyState, PriorityBadge, Skeleton } from './ui';
import { FilterBar } from './filter-bar';
import { CHANGE_TYPES, PRIORITIES, PRIORITY_META } from '@/lib/constants';
import { cn, dueInfo, fmtDateTime, timeAgo, todayStr } from '@/lib/utils';
import type { Card } from '@/lib/types';

type SortKey = 'title' | 'status' | 'section' | 'priority' | 'assignee' | 'assigned_by' | 'created_by' | 'due_date' | 'updated_at';
const GROUPS = { none: 'No grouping', status: 'Status', section: 'Section', assignee: 'Assignee', priority: 'Priority', category: 'Category' } as const;

export function ListView() {
  const t = useTracker();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'status', dir: 1 });
  const [group, setGroup] = useState<keyof typeof GROUPS>('status');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const cols = t.columnsOf(t.boardId);

  const val = (c: Card, k: SortKey): string | number => {
    switch (k) {
      case 'status': return (t.column(c.column_id)?.position ?? 0) * 1e7 + c.position;
      case 'priority': return PRIORITIES.indexOf(c.priority);
      case 'assignee': return c.assignee_id ? t.memberName(c.assignee_id) : '~';
      case 'assigned_by': return c.assigned_by ? t.memberName(c.assigned_by) : '~';
      case 'created_by': return t.memberName(c.created_by);
      case 'due_date': return c.due_date ?? '9999';
      default: return String(c[k] ?? '~').toLowerCase();
    }
  };
  const rows = useMemo(() => t.visibleCards(t.boardId).sort((a, b) => { const x = val(a, sort.key), y = val(b, sort.key); return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, sort]);
  const groupOf = (c: Card): [string, string | undefined] => {
    switch (group) {
      case 'status': { const col = t.column(c.column_id); return [col?.name ?? '', col?.color]; }
      case 'section': return [c.section || 'No section', '#1593b8'];
      case 'assignee': return [c.assignee_id ? t.memberName(c.assignee_id) : 'Unassigned', t.member(c.assignee_id)?.color ?? '#94a3b8'];
      case 'priority': return [PRIORITY_META[c.priority].label, PRIORITY_META[c.priority].color];
      case 'category': return [c.category || 'No category', '#64748b'];
      default: return ['', undefined];
    }
  };
  const groups = new Map<string, { color?: string; rows: Card[] }>();
  if (group === 'status') cols.forEach(c => groups.set(c.name, { color: c.color, rows: [] }));
  if (group === 'priority') PRIORITIES.forEach(p => groups.set(PRIORITY_META[p].label, { color: PRIORITY_META[p].color, rows: [] }));
  rows.forEach(c => { const [g, color] = groupOf(c); if (!groups.has(g)) groups.set(g, { color, rows: [] }); groups.get(g)!.rows.push(c); });

  const exportCsv = () => {
    const head = ['Title', 'Board', 'Status', 'Section', 'Category', 'Change type', 'Priority', 'Assignee', 'Assigned by', 'Assigned at', 'Created by', 'Created at', 'Start', 'Due', 'Completed at', 'Checklist done', 'Checklist total', 'Labels', 'Old URL', 'New URL', 'Description', 'What changed'];
    const q = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }; // CSV-injection safe
    const lines = rows.map(c => { const it = t.checklistOf(c.id); return [c.title, t.db.boards.find(b => b.id === c.board_id)?.name, t.column(c.column_id)?.name, c.section, c.category, c.change_type ? CHANGE_TYPES[c.change_type] : '', c.priority,
      c.assignee_id ? t.memberName(c.assignee_id) : '', c.assigned_by ? t.memberName(c.assigned_by) : '', c.assigned_at, t.memberName(c.created_by), c.created_at, c.start_date, c.due_date, c.completed_at,
      it.filter(i => i.done).length, it.length, (c.labels || []).join(' '), c.old_url, c.new_url, c.description, c.change_notes].map(q).join(','); });
    const blob = new Blob(['﻿' + [head.map(q).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `gteams-migration-${todayStr()}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };

  if (t.loading) return <Skeleton className="h-[70vh]" />;
  const Th = ({ k, children, className }: { k?: SortKey; children: React.ReactNode; className?: string }) => (
    <th className={cn('sticky top-0 z-10 bg-slate-50/95 px-3 py-3 text-left text-[11px] font-bold tracking-wider whitespace-nowrap text-slate-500 uppercase backdrop-blur', k && 'cursor-pointer select-none hover:text-navy-900', className)}
      onClick={() => k && setSort(s => ({ key: k, dir: s.key === k ? (s.dir === 1 ? -1 : 1) : 1 }))}>
      <span className="inline-flex items-center gap-1">{children}{k && sort.key === k && (sort.dir === 1 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}</span>
    </th>
  );
  const inline = 'h-8 cursor-pointer appearance-none rounded-lg border border-transparent bg-transparent px-2 text-[13px] font-medium transition hover:border-slate-200 hover:bg-white focus:border-brand-300 focus:outline-none';

  return (
    <>
      <FilterBar right={<>
        <select value={group} onChange={e => setGroup(e.target.value as keyof typeof GROUPS)} className="h-9 rounded-full border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-600" aria-label="Group by">
          {Object.entries(GROUPS).map(([k, v]) => <option key={k} value={k}>{k === 'none' ? v : `Group: ${v}`}</option>)}
        </select>
        <Button size="sm" onClick={exportCsv}><Download className="h-3.5 w-3.5" />CSV</Button>
      </>} />
      <div className="panel overflow-hidden">
        {!rows.length ? <EmptyState icon={Rows3} title="No cards match" body="Try clearing some filters." /> : (
          <div className="scrollbar-thin max-h-[calc(100vh-230px)] overflow-auto">
            <table className="w-full border-separate border-spacing-0 text-sm">
              <thead><tr>
                <Th k="title" className="min-w-[320px] pl-5">Card</Th><Th k="status">Status</Th><Th k="section">Section</Th><Th k="priority">Priority</Th>
                <Th k="assignee">Assignee</Th><Th k="assigned_by">Assigned by</Th><Th k="created_by">Created by</Th><Th k="due_date">Due</Th><Th>Checklist</Th><Th k="updated_at" className="pr-5">Updated</Th>
              </tr></thead>
              <tbody>
                {[...groups.entries()].filter(([, g]) => g.rows.length || group === 'status').map(([name, g]) => (
                  <GroupRows key={name} name={name} color={g.color} show={group !== 'none'} count={g.rows.length} collapsed={collapsed.has(name)}
                    toggle={() => setCollapsed(s => { const n = new Set(s); if (n.has(name)) n.delete(name); else n.add(name); return n; })}>
                    {g.rows.map(c => {
                      const col = t.column(c.column_id), done = t.isDone(c), due = dueInfo(c.due_date, done), it = t.checklistOf(c.id), itDone = it.filter(i => i.done).length;
                      return (
                        <tr key={c.id} className="group">
                          <td className="border-b border-slate-100 py-2.5 pr-3 pl-5 group-hover:bg-slate-50/70">
                            <button onClick={() => t.openCard(c.id)} className={cn('text-left font-semibold hover:text-brand-600', done ? 'text-slate-400 line-through' : 'text-navy-900')}>{c.title}</button>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {c.change_type && <Chip>{CHANGE_TYPES[c.change_type]}</Chip>}
                              {c.category && <Chip>{c.category}</Chip>}
                              {(c.labels || []).map(l => <span key={l} className="text-[11px] text-slate-400">#{l}</span>)}
                            </div>
                          </td>
                          <td className="border-b border-slate-100 px-3 group-hover:bg-slate-50/70">
                            <div className="relative">
                              <span className="pointer-events-none absolute top-1/2 left-2 h-2 w-2 -translate-y-1/2 rounded-full" style={{ background: col?.color }} />
                              <select value={c.column_id} className={cn(inline, 'pl-6')} aria-label="Status"
                                onChange={e => { const list = t.db.cards.filter(x => x.column_id === e.target.value); t.actions.moveCard(c.id, e.target.value, Math.max(0, ...list.map(x => x.position)) + 1000); }}>
                                {cols.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                              </select>
                            </div>
                          </td>
                          <td className="border-b border-slate-100 px-3 whitespace-nowrap group-hover:bg-slate-50/70">{c.section && <Chip color="#1593b8">{c.section}</Chip>}</td>
                          <td className="border-b border-slate-100 px-3 group-hover:bg-slate-50/70"><PriorityBadge p={c.priority} compact /></td>
                          <td className="border-b border-slate-100 px-3 group-hover:bg-slate-50/70">
                            <div className="flex items-center gap-1.5">
                              <Avatar member={t.member(c.assignee_id)} size={22} ring={false} />
                              <select value={c.assignee_id ?? ''} className={inline} aria-label="Assignee" onChange={e => t.actions.updateCard(c.id, { assignee_id: e.target.value || null }, 'Assignee updated')}>
                                <option value="">Unassigned</option>{t.db.team_members.map(m => <option key={m.id} value={m.id}>{m.display_name}</option>)}
                              </select>
                            </div>
                          </td>
                          <td className="border-b border-slate-100 px-3 whitespace-nowrap text-slate-500 group-hover:bg-slate-50/70">{c.assigned_by ? t.memberName(c.assigned_by) : <span className="text-slate-300">—</span>}</td>
                          <td className="border-b border-slate-100 px-3 whitespace-nowrap text-slate-500 group-hover:bg-slate-50/70">{t.memberName(c.created_by)}</td>
                          <td className="border-b border-slate-100 px-3 whitespace-nowrap group-hover:bg-slate-50/70">
                            {due && <span className={cn('rounded-md px-1.5 py-0.5 text-xs font-semibold', due.tone === 'bad' ? 'bg-red-50 text-red-600' : due.tone === 'warn' ? 'bg-amber-50 text-amber-700' : 'text-slate-500')}>{due.label}</span>}
                          </td>
                          <td className="border-b border-slate-100 px-3 whitespace-nowrap text-xs text-slate-500 group-hover:bg-slate-50/70">{it.length ? `${itDone}/${it.length}` : ''}</td>
                          <td className="border-b border-slate-100 px-3 pr-5 text-xs whitespace-nowrap text-slate-400 group-hover:bg-slate-50/70" title={fmtDateTime(c.updated_at)}>{timeAgo(c.updated_at)}</td>
                        </tr>
                      );
                    })}
                  </GroupRows>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

function GroupRows({ name, color, show, count, collapsed, toggle, children }: { name: string; color?: string; show: boolean; count: number; collapsed: boolean; toggle: () => void; children: React.ReactNode }) {
  return (
    <>
      {show && (
        <tr><td colSpan={10} className="border-b border-slate-100 bg-white px-5 py-2.5">
          <button onClick={toggle} className="flex items-center gap-2 text-[13px] font-bold text-navy-900">
            <ChevronRight className={cn('h-4 w-4 text-slate-400 transition', !collapsed && 'rotate-90')} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{name}
            <span className="rounded-full bg-slate-100 px-2 text-[11px] font-semibold text-slate-500">{count}</span>
          </button>
        </td></tr>
      )}
      {!collapsed && children}
    </>
  );
}

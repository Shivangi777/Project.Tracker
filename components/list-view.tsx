'use client';
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, Download, Lock, Rows3, Layers } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Avatar, Button, Checkbox, EmptyState, Menu, PriorityIcon, Skeleton, StatusDot, Tag } from './ui';
import { AssigneePicker, DatePicker, PriorityPicker, StatusPicker } from './pickers';
import { FilterBar } from './filter-bar';
import { CHANGE_TYPES, PRIORITIES, PRIORITY_META } from '@/lib/constants';
import { cn, dueInfo, fmtDateTime, timeAgo, todayStr } from '@/lib/utils';
import type { Card } from '@/lib/types';

type SortKey = 'title' | 'status' | 'section' | 'priority' | 'assignee' | 'due_date' | 'updated_at' | 'created_by';
const GROUPS = { none: 'None', status: 'Status', section: 'Section', assignee: 'Assignee', priority: 'Priority', category: 'Category' } as const;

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
      case 'assignee': return c.assignee_ids.length ? c.assignee_ids.map(t.memberName).join(', ') : '~';
      case 'created_by': return t.memberName(c.created_by);
      case 'due_date': return c.due_date ?? '9999';
      default: return String(c[k] ?? '~').toLowerCase();
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => t.visibleCards(t.boardId).sort((a, b) => { const x = val(a, sort.key), y = val(b, sort.key); return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; }), [t, sort]);
  // a card with several assignees appears under each of them
  const groupsOf = (c: Card): [string, React.ReactNode][] =>
    group === 'assignee'
      ? (c.assignee_ids.length ? c.assignee_ids.map(id => [t.memberName(id), <Avatar key="a" member={t.member(id)} size={16} />] as [string, React.ReactNode]) : [['Unassigned', <Avatar key="a" size={16} />]])
      : [groupOf(c)];
  const groupOf = (c: Card): [string, React.ReactNode] => {
    switch (group) {
      case 'status': { const col = t.column(c.column_id); return [col?.name ?? '', <StatusDot key="s" color={col?.color} done={col?.is_done} />]; }
      case 'section': return [c.section || 'No section', null];
      case 'priority': return [PRIORITY_META[c.priority].label, <PriorityIcon key="p" p={c.priority} />];
      case 'category': return [c.category || 'No category', null];
      default: return ['', null];
    }
  };
  const groups = new Map<string, { icon: React.ReactNode; rows: Card[] }>();
  if (group === 'status') cols.forEach(c => groups.set(c.name, { icon: <StatusDot color={c.color} done={c.is_done} />, rows: [] }));
  rows.forEach(c => groupsOf(c).forEach(([g, icon]) => { if (!groups.has(g)) groups.set(g, { icon, rows: [] }); groups.get(g)!.rows.push(c); }));
  const ordered = [...new Set([...groups.values()].flatMap(g => g.rows.map(r => r.id)))];
  const selCount = rows.filter(r => t.selected.has(r.id)).length;

  const exportCsv = () => {
    const head = ['Title', 'Board', 'Status', 'Section', 'Category', 'Change type', 'Priority', 'Assignees', 'Assigned by', 'Assigned at', 'Created by', 'Created at', 'Start', 'Due', 'Completed at', 'Checklist done', 'Checklist total', 'Labels', 'Old URL', 'New URL', 'Description', 'What changed'];
    const q = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const pick = selCount ? rows.filter(r => t.selected.has(r.id)) : rows;
    const lines = pick.map(c => { const it = t.checklistOf(c.id); return [c.title, t.db.boards.find(b => b.id === c.board_id)?.name, t.column(c.column_id)?.name, c.section, c.category, c.change_type ? CHANGE_TYPES[c.change_type] : '', c.priority,
      c.assignee_ids.map(t.memberName).join(', '), c.assigned_by ? t.memberName(c.assigned_by) : '', c.assigned_at, t.memberName(c.created_by), c.created_at, c.start_date, c.due_date, c.completed_at,
      it.filter(i => i.done).length, it.length, (c.labels || []).join(' '), c.old_url, c.new_url, c.description, c.change_notes].map(q).join(','); });
    const blob = new Blob(['﻿' + [head.map(q).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `gteams-tracker-${todayStr()}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };

  if (t.loading) return <Skeleton className="h-[70vh]" />;
  const Th = ({ k, children, className }: { k?: SortKey; children?: React.ReactNode; className?: string }) => (
    <th className={cn('sticky top-0 z-10 h-10 border-b border-line bg-[#f6f8fb] px-2 text-left text-[11px] font-bold tracking-wider whitespace-nowrap text-ink-3 uppercase', k && 'cursor-pointer select-none hover:text-ink', className)}
      onClick={() => k && setSort(s => ({ key: k, dir: s.key === k ? (s.dir === 1 ? -1 : 1) : 1 }))}>
      <span className="inline-flex items-center gap-1">{children}{k && sort.key === k && (sort.dir === 1 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}</span>
    </th>
  );
  const td = 'h-11 border-b border-line px-2';

  return (
    <>
      <FilterBar right={<>
        <Menu width={180} trigger={open => <Button size="sm" onClick={open}><Layers className="h-3.5 w-3.5" />Group: {GROUPS[group]}</Button>}
          items={Object.entries(GROUPS).map(([k, v]) => ({ label: v, hint: k === group ? '✓' : undefined, onClick: () => setGroup(k as keyof typeof GROUPS) }))} />
        <Button size="sm" onClick={exportCsv}><Download className="h-3.5 w-3.5" />{selCount ? `Export ${selCount}` : 'Export'}</Button>
      </>} />
      <div className="surface overflow-hidden">
        {!rows.length ? <EmptyState icon={Rows3} title="No cards match" body="Try clearing some filters." /> : (
          <div className="thin-scroll max-h-[calc(100vh-170px)] overflow-auto">
            <table className="w-full border-separate border-spacing-0 text-[13px]">
              <thead><tr>
                <Th className="w-10 pl-4"><Checkbox label="Select all" checked={selCount === rows.length} indeterminate={selCount > 0 && selCount < rows.length} onChange={() => (selCount === rows.length ? t.clearSelection() : t.selectMany(rows.map(r => r.id)))} /></Th>
                <Th k="title" className="min-w-[300px]">Title</Th><Th k="status">Status</Th><Th k="priority">Priority</Th><Th k="assignee">Assignees</Th>
                <Th k="due_date">Due</Th><Th k="section">Section</Th><Th k="created_by">Created by</Th><Th k="updated_at" className="pr-4">Updated</Th>
              </tr></thead>
              <tbody>
                {[...groups.entries()].filter(([, g]) => g.rows.length || group === 'status').map(([name, g]) => (
                  <GroupRows key={name} name={name} icon={g.icon} show={group !== 'none'} count={g.rows.length} collapsed={collapsed.has(name)}
                    toggle={() => setCollapsed(s => { const n = new Set(s); if (n.has(name)) n.delete(name); else n.add(name); return n; })}>
                    {g.rows.map(c => {
                      const done = t.isDone(c), due = dueInfo(c.due_date, done), it = t.checklistOf(c.id), sel = t.selected.has(c.id);
                      return (
                        <tr key={c.id} className={cn('group', sel ? 'bg-brand-50/70' : 'hover:bg-[#f8fafc]')}>
                          <td className={cn(td, 'pl-4')}><Checkbox label="Select card" checked={sel} onChange={(_, e) => t.toggleSelect(c.id, { range: e.shiftKey, ordered })} /></td>
                          <td className={td}>
                            <button onClick={() => t.openCard(c.id)} className={cn('flex max-w-[520px] items-center gap-2 text-left', done ? 'text-ink-3' : 'text-ink')}>
                              {!done && t.openBlockers(c.id).length > 0 && <Lock className="h-3.5 w-3.5 shrink-0 text-[#b45309]" aria-label="Blocked" />}
                              <span className="truncate font-semibold text-navy-900 hover:text-brand-700">{c.title}</span>
                              {it.length > 0 && <span className="shrink-0 text-[11.5px] text-ink-3 tabular">{it.filter(i => i.done).length}/{it.length}</span>}
                              {c.labels?.slice(0, 2).map(l => <Tag key={l} className="shrink-0">{l}</Tag>)}
                            </button>
                          </td>
                          <td className={td}><StatusPicker variant="cell" boardId={c.board_id} value={c.column_id} onChange={v => { const l = t.db.cards.filter(x => x.column_id === v); t.actions.moveCard(c.id, v, Math.max(0, ...l.map(x => x.position)) + 1000); }} /></td>
                          <td className={td}><PriorityPicker variant="cell" value={c.priority} onChange={v => t.actions.updateCard(c.id, { priority: v })} /></td>
                          <td className={td}><AssigneePicker variant="cell" value={c.assignee_ids} onChange={v => t.actions.updateCard(c.id, { assignee_ids: v })} /></td>
                          <td className={td}><DatePicker variant="cell" value={c.due_date} placeholder="—" tone={due?.tone === 'bad' ? 'bad' : due?.tone === 'warn' ? 'warn' : null} onChange={v => t.actions.updateCard(c.id, { due_date: v })} /></td>
                          <td className={cn(td, 'whitespace-nowrap text-ink-2')}>{c.section ?? <span className="text-ink-3">—</span>}</td>
                          <td className={cn(td, 'whitespace-nowrap text-ink-2')}>{t.memberName(c.created_by)}</td>
                          <td className={cn(td, 'pr-4 whitespace-nowrap text-ink-3')} title={fmtDateTime(c.updated_at)}>{timeAgo(c.updated_at)}</td>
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

function GroupRows({ name, icon, show, count, collapsed, toggle, children }: { name: string; icon: React.ReactNode; show: boolean; count: number; collapsed: boolean; toggle: () => void; children: React.ReactNode }) {
  return (
    <>
      {show && (
        <tr><td colSpan={9} className="h-10 border-b border-line bg-white px-4">
          <button onClick={toggle} className="flex items-center gap-2 text-[13px] font-bold text-navy-900">
            <ChevronRight className={cn('h-3.5 w-3.5 text-ink-3 transition-transform', !collapsed && 'rotate-90')} />{icon}{name}<span className="font-normal text-ink-3 tabular">{count}</span>
          </button>
        </td></tr>
      )}
      {!collapsed && children}
    </>
  );
}

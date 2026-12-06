'use client';
import { Tag as TagIcon, Trash2, X } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Button, IconButton } from './ui';
import { AssigneePicker, DatePicker, PriorityPicker, StatusPicker, TextOptionPicker } from './pickers';

export function BulkBar() {
  const t = useTracker();
  const ids = [...t.selected];
  if (!ids.length) return null;
  const cards = t.db.cards.filter(c => t.selected.has(c.id));
  const boards = new Set(cards.map(c => c.board_id));
  const oneBoard = boards.size === 1 ? [...boards][0] : null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[90] flex justify-center px-4">
      <div role="toolbar" aria-label="Bulk actions" className="pointer-events-auto flex animate-in flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-white p-2 shadow-lift [&_button[aria-haspopup]]:text-ink-2">
        <span className="flex h-8 items-center gap-2 rounded-lg bg-navy-900 px-3 text-[12.5px] font-medium text-white tabular">
          {ids.length} selected
          <button aria-label="Clear selection" onClick={t.clearSelection} className="text-white/60 hover:text-white"><X className="h-3.5 w-3.5" /></button>
        </span>
        <span className="mx-1 h-5 w-px bg-line" />
        {oneBoard && <StatusPicker variant="chip" boardId={oneBoard} value={null} placeholder="Move to" onChange={v => t.actions.bulkMove(ids, v)} />}
        <AssigneePicker variant="chip" value={undefined} onChange={v => t.actions.bulkUpdate(ids, { assignee_id: v })} />
        <PriorityPicker variant="chip" value={null} onChange={v => t.actions.bulkUpdate(ids, { priority: v })} />
        <DatePicker variant="chip" value={null} placeholder="Due date" onChange={v => t.actions.bulkUpdate(ids, { due_date: v })} />
        <TextOptionPicker variant="chip" label="Add label" icon={<TagIcon className="h-3.5 w-3.5" />} options={t.labels} value={null} onChange={v => v && t.actions.bulkLabel(ids, v)} />
        <span className="mx-1 h-5 w-px bg-line" />
        <Button size="sm" variant="ghost" className="text-[#dc2626] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
          onClick={() => t.setDialog({ kind: 'confirm', danger: true, confirmLabel: `Delete ${ids.length}`, title: `Delete ${ids.length} card${ids.length > 1 ? 's' : ''}?`,
            body: 'They will be permanently deleted along with their checklists and comments. The activity log keeps a record.', onConfirm: () => { t.actions.bulkDelete(ids); } })}>
          <Trash2 className="h-3.5 w-3.5" />Delete
        </Button>
        <IconButton className="sm:hidden" onClick={t.clearSelection} aria-label="Close"><X className="h-4 w-4" /></IconButton>
      </div>
    </div>
  );
}

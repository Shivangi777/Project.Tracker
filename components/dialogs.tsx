'use client';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Button, Checkbox, Modal, StatusDot } from './ui';
import { SWATCHES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { BOARD_ICONS } from './app-shell';
import type { Board, Column } from '@/lib/types';

function Swatches({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {SWATCHES.map(c => (
        <button type="button" key={c} onClick={() => onChange(c)} aria-label={c}
          className={cn('grid h-6 w-6 place-items-center rounded-md transition-transform hover:scale-110', value === c && 'ring-2 ring-offset-2')} style={{ background: c, ['--tw-ring-color' as string]: c }}>
          {value === c && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
        </button>
      ))}
    </div>
  );
}
function Toggle({ checked, onChange, title, body }: { checked: boolean; onChange: (v: boolean) => void; title: string; body: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-md border border-line p-3">
      <Checkbox checked={checked} onChange={onChange} className="mt-0.5" />
      <span className="text-[13px]"><span className="font-medium">{title}</span><br /><span className="text-ink-3">{body}</span></span>
    </label>
  );
}

export function Dialogs() {
  const t = useTracker();
  const d = t.dialog;
  if (!d) return null;
  const close = () => t.setDialog(null);
  if (d.kind === 'board') return <BoardDialog board={d.board} onClose={close} />;
  if (d.kind === 'column') return <ColumnDialog column={d.column} boardId={d.boardId} onClose={close} />;
  if (d.kind === 'deleteColumn') return <DeleteColumnDialog column={d.column} onClose={close} />;
  return <ConfirmDialog {...d} onClose={close} />;
}

function BoardDialog({ board, onClose }: { board?: Board; onClose: () => void }) {
  const t = useTracker();
  const [name, setName] = useState(board?.name ?? '');
  const [description, setDescription] = useState(board?.description ?? '');
  const [color, setColor] = useState(board?.color ?? SWATCHES[0]);
  const [icon, setIcon] = useState(board?.icon ?? 'layout');
  const [defaults, setDefaults] = useState(true);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!name.trim()) return; setBusy(true);
    const row = { name: name.trim(), description: description.trim() || null, color, icon };
    if (board) await t.actions.updateBoard(board.id, row); else await t.actions.createBoard(row, defaults);
    onClose();
  };
  return (
    <Modal title={board ? 'Edit board' : 'New board'} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" form="board-form" disabled={busy || !name.trim()}>{board ? 'Save' : 'Create board'}</Button></>}>
      <form id="board-form" onSubmit={submit} className="space-y-4">
        <div><label className="label">Name</label><input autoFocus className="input" value={name} onChange={e => setName(e.target.value)} maxLength={120} /></div>
        <div><label className="label">Description</label><textarea className="input min-h-16" value={description} onChange={e => setDescription(e.target.value)} maxLength={2000} /></div>
        <div><label className="label">Colour</label><Swatches value={color} onChange={setColor} /></div>
        <div><label className="label">Icon</label>
          <div className="flex gap-1.5">{Object.entries(BOARD_ICONS).map(([k, I]) => (
            <button type="button" key={k} onClick={() => setIcon(k)} aria-label={k}
              className={cn('grid h-8 w-8 place-items-center rounded-md border transition-colors', icon === k ? 'border-navy-800 bg-navy-800 text-white' : 'border-line-strong text-ink-3 hover:bg-hover')}><I className="h-4 w-4" /></button>
          ))}</div>
        </div>
        {!board && <Toggle checked={defaults} onChange={setDefaults} title="Add standard columns" body="Backlog, To Do, In Progress, In Review, Blocked, Done" />}
      </form>
    </Modal>
  );
}

function ColumnDialog({ column, boardId, onClose }: { column?: Column; boardId: string; onClose: () => void }) {
  const t = useTracker();
  const [name, setName] = useState(column?.name ?? '');
  const [color, setColor] = useState(column?.color ?? '#64748b');
  const [wip, setWip] = useState(column?.wip_limit ? String(column.wip_limit) : '');
  const [isDone, setIsDone] = useState(column?.is_done ?? false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!name.trim()) return;
    const row = { name: name.trim(), color, wip_limit: wip ? Math.max(1, parseInt(wip, 10)) : null, is_done: isDone };
    if (column) await t.actions.updateColumn(column.id, row); else await t.actions.createColumn({ ...row, board_id: boardId });
    onClose();
  };
  return (
    <Modal title={column ? 'Edit column' : 'New column'} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" form="col-form" disabled={!name.trim()}>{column ? 'Save' : 'Add column'}</Button></>}>
      <form id="col-form" onSubmit={submit} className="space-y-4">
        <div><label className="label">Name</label><input autoFocus className="input" value={name} onChange={e => setName(e.target.value)} maxLength={60} /></div>
        <div><label className="label">Colour</label><Swatches value={color} onChange={setColor} /></div>
        <div><label className="label">Card limit <span className="font-normal text-ink-3">(optional)</span></label>
          <input type="number" min={1} max={999} className="input w-28" value={wip} onChange={e => setWip(e.target.value)} placeholder="None" /></div>
        <Toggle checked={isDone} onChange={setIsDone} title="Counts as done" body="Cards in this column count as completed." />
      </form>
    </Modal>
  );
}

function DeleteColumnDialog({ column, onClose }: { column: Column; onClose: () => void }) {
  const t = useTracker();
  const cards = t.db.cards.filter(c => c.column_id === column.id);
  const others = t.columnsOf(column.board_id).filter(c => c.id !== column.id);
  const [moveTo, setMoveTo] = useState(others[0]?.id ?? '__delete');
  return (
    <Modal title={`Delete “${column.name}”?`} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="danger" onClick={async () => { onClose(); await t.actions.deleteColumn(column, moveTo === '__delete' ? null : moveTo); }}>Delete column</Button></>}>
      {cards.length ? (
        <div className="space-y-3 text-[13px]">
          <p className="text-ink-2">It has {cards.length} card{cards.length > 1 ? 's' : ''}. Where should they go?</p>
          <div className="space-y-px rounded-md border border-line p-1">
            {[...others.map(c => ({ id: c.id, label: `Move to ${c.name}`, icon: <StatusDot color={c.color} done={c.is_done} /> })), { id: '__delete', label: 'Delete the cards too', icon: <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626]" /> }].map(o => (
              <button key={o.id} type="button" onClick={() => setMoveTo(o.id)} className={cn('flex h-8 w-full items-center gap-2.5 rounded px-2 text-left', moveTo === o.id ? 'bg-selected text-ink' : 'text-ink-2 hover:bg-hover')}>
                {o.icon}<span className="flex-1">{o.label}</span>{moveTo === o.id && <Check className="h-3.5 w-3.5" />}
              </button>
            ))}
          </div>
        </div>
      ) : <p className="text-[13px] text-ink-2">The column is empty.</p>}
    </Modal>
  );
}

function ConfirmDialog({ title, body, confirmLabel = 'Confirm', danger, typeToConfirm, onConfirm, onClose }:
  { title: string; body: string; confirmLabel?: string; danger?: boolean; typeToConfirm?: string; onConfirm: () => void | Promise<void>; onClose: () => void }) {
  const [typed, setTyped] = useState('');
  const ok = !typeToConfirm || typed.trim() === typeToConfirm;
  return (
    <Modal title={title} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button autoFocus={!typeToConfirm} variant={danger ? 'danger' : 'primary'} disabled={!ok} onClick={async () => { onClose(); await onConfirm(); }}>{confirmLabel}</Button></>}>
      <p className="text-[13px] text-ink-2">{body}</p>
      {typeToConfirm && (
        <div className="mt-4"><label className="label">Type <b className="font-medium text-ink">{typeToConfirm}</b> to confirm</label>
          <input autoFocus className="input" value={typed} onChange={e => setTyped(e.target.value)} /></div>
      )}
    </Modal>
  );
}

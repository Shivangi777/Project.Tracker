'use client';
import { useState } from 'react';
import { Check } from 'lucide-react';
import { useTracker } from './tracker-provider';
import { Button, Modal, Select } from './ui';
import { SWATCHES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { BOARD_ICONS } from './app-shell';
import type { Board, Column } from '@/lib/types';

function Swatches({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {SWATCHES.map(c => (
        <button type="button" key={c} onClick={() => onChange(c)} aria-label={c}
          className={cn('grid h-8 w-8 place-items-center rounded-full transition hover:scale-110', value === c && 'ring-2 ring-offset-2')} style={{ background: c, ['--tw-ring-color' as string]: c }}>
          {value === c && <Check className="h-4 w-4 text-white" />}
        </button>
      ))}
    </div>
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
    <Modal title={board ? 'Edit board' : 'Create a board'} subtitle={board ? undefined : 'Boards group related cards, e.g. one per site area.'} onClose={onClose}
      footer={<><Button type="button" onClick={onClose}>Cancel</Button><Button variant="primary" form="board-form" disabled={busy || !name.trim()}>{board ? 'Save changes' : 'Create board'}</Button></>}>
      <form id="board-form" onSubmit={submit} className="space-y-5">
        <div><label className="label">Name</label><input autoFocus className="field-input" value={name} onChange={e => setName(e.target.value)} maxLength={120} placeholder="e.g. Blog migration" /></div>
        <div><label className="label">Description</label><textarea className="field-input min-h-20" value={description} onChange={e => setDescription(e.target.value)} maxLength={2000} /></div>
        <div><label className="label">Colour</label><Swatches value={color} onChange={setColor} /></div>
        <div><label className="label">Icon</label>
          <div className="flex gap-2">{Object.entries(BOARD_ICONS).map(([k, I]) => (
            <button type="button" key={k} onClick={() => setIcon(k)} className={cn('grid h-10 w-10 place-items-center rounded-xl border transition', icon === k ? 'border-transparent text-white' : 'border-slate-200 text-slate-500 hover:bg-slate-50')}
              style={icon === k ? { background: color } : undefined} aria-label={k}><I className="h-4 w-4" /></button>
          ))}</div>
        </div>
        {!board && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm">
            <input type="checkbox" checked={defaults} onChange={e => setDefaults(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-500" />
            <span><b className="font-semibold text-navy-900">Add standard columns</b><br /><span className="text-slate-500">Backlog, To Do, In Progress, In Review, Blocked, Done</span></span>
          </label>
        )}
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
    <Modal title={column ? 'Edit column' : 'Add column'} onClose={onClose}
      footer={<><Button type="button" onClick={onClose}>Cancel</Button><Button variant="primary" form="col-form" disabled={!name.trim()}>{column ? 'Save' : 'Add column'}</Button></>}>
      <form id="col-form" onSubmit={submit} className="space-y-5">
        <div><label className="label">Column name</label><input autoFocus className="field-input" value={name} onChange={e => setName(e.target.value)} maxLength={60} /></div>
        <div><label className="label">Colour</label><Swatches value={color} onChange={setColor} /></div>
        <div><label className="label">WIP limit <span className="normal-case tracking-normal text-slate-400">(optional)</span></label>
          <input type="number" min={1} max={999} className="field-input w-32" value={wip} onChange={e => setWip(e.target.value)} placeholder="None" /></div>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm">
          <input type="checkbox" checked={isDone} onChange={e => setIsDone(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-500" />
          <span><b className="font-semibold text-navy-900">Counts as done</b><br /><span className="text-slate-500">Cards here count as completed on the dashboard.</span></span>
        </label>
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
    <Modal title={`Delete "${column.name}"?`} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="danger" onClick={async () => { onClose(); await t.actions.deleteColumn(column, moveTo === '__delete' ? null : moveTo); }}>Delete column</Button></>}>
      {cards.length ? (
        <div className="space-y-4 text-sm">
          <p className="text-slate-600">This column has <b className="text-navy-900">{cards.length} card{cards.length > 1 ? 's' : ''}</b>. What should happen to them?</p>
          <Select value={moveTo} onChange={e => setMoveTo(e.target.value)}>
            {others.map(c => <option key={c.id} value={c.id}>Move them to “{c.name}”</option>)}
            <option value="__delete">Delete the cards too</option>
          </Select>
        </div>
      ) : <p className="text-sm text-slate-600">The column is empty, so nothing else will be affected.</p>}
    </Modal>
  );
}

function ConfirmDialog({ title, body, confirmLabel = 'Confirm', danger, typeToConfirm, onConfirm, onClose }:
  { title: string; body: string; confirmLabel?: string; danger?: boolean; typeToConfirm?: string; onConfirm: () => void | Promise<void>; onClose: () => void }) {
  const [typed, setTyped] = useState('');
  const ok = !typeToConfirm || typed.trim() === typeToConfirm;
  return (
    <Modal title={title} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant={danger ? 'danger' : 'primary'} disabled={!ok} onClick={async () => { onClose(); await onConfirm(); }}>{confirmLabel}</Button></>}>
      <p className="text-sm text-slate-600">{body}</p>
      {typeToConfirm && (
        <div className="mt-4"><label className="label">Type <span className="normal-case tracking-normal text-navy-900">{typeToConfirm}</span> to confirm</label>
          <input autoFocus className="field-input" value={typed} onChange={e => setTyped(e.target.value)} /></div>
      )}
    </Modal>
  );
}

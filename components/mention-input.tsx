'use client';
import { useMemo, useRef, useState } from 'react';
import { useTracker } from './tracker-provider';
import { Avatar } from './ui';
import { cn } from '@/lib/utils';

/** Textarea with @mention autocomplete for team members. */
export function MentionTextarea({ value, onChange, onSubmit, placeholder, rows = 2, autoFocus, className }: {
  value: string; onChange: (v: string) => void; onSubmit?: () => void; placeholder?: string; rows?: number; autoFocus?: boolean; className?: string;
}) {
  const t = useTracker();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [hi, setHi] = useState(0);
  const matches = useMemo(() => {
    if (query === null) return [];
    const q = query.toLowerCase();
    return t.db.team_members.filter(m => m.username.startsWith(q) || m.display_name.toLowerCase().startsWith(q)).slice(0, 6);
  }, [query, t.db.team_members]);

  const detect = (el: HTMLTextAreaElement) => {
    const before = el.value.slice(0, el.selectionStart);
    const m = before.match(/(?:^|\s)@([a-z0-9._-]*)$/i);
    setQuery(m ? m[1] : null); setHi(0);
  };
  const pick = (username: string) => {
    const el = ref.current!; const pos = el.selectionStart;
    const before = value.slice(0, pos).replace(/@([a-z0-9._-]*)$/i, `@${username} `);
    const next = before + value.slice(pos);
    onChange(next); setQuery(null);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(before.length, before.length); });
  };

  return (
    <div className="relative">
      <textarea ref={ref} value={value} rows={rows} autoFocus={autoFocus} maxLength={5000} placeholder={placeholder}
        onChange={e => { onChange(e.target.value); detect(e.target); }}
        onClick={e => detect(e.currentTarget)}
        onBlur={() => setTimeout(() => setQuery(null), 150)}
        onKeyDown={e => {
          if (matches.length) {
            if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => (h + 1) % matches.length); return; }
            if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => (h - 1 + matches.length) % matches.length); return; }
            if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(matches[hi].username); return; }
            if (e.key === 'Escape') { e.preventDefault(); setQuery(null); return; }
          }
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onSubmit?.(); }
        }}
        className={className} />
      {matches.length > 0 && (
        <div className="absolute bottom-full left-2 z-20 mb-1 w-56 animate-in rounded-lg bg-white p-1 shadow-pop" role="listbox" aria-label="Mention a teammate">
          <div className="px-2 pt-1 pb-1.5 text-[11px] text-ink-3">Mention</div>
          {matches.map((m, i) => (
            <button key={m.id} type="button" role="option" aria-selected={i === hi} onMouseDown={e => { e.preventDefault(); pick(m.username); }} onMouseEnter={() => setHi(i)}
              className={cn('flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px]', i === hi && 'bg-hover')}>
              <Avatar member={m} size={18} />{m.display_name}<span className="ml-auto text-[11.5px] text-ink-3">@{m.username}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Renders comment text with @mentions highlighted. */
export function RichText({ text }: { text: string }) {
  const t = useTracker();
  const names = new Set(t.db.team_members.map(m => m.username));
  return (
    <>
      {text.split(/(@[a-z0-9._-]+)/gi).map((part, i) => {
        const u = part.startsWith('@') ? part.slice(1).toLowerCase() : null;
        return u && names.has(u)
          ? <span key={i} className={cn('rounded px-0.5 font-medium', u === t.me.username ? 'bg-[#fef3c7] text-[#92400e]' : 'bg-selected text-navy-800')}>{part}</span>
          : <span key={i}>{part}</span>;
      })}
    </>
  );
}

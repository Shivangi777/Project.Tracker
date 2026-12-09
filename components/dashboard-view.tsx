'use client';
import { useEffect, useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, Flame, Layers, Loader, Target, UserX, CalendarClock, Sparkles, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTracker, EMPTY_FILTERS } from './tracker-provider';
import { Avatar, AvatarStack, Ring, Skeleton, PriorityIcon, StatusDot } from './ui';
import { ActivityItem } from './activity-item';
import { PRIORITIES, PRIORITY_META } from '@/lib/constants';
import { cn, dueInfo, greeting, timeAgo, todayStr } from '@/lib/utils';
import type { Card } from '@/lib/types';

const DONE = '#10b981', PROG = '#1593b8', TODO = '#dbe3ec';

export function DashboardView() {
  const t = useTracker();
  const router = useRouter();
  const [scope, setScope] = useState<'board' | 'all'>('board');
  const cards = useMemo(() => (scope === 'all' ? t.db.cards : t.cardsOf(t.boardId)), [scope, t]);
  const boardIds = useMemo(() => (scope === 'all' ? t.db.boards.map(b => b.id) : t.boardId ? [t.boardId] : []), [scope, t.db.boards, t.boardId]);

  const s = useMemo(() => {
    const isStarted = (c: Card) => { const col = t.column(c.column_id); return !!col && !col.is_done && t.columnsOf(col.board_id)[0]?.id !== col.id; };
    const done = cards.filter(t.isDone);
    const inProg = cards.filter(isStarted);
    const weekAgo = Date.now() - 7 * 864e5;
    const open = cards.filter(c => !t.isDone(c));
    // burn-up: from project start (max 30 days back) to today
    const DAY = 864e5;
    const startOf = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
    const first = cards.length ? Math.min(...cards.map(c => new Date(c.created_at).getTime())) : Date.now();
    const start = startOf(new Date(Math.max(first, Date.now() - 29 * DAY)));
    if (startOf(new Date()).getTime() - start.getTime() < DAY) start.setDate(start.getDate() - 1);
    const days = Math.max(2, Math.round((startOf(new Date()).getTime() - start.getTime()) / DAY) + 1);
    const series = Array.from({ length: days }, (_, i) => {
      const d = new Date(start.getTime() + i * DAY); d.setHours(23, 59, 59, 999);
      const ts = Math.min(d.getTime(), Date.now() + 1000);
      return {
        day: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        Scope: cards.filter(c => new Date(c.created_at).getTime() <= ts).length,
        Done: done.filter(c => c.completed_at && new Date(c.completed_at).getTime() <= ts).length,
      };
    });
    const status = new Map<string, { name: string; color: string; value: number }>();
    boardIds.flatMap(id => t.columnsOf(id)).forEach(c => { if (!status.has(c.name)) status.set(c.name, { name: c.name, color: c.color, value: 0 }); });
    cards.forEach(c => { const col = t.column(c.column_id); if (col) status.get(col.name)!.value++; });
    const sec = new Map<string, { name: string; total: number; done: number; prog: number }>();
    cards.forEach(c => { const k = c.section || 'No section'; const x = sec.get(k) || { name: k, total: 0, done: 0, prog: 0 }; x.total++; if (t.isDone(c)) x.done++; else if (isStarted(c)) x.prog++; sec.set(k, x); });
    const sections = [...sec.values()].sort((a, b) => b.done / b.total - a.done / a.total || b.total - a.total);
    const people = [...t.db.team_members.map(m => m.id), null].map(id => {
      const mine = cards.filter(c => (id ? c.assignee_ids.includes(id) : !c.assignee_ids.length));
      return { id, total: mine.length, done: mine.filter(t.isDone).length, prog: mine.filter(isStarted).length, overdue: mine.filter(t.isOverdue).length, urgent: mine.filter(c => c.priority === 'urgent' && !t.isDone(c)).length };
    });
    return {
      total: cards.length, done: done.length, inProg: inProg.length, open: open.length,
      doneWeek: done.filter(c => c.completed_at && new Date(c.completed_at).getTime() > weekAgo).length,
      urgent: open.filter(c => c.priority === 'urgent').length, high: open.filter(c => c.priority === 'high').length,
      overdue: cards.filter(t.isOverdue), unassigned: open.filter(c => !c.assignee_ids.length).length,
      series, status: [...status.values()], sections, people,
      byPrio: PRIORITIES.map(p => ({ p, n: open.filter(c => c.priority === p).length })),
      upcoming: open.filter(c => c.due_date).sort((a, b) => a.due_date!.localeCompare(b.due_date!)).slice(0, 40),
      recentDone: done.filter(c => c.completed_at).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!)).slice(0, 30),
    };
  }, [cards, t, boardIds]);

  if (t.loading) return <div className="grid gap-5"><Skeleton className="h-52" /><div className="grid grid-cols-2 gap-5 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-32" />)}</div><Skeleton className="h-80" /></div>;
  const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
  const go = (f: Partial<typeof EMPTY_FILTERS>) => t.goWithFilters(f, () => router.push('/list'));
  const acts = t.db.activity_log.filter(a => scope === 'all' || a.board_id === t.boardId || !a.board_id).slice(0, 40);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-navy-950 p-5 text-white shadow-float sm:rounded-3xl sm:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(900px_320px_at_10%_-30%,rgba(21,147,184,0.35),transparent_70%)]" />
        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm font-medium text-brand-200">{greeting()}, {t.me.display_name} 👋</p>
              <div className="flex rounded-full bg-white/10 p-1 text-xs font-semibold backdrop-blur">
                {(['board', 'all'] as const).map(k => (
                  <button key={k} onClick={() => setScope(k)} className={cn('rounded-full px-3 py-1 transition', scope === k ? 'bg-white text-navy-900' : 'text-white/70 hover:text-white')}>{k === 'board' ? 'This board' : 'All boards'}</button>
                ))}
              </div>
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-white sm:text-4xl">{scope === 'all' ? 'All boards' : t.board?.name}</h1>
            <p className="mt-2 max-w-xl text-slate-300">
              {s.done} of {s.total} items shipped · {s.inProg} in flight · {s.open - s.inProg} not started
              {s.overdue.length > 0 && <> · <span className="font-semibold text-red-300">{s.overdue.length} overdue</span></>}
            </p>
            <div className="mt-6 h-2.5 max-w-xl overflow-hidden rounded-full bg-white/10">
              <div className="flex h-full">
                <div className="bg-gradient-to-r from-emerald-400 to-emerald-300 transition-all duration-700" style={{ width: `${s.total ? (s.done / s.total) * 100 : 0}%` }} />
                <div className="bg-brand-400/80 transition-all duration-700" style={{ width: `${s.total ? (s.inProg / s.total) * 100 : 0}%` }} />
              </div>
            </div>
            <div className="mt-2 flex gap-4 text-xs text-slate-400"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-400" />Done</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-brand-400" />In progress</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-white/20" />To do</span></div>
          </div>
          <div className="flex items-center gap-6 sm:gap-8">
            <LiveClock />
            <span className="hidden h-20 w-px bg-white/10 sm:block" />
            <Ring value={pct / 100} size={typeof window !== 'undefined' && window.innerWidth < 640 ? 112 : 148} stroke={12} color="url(#heroGrad)" track="rgba(255,255,255,0.1)">
              <div className="text-center"><div className="font-display text-4xl font-bold">{pct}<span className="text-xl text-slate-400">%</span></div><div className="text-[11px] tracking-wider text-slate-400 uppercase">complete</div></div>
            </Ring>
            <svg width="0" height="0" className="absolute"><defs><linearGradient id="heroGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#34d399" /><stop offset="100%" stopColor="#34aed1" /></linearGradient></defs></svg>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi icon={Layers} tone="from-slate-500 to-slate-700" label="Total items" value={s.total} hint={`${t.db.boards.length} board${t.db.boards.length === 1 ? '' : 's'}`} onClick={() => go({})} />
        <Kpi icon={CheckCircle2} tone="from-emerald-400 to-emerald-600" label="Completed" value={s.done} hint={`+${s.doneWeek} this week`} onClick={() => go({ status: 'done' })} />
        <Kpi icon={Loader} tone="from-sky-400 to-sky-700" label="In progress" value={s.inProg} hint="started, not done" onClick={() => go({ status: 'active' })} />
        <Kpi icon={Flame} tone="from-orange-400 to-red-500" label="Urgent open" value={s.urgent} hint={`${s.high} high priority`} alert={s.urgent > 0} onClick={() => go({ priority: 'urgent', status: 'open' })} />
        <Kpi icon={AlertTriangle} tone="from-rose-400 to-rose-600" label="Overdue" value={s.overdue.length} hint="past due date" alert={s.overdue.length > 0} onClick={() => go({ status: 'overdue' })} />
        <Kpi icon={UserX} tone="from-violet-400 to-violet-600" label="Unassigned" value={s.unassigned} hint="open, no owner" onClick={() => go({ assignee: '__none', status: 'open' })} />
      </section>

      {/* Charts row */}
      <section className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="panel p-6">
          <PanelHead icon={TrendingUp} title="Progress over time" sub="Total scope vs. completed since the project started" />
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={s.series} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gDone" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={DONE} stopOpacity={0.35} /><stop offset="100%" stopColor={DONE} stopOpacity={0} /></linearGradient>
                  <linearGradient id="gScope" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0f3a5f" stopOpacity={0.12} /><stop offset="100%" stopColor="#0f3a5f" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--chart-axis)' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--chart-axis)' }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTip />} cursor={{ stroke: 'var(--chart-cursor)', strokeDasharray: 4 }} />
                <Area type="monotone" dataKey="Scope" stroke="var(--chart-scope)" strokeWidth={2} fill="url(#gScope)" dot={false} />
                <Area type="monotone" dataKey="Done" stroke={DONE} strokeWidth={2.5} fill="url(#gDone)" dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--chart-ring)' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex gap-5 text-xs text-slate-500"><Legend color="#0f3a5f" label="Total scope" /><Legend color={DONE} label="Completed" /></div>
        </div>

        <div className="panel p-6">
          <PanelHead icon={Target} title="Status breakdown" sub={`${s.total} items`} />
          <div className="relative mt-2 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={s.status.filter(x => x.value)} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={2} stroke="var(--chart-ring)" strokeWidth={2} cornerRadius={4}>
                  {s.status.filter(x => x.value).map(x => <Cell key={x.name} fill={x.color} />)}
                </Pie>
                <Tooltip content={<ChartTip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div><div className="font-display text-3xl font-bold text-navy-900">{s.open}</div><div className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">open</div></div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
            {s.status.map(x => (
              <div key={x.name} className="flex items-center gap-2 text-[13px]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.color }} /><span className="flex-1 truncate text-slate-600">{x.name}</span><b className="font-semibold text-navy-900 tabular-nums">{x.value}</b>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Calendar */}
      <DashCalendar cards={cards} />

      {/* Sections + team */}
      <section className="grid gap-6 xl:grid-cols-2">
        <div className="panel p-6">
          <PanelHead icon={Layers} title="Progress by section" sub="Click a row to see its cards" />
          <div className="thin-scroll mt-4 max-h-[340px] space-y-1 overflow-y-auto pr-1">
            {s.sections.map(x => {
              const p = Math.round((x.done / x.total) * 100);
              return (
                <button key={x.name} onClick={() => go({ section: x.name === 'No section' ? '' : x.name })} className="group grid w-full grid-cols-[minmax(0,110px)_1fr_84px] items-center gap-3 sm:grid-cols-[minmax(0,150px)_1fr_84px] sm:gap-4 rounded-xl px-2 py-2 text-left transition hover:bg-slate-50">
                  <span className="truncate text-[13px] font-medium text-slate-700 group-hover:text-navy-900">{x.name}</span>
                  <span className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <span style={{ width: `${(x.done / x.total) * 100}%`, background: DONE }} className="transition-all duration-700" />
                    <span style={{ width: `${(x.prog / x.total) * 100}%`, background: PROG }} className="transition-all duration-700" />
                  </span>
                  <span className="flex items-center justify-end gap-2 text-xs tabular-nums">
                    <span className="text-slate-400">{x.done}/{x.total}</span>
                    <b className={cn('w-9 text-right font-bold', p === 100 ? 'text-emerald-600' : 'text-navy-900')}>{p}%</b>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="panel p-6">
          <PanelHead icon={Sparkles} title="Team workload" sub="Assigned items by status" right={<Link href="/people" className="text-xs font-semibold text-brand-600 hover:underline">People view →</Link>} />
          <div className="thin-scroll mt-4 max-h-[340px] space-y-3 overflow-y-auto pr-1">
            {s.people.filter(p => p.id || p.total).map(p => {
              const m = t.member(p.id);
              const todo = p.total - p.done - p.prog;
              return (
                <button key={p.id ?? 'none'} onClick={() => go({ assignee: p.id ?? '__none' })} className="flex w-full items-center gap-4 rounded-2xl border border-slate-100 p-3 text-left transition hover:border-slate-200 hover:shadow-soft">
                  <Avatar member={m} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-navy-900">{m?.display_name ?? 'Unassigned'}</span>
                      {p.urgent > 0 && <span className="rounded-full bg-red-50 px-1.5 text-[10px] font-bold text-red-600">{p.urgent} urgent</span>}
                      {p.overdue > 0 && <span className="rounded-full bg-amber-50 px-1.5 text-[10px] font-bold text-amber-700">{p.overdue} late</span>}
                      <span className="ml-auto text-xs text-slate-400 tabular-nums">{p.done}/{p.total} done</span>
                    </div>
                    <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full bg-slate-100">
                      {p.done > 0 && <span style={{ flex: p.done, background: DONE }} />}
                      {p.prog > 0 && <span style={{ flex: p.prog, background: m?.color ?? PROG }} />}
                      {todo > 0 && <span style={{ flex: todo, background: TODO }} />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex gap-5 text-xs text-slate-500"><Legend color={DONE} label="Done" /><Legend color={PROG} label="In progress (person colour)" /><Legend color={TODO} label="To do" /></div>
        </div>
      </section>

      {/* Priority */}
      <section>
        <div className="panel p-6">
          <PanelHead icon={Flame} title="Open items by priority" />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {s.byPrio.map(({ p, n }) => (
              <button key={p} onClick={() => go({ priority: p, status: 'open' })} className={cn('rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:shadow-soft', PRIORITY_META[p].bg)}>
                <div className={cn('flex items-center gap-1.5 text-xs font-semibold', PRIORITY_META[p].text)}><PriorityIcon p={p} />{PRIORITY_META[p].label}</div>
                <div className="mt-2 font-display text-3xl font-bold text-navy-900">{n}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Lists */}
      <section className="grid gap-6 xl:grid-cols-3">
        <div className="panel p-6">
          <PanelHead icon={CalendarClock} title="Upcoming deadlines" sub={`${s.upcoming.length} open card${s.upcoming.length === 1 ? '' : 's'} with a due date`} />
          <div className="thin-scroll mt-3 max-h-[300px] space-y-1 overflow-y-auto pr-1">
            {s.upcoming.map(c => { const d = dueInfo(c.due_date, false)!; return (
              <button key={c.id} onClick={() => t.openCard(c.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-50">
                <AvatarStack members={t.assignees(c)} size={26} max={2} />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-700">{c.title}</span>
                <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-semibold', d.tone === 'bad' ? 'bg-red-50 text-red-600' : d.tone === 'warn' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600')}>{d.label}</span>
              </button>
            ); })}
            {!s.upcoming.length && <Empty text="No due dates yet. Add them to cards and they'll show up here." />}
          </div>
        </div>
        <div className="panel p-6">
          <PanelHead icon={CheckCircle2} title="Recently shipped" sub="and what changed" />
          <div className="thin-scroll mt-3 max-h-[300px] space-y-1 overflow-y-auto pr-1">
            {s.recentDone.map(c => (
              <button key={c.id} onClick={() => t.openCard(c.id)} className="flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-50">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-slate-700">{c.title}</span>
                  {c.change_notes && <span className="mt-0.5 line-clamp-1 block text-xs text-slate-400">{c.change_notes}</span>}
                </span>
                <span className="shrink-0 text-[11px] text-slate-400">{timeAgo(c.completed_at)}</span>
              </button>
            ))}
            {!s.recentDone.length && <Empty text="Nothing shipped yet. Drag cards to Done to celebrate." />}
          </div>
        </div>
        <div className="panel p-6">
          <PanelHead icon={Clock} title="Latest activity" right={<Link href="/activity" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline">All <ArrowRight className="h-3 w-3" /></Link>} />
          <div className="thin-scroll mt-1 max-h-[300px] divide-y divide-slate-50 overflow-y-auto pr-1">{acts.map(a => <ActivityItem key={a.id} a={a} compact />)}</div>
        </div>
      </section>
      
    </div>
  );
}

function Kpi({ icon: I, tone, label, value, hint, alert, onClick }: { icon: React.ComponentType<{ className?: string }>; tone: string; label: string; value: number; hint: string; alert?: boolean; onClick?: () => void }) {
  return (
    <button onClick={onClick} disabled={!onClick} className={cn('panel group relative overflow-hidden p-5 text-left transition', onClick && 'hover:-translate-y-0.5 hover:shadow-lift')}>
      <div className={cn('mb-4 grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br text-white shadow-soft', tone)}><I className="h-5 w-5" /></div>
      <div className="text-[13px] font-medium text-slate-500">{label}</div>
      <div className={cn('mt-0.5 font-display text-3xl font-bold tabular-nums', alert ? 'text-red-600' : 'text-navy-900')}>{value}</div>
      <div className="mt-1 text-xs text-slate-400">{hint}</div>
      {onClick && <ArrowRight className="absolute top-5 right-5 h-4 w-4 text-slate-300 opacity-0 transition group-hover:opacity-100" />}
    </button>
  );
}
function PanelHead({ icon: I, title, sub, right }: { icon: React.ComponentType<{ className?: string }>; title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600"><I className="h-[18px] w-[18px]" /></div>
      <div className="min-w-0 flex-1"><h2 className="font-display text-[15px] font-bold text-navy-900">{title}</h2>{sub && <p className="text-xs text-slate-400">{sub}</p>}</div>
      {right}
    </div>
  );
}
const Legend = ({ color, label }: { color: string; label: string }) => <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{label}</span>;
const Empty = ({ text }: { text: string }) => <p className="px-2 py-6 text-center text-sm text-slate-400">{text}</p>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ChartTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lift backdrop-blur">
      {label && <div className="mb-1 font-semibold text-navy-900">{label}</div>}
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2 text-slate-600"><i className="h-2 w-2 rounded-full" style={{ background: p.payload?.color ?? p.stroke ?? p.color }} />{p.name}<b className="ml-auto pl-3 text-navy-900">{p.value}</b></div>
      ))}
    </div>
  );
}

/* ---------------- calendar on the dashboard ---------------- */
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function DashCalendar({ cards }: { cards: Card[] }) {
  const t = useTracker();
  const today = todayStr();
  const [view, setView] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [selected, setSelected] = useState(today);
  const byDay = new Map<string, Card[]>();
  cards.forEach(c => { if (c.due_date) { const l = byDay.get(c.due_date) || []; l.push(c); byDay.set(c.due_date, l); } });
  const start = new Date(view); start.setDate(1 - ((view.getDay() + 6) % 7));
  const weeks = Math.ceil((((view.getDay() + 6) % 7) + new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const dayCards = byDay.get(selected) ?? [];
  const inMonth = cards.filter(c => c.due_date && c.due_date.slice(0, 7) === isoDay(view).slice(0, 7));
  const late = inMonth.filter(t.isOverdue).length;
  const label = new Date(selected + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  return (
    <section className="panel p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><CalendarDays className="h-[18px] w-[18px]" /></div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[15px] font-bold text-navy-900">Calendar</h2>
          <p className="truncate text-xs text-slate-400">{inMonth.length} due this month{late ? ` · ${late} overdue` : ''}</p>
        </div>
        <Link href="/calendar" className="shrink-0 text-xs font-semibold text-brand-600 hover:underline">Full calendar →</Link>
      </div>
      <div className="mt-4 grid gap-5 md:grid-cols-[300px_1fr]">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="font-display text-[13px] font-bold text-navy-900">{view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
            <span className="flex items-center">
              <button aria-label="Previous month" onClick={() => setView(v => new Date(v.getFullYear(), v.getMonth() - 1, 1))} className="grid h-7 w-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><ChevronLeft className="h-4 w-4" /></button>
              <button onClick={() => { const d = new Date(); setView(new Date(d.getFullYear(), d.getMonth(), 1)); setSelected(today); }} className="h-7 rounded-lg px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-100">Today</button>
              <button aria-label="Next month" onClick={() => setView(v => new Date(v.getFullYear(), v.getMonth() + 1, 1))} className="grid h-7 w-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><ChevronRight className="h-4 w-4" /></button>
            </span>
          </div>
          <div className="grid grid-cols-7 text-center text-[10.5px] font-semibold text-slate-400">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i} className="py-1">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-0.5">
            {days.map(d => {
              const k = isoDay(d), list = byDay.get(k) ?? [], cur = d.getMonth() === view.getMonth(), isSel = k === selected, isToday = k === today;
              const hasLate = list.some(t.isOverdue);
              return (
                <button key={k} onClick={() => setSelected(k)} aria-label={`${k}: ${list.length} due`}
                  className={cn('flex h-10 flex-col items-center justify-center gap-0.5 rounded-lg text-[12px] tabular-nums transition',
                    isSel ? 'bg-navy-900 text-white' : isToday ? 'bg-brand-50 font-bold text-brand-700' : cur ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-300 hover:bg-slate-50')}>
                  {d.getDate()}
                  <span className="flex h-1.5 gap-0.5">
                    {list.slice(0, 3).map(c => <span key={c.id} className="h-1.5 w-1.5 rounded-full" style={{ background: isSel ? '#fff' : t.isDone(c) ? '#10b981' : hasLate && t.isOverdue(c) ? '#ef4444' : '#1593b8' }} />)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="min-w-0 rounded-2xl border border-slate-100 p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[13px] font-semibold text-navy-900">{selected === today ? 'Due today' : label}</span>
            <span className="text-xs text-slate-400">{dayCards.length} card{dayCards.length === 1 ? '' : 's'}</span>
          </div>
          <div className="thin-scroll max-h-[260px] space-y-1 overflow-y-auto pr-1">
            {dayCards.map(c => {
              const col = t.column(c.column_id);
              return (
                <button key={c.id} onClick={() => t.openCard(c.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-50">
                  <StatusDot color={col?.color} done={col?.is_done} />
                  <span className={cn('min-w-0 flex-1 truncate text-[13px] font-medium', t.isDone(c) ? 'text-slate-400 line-through' : t.isOverdue(c) ? 'text-red-600' : 'text-slate-700')}>{c.title}</span>
                  <span className="hidden shrink-0 text-[11px] text-slate-400 sm:inline">{col?.name}</span>
                  <AvatarStack members={t.assignees(c)} size={22} max={2} />
                </button>
              );
            })}
            {!dayCards.length && <p className="px-2 py-8 text-center text-sm text-slate-400">Nothing due {selected === today ? 'today' : 'on this day'}. Pick a day with dots.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- live clock in the banner ---------------- */
function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000 * 15);
    return () => clearInterval(id);
  }, []);
  if (!now) return <div className="w-[150px]" />;
  const time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const [hm, ampm] = time.split(' ');
  return (
    <div className="text-left sm:text-right">
      <div className="font-display text-4xl font-bold tabular-nums text-white sm:text-5xl">{hm}<span className="ml-1.5 text-base font-semibold text-slate-400">{ampm}</span></div>
      <div className="mt-1 text-[13px] text-slate-400">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</div>
    </div>
  );
}

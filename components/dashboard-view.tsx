'use client';
import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Flame, Layers, Loader, Target, UserX, CalendarClock, Sparkles, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useTracker, EMPTY_FILTERS } from './tracker-provider';
import { Avatar, Ring, Skeleton, PriorityIcon } from './ui';
import { ActivityItem } from './activity-item';
import { CHANGE_TYPES, PRIORITIES, PRIORITY_META } from '@/lib/constants';
import { cn, dueInfo, fmtDate, greeting, timeAgo } from '@/lib/utils';
import type { Card } from '@/lib/types';
import { useRouter } from 'next/navigation';

const DONE = '#10b981', PROG = '#1593b8', TODO = '#dbe3ec';

export function DashboardView() {
  const t = useTracker();
  const router = useRouter();
  const [scope, setScope] = useState<'board' | 'all'>('board');
  const cards = useMemo(() => (scope === 'all' ? t.db.cards : t.cardsOf(t.boardId)), [scope, t]);
  const boardIds = scope === 'all' ? t.db.boards.map(b => b.id) : t.boardId ? [t.boardId] : [];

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
    // status
    const status = new Map<string, { name: string; color: string; value: number }>();
    boardIds.flatMap(id => t.columnsOf(id)).forEach(c => { if (!status.has(c.name)) status.set(c.name, { name: c.name, color: c.color, value: 0 }); });
    cards.forEach(c => { const col = t.column(c.column_id); if (col) status.get(col.name)!.value++; });
    // sections
    const sec = new Map<string, { name: string; total: number; done: number; prog: number }>();
    cards.forEach(c => { const k = c.section || 'No section'; const x = sec.get(k) || { name: k, total: 0, done: 0, prog: 0 }; x.total++; if (t.isDone(c)) x.done++; else if (isStarted(c)) x.prog++; sec.set(k, x); });
    const sections = [...sec.values()].sort((a, b) => b.done / b.total - a.done / a.total || b.total - a.total);
    // people
    const people = [...t.db.team_members.map(m => m.id), null].map(id => {
      const mine = cards.filter(c => (c.assignee_id || null) === id);
      return { id, total: mine.length, done: mine.filter(t.isDone).length, prog: mine.filter(isStarted).length, overdue: mine.filter(t.isOverdue).length, urgent: mine.filter(c => c.priority === 'urgent' && !t.isDone(c)).length };
    });
    return {
      total: cards.length, done: done.length, inProg: inProg.length, open: open.length,
      doneWeek: done.filter(c => c.completed_at && new Date(c.completed_at).getTime() > weekAgo).length,
      urgent: open.filter(c => c.priority === 'urgent').length, high: open.filter(c => c.priority === 'high').length,
      overdue: cards.filter(t.isOverdue), unassigned: open.filter(c => !c.assignee_id).length,
      series, status: [...status.values()], sections, people,
      byPrio: PRIORITIES.map(p => ({ p, n: open.filter(c => c.priority === p).length })),
      types: (Object.keys(CHANGE_TYPES) as (keyof typeof CHANGE_TYPES)[]).map(k => { const x = cards.filter(c => c.change_type === k); return { k, total: x.length, done: x.filter(t.isDone).length }; }).filter(x => x.total),
      upcoming: open.filter(c => c.due_date).sort((a, b) => a.due_date!.localeCompare(b.due_date!)).slice(0, 6),
      recentDone: done.filter(c => c.completed_at).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!)).slice(0, 6),
    };
  }, [cards, t, boardIds]);

  if (t.loading) return <div className="grid gap-5"><Skeleton className="h-52" /><div className="grid grid-cols-2 gap-5 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-32" />)}</div><Skeleton className="h-80" /></div>;
  const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
  const go = (f: Partial<typeof EMPTY_FILTERS>) => { t.setFilters({ ...EMPTY_FILTERS, ...f }); router.push('/list'); };
  const acts = t.db.activity_log.filter(a => scope === 'all' || a.board_id === t.boardId || !a.board_id).slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-navy-950 p-6 text-white shadow-float sm:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(700px_300px_at_15%_0%,rgba(21,147,184,0.55),transparent_70%),radial-gradient(500px_300px_at_100%_100%,rgba(124,92,255,0.35),transparent_70%)]" />
        <svg className="absolute top-0 right-0 hidden h-full w-1/2 opacity-[0.15] sm:block" viewBox="0 0 400 200" preserveAspectRatio="xMaxYMid slice" aria-hidden>
          {[[40, 40], [120, 20], [200, 70], [300, 30], [360, 110], [260, 150], [150, 140], [80, 180]].map(([x, y], i, a) => (
            <g key={i}><circle cx={x} cy={y} r="4" fill="#6cc8e3" />{a[i + 1] && <line x1={x} y1={y} x2={a[i + 1][0]} y2={a[i + 1][1]} stroke="#6cc8e3" />}</g>
          ))}
        </svg>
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
            <h1 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">{scope === 'all' ? 'Whole migration' : t.board?.name}</h1>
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
          <div className="flex items-center gap-6">
            <Ring value={pct / 100} size={148} stroke={12} color="url(#heroGrad)" track="rgba(255,255,255,0.1)">
              <div className="text-center"><div className="font-display text-4xl font-bold">{pct}<span className="text-xl text-slate-400">%</span></div><div className="text-[11px] tracking-wider text-slate-400 uppercase">complete</div></div>
            </Ring>
            <svg width="0" height="0" className="absolute"><defs><linearGradient id="heroGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#34d399" /><stop offset="100%" stopColor="#34aed1" /></linearGradient></defs></svg>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi icon={Layers} tone="from-slate-500 to-slate-700" label="Total items" value={s.total} hint={`${t.db.boards.length} board${t.db.boards.length === 1 ? '' : 's'}`} />
        <Kpi icon={CheckCircle2} tone="from-emerald-400 to-emerald-600" label="Completed" value={s.done} hint={`+${s.doneWeek} this week`} onClick={() => go({ status: 'done' })} />
        <Kpi icon={Loader} tone="from-sky-400 to-brand-600" label="In progress" value={s.inProg} hint="started, not done" />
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
                <CartesianGrid stroke="#eef2f7" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTip />} cursor={{ stroke: '#cbd5e1', strokeDasharray: 4 }} />
                <Area type="monotone" dataKey="Scope" stroke="#0f3a5f" strokeWidth={2} fill="url(#gScope)" dot={false} />
                <Area type="monotone" dataKey="Done" stroke={DONE} strokeWidth={2.5} fill="url(#gDone)" dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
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
                <Pie data={s.status.filter(x => x.value)} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={2} stroke="#fff" strokeWidth={2} cornerRadius={4}>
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

      {/* Sections + team */}
      <section className="grid gap-6 xl:grid-cols-2">
        <div className="panel p-6">
          <PanelHead icon={Layers} title="Progress by section" sub="Click a row to see its cards" />
          <div className="mt-4 space-y-1">
            {s.sections.map(x => {
              const p = Math.round((x.done / x.total) * 100);
              return (
                <button key={x.name} onClick={() => go({ section: x.name === 'No section' ? '' : x.name })} className="group grid w-full grid-cols-[minmax(0,150px)_1fr_76px] items-center gap-4 rounded-xl px-2 py-2 text-left transition hover:bg-slate-50">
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
          <div className="mt-4 space-y-3">
            {s.people.filter(p => p.id || p.total).map(p => {
              const m = t.member(p.id);
              const todo = p.total - p.done - p.prog;
              return (
                <button key={p.id ?? 'none'} onClick={() => go({ assignee: p.id ?? '__none' })} className="flex w-full items-center gap-4 rounded-2xl border border-slate-100 p-3 text-left transition hover:border-slate-200 hover:shadow-soft">
                  <Avatar member={m} size={40} ring={false} />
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

      {/* Priority / change type */}
      <section className="grid gap-6 lg:grid-cols-2">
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
        <div className="panel p-6">
          <PanelHead icon={Target} title="Type of change" sub="done / total" />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {s.types.map(x => (
              <button key={x.k} onClick={() => go({ change_type: x.k })} className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3 text-left transition hover:border-slate-200 hover:shadow-soft">
                <Ring value={x.done / x.total} size={38} stroke={4} color={DONE}><span className="text-[10px] font-bold text-slate-600">{Math.round((x.done / x.total) * 100)}</span></Ring>
                <div className="min-w-0"><div className="truncate text-[13px] font-semibold text-navy-900">{CHANGE_TYPES[x.k]}</div><div className="text-xs text-slate-400">{x.done}/{x.total}</div></div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Lists */}
      <section className="grid gap-6 xl:grid-cols-3">
        <div className="panel p-6">
          <PanelHead icon={CalendarClock} title="Upcoming deadlines" />
          <div className="mt-3 space-y-1">
            {s.upcoming.map(c => { const d = dueInfo(c.due_date, false)!; return (
              <button key={c.id} onClick={() => t.openCard(c.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-50">
                <Avatar member={t.member(c.assignee_id)} size={26} ring={false} />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-700">{c.title}</span>
                <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-semibold', d.tone === 'bad' ? 'bg-red-50 text-red-600' : d.tone === 'warn' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600')}>{d.label}</span>
              </button>
            ); })}
            {!s.upcoming.length && <Empty text="No due dates yet. Add them to cards and they'll show up here." />}
          </div>
        </div>
        <div className="panel p-6">
          <PanelHead icon={CheckCircle2} title="Recently shipped" sub="and what changed" />
          <div className="mt-3 space-y-1">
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
          <div className="mt-1 divide-y divide-slate-50">{acts.map(a => <ActivityItem key={a.id} a={a} compact />)}</div>
        </div>
      </section>
      <p className="text-center text-xs text-slate-400">Updated live · {fmtDate(new Date().toISOString(), { weekday: 'long' })}</p>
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
      <div className="min-w-0 flex-1"><h2 className="text-[15px] font-bold">{title}</h2>{sub && <p className="text-xs text-slate-400">{sub}</p>}</div>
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

import Image from 'next/image';
import type { Metadata } from 'next';
import { LoginForm } from './login-form';
import { ShieldCheck } from 'lucide-react';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand side */}
      <section className="relative hidden overflow-hidden bg-navy-950 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(900px_600px_at_20%_10%,rgba(21,147,184,0.45),transparent_60%),radial-gradient(700px_500px_at_90%_90%,rgba(124,92,255,0.30),transparent_60%)]" />
        <NetworkPattern />
        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <Image src="/logo-light.png" alt="Global Teams AI" width={220} height={125} priority className="h-20 w-auto self-start object-contain" />
          <div>
            <h1 className="font-display text-5xl leading-tight font-bold text-white xl:text-6xl">Project Tracker</h1>
            <div className="mt-5 h-1 w-16 rounded-full bg-gradient-to-r from-brand-400 to-violet-400" />
          </div>
          <p className="flex items-center gap-2 text-xs text-slate-400"><ShieldCheck className="h-4 w-4" /> Private workspace. Authorised team members only.</p>
        </div>
      </section>

      {/* Form side */}
      <section className="bg-mesh flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm animate-fade-in">
          <Image src="/logo.png" alt="Global Teams AI" width={180} height={102} priority className="mb-10 h-14 w-auto lg:hidden" />
          <h2 className="text-3xl font-bold">Welcome back</h2>
          <p className="mt-2 text-sm text-slate-500">Sign in with the username and password your admin gave you.</p>
          {sp.error === 'unauthorized' && (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">This account isn&apos;t on the tracker team.</div>
          )}
          <LoginForm next={sp.next ?? ''} />
          <p className="mt-10 text-center text-xs text-slate-400">Need access or forgot your password? Ask the tracker admin.</p>
        </div>
      </section>
    </main>
  );
}

function NetworkPattern() {
  const pts = [[80, 120], [220, 60], [360, 150], [520, 90], [640, 220], [140, 300], [300, 340], [470, 300], [600, 420], [90, 480], [260, 540], [430, 500], [560, 600], [180, 700], [380, 690], [620, 740]];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [2, 6], [6, 7], [3, 7], [7, 4], [7, 8], [5, 9], [9, 10], [6, 10], [10, 11], [7, 11], [11, 12], [8, 12], [10, 13], [13, 14], [11, 14], [14, 15], [12, 15]];
  return (
    <svg className="absolute inset-0 h-full w-full opacity-40" viewBox="0 0 700 800" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {edges.map(([a, b], i) => <line key={i} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke="#34aed1" strokeOpacity="0.45" strokeWidth="1" />)}
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 5 : 3} fill="#6cc8e3" />)}
    </svg>
  );
}

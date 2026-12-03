'use client';
import { useActionState, useState } from 'react';
import { signIn, type LoginState } from './actions';
import { AtSign, Eye, EyeOff, Loader2, Lock, ArrowRight } from 'lucide-react';

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, undefined);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="mt-8 space-y-5" autoComplete="on">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="username" className="label">Username</label>
        <div className="relative">
          <AtSign className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input id="username" name="username" required autoFocus autoCapitalize="none" spellCheck={false} autoComplete="username"
            placeholder="Enter username" className="field-input h-12 pl-10 text-base" maxLength={120} />
        </div>
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input id="password" name="password" type={show ? 'text' : 'password'} required autoComplete="current-password"
            className="field-input h-12 pr-11 pl-10 text-base" maxLength={200} />
          <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}
            className="absolute top-1/2 right-2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {state?.error && <div role="alert" className="animate-pop rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</div>}
      <button disabled={pending}
        className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-navy-800 to-brand-500 font-semibold text-white shadow-lift transition hover:brightness-110 disabled:opacity-70">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Sign in <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></>}
      </button>
    </form>
  );
}

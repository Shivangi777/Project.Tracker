'use client';
import { useActionState, useState } from 'react';
import { signIn, type LoginState } from './actions';
import { AtSign, Eye, EyeOff, Loader2, Lock } from 'lucide-react';

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, undefined);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="mt-7 space-y-4" autoComplete="on">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="username" className="label">Username</label>
        <div className="relative">
          <AtSign className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input id="username" name="username" required autoFocus autoCapitalize="none" spellCheck={false} autoComplete="username"
            placeholder="Enter username" className="input h-10 pl-9" maxLength={120} />
        </div>
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input id="password" name="password" type={show ? 'text' : 'password'} required autoComplete="current-password"
            className="input h-10 pr-10 pl-9" maxLength={200} />
          <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}
            className="absolute top-1/2 right-2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {state?.error && <div role="alert" className="rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2.5 text-[13px] text-[#b91c1c]">{state.error}</div>}
      <button disabled={pending}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-navy-800 text-[14px] font-medium text-white transition-colors hover:bg-navy-900 disabled:opacity-70">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Sign in</>}
      </button>
    </form>
  );
}

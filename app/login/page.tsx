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
      <section className="relative hidden overflow-hidden bg-navy-900 lg:block">
        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <Image src="/logo-light.png" alt="Global Teams AI" width={220} height={125} priority className="h-20 w-auto self-start object-contain" />
          <div>
            <h1 className="text-[40px] leading-tight font-semibold tracking-[-0.02em] text-white">Project Tracker</h1>
            <p className="mt-2 text-[15px] text-white/50">Global Teams AI</p>
          </div>
          <p className="flex items-center gap-2 text-[12.5px] text-white/40"><ShieldCheck className="h-4 w-4" /> Private workspace. Authorised team members only.</p>
        </div>
      </section>

      {/* Form side */}
      <section className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-[340px]">
          <Image src="/logo.png" alt="Global Teams AI" width={180} height={102} priority className="mb-10 h-14 w-auto lg:hidden" />
          <h2 className="text-[22px]">Sign in</h2>
          <p className="mt-1.5 text-[13.5px] text-ink-3">Sign in with the username and password your admin gave you.</p>
          {sp.error === 'unauthorized' && (
            <div className="mt-6 rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2.5 text-[13px] text-[#b91c1c]">This account isn&apos;t on the tracker team.</div>
          )}
          <LoginForm next={sp.next ?? ''} />
          <p className="mt-8 text-[12.5px] text-ink-3">Need access or forgot your password? Ask the tracker admin.</p>
        </div>
      </section>
    </main>
  );
}

import { redirect } from 'next/navigation';
import { getMember } from '@/lib/supabase/server';
import { TrackerProvider } from '@/components/tracker-provider';
import { AppShell } from '@/components/app-shell';
import type { Member } from '@/lib/types';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, member } = await getMember();
  if (!user) redirect('/login');
  if (!member) redirect('/auth/signout?reason=unauthorized');
  return (
    <TrackerProvider me={member as Member}>
      <AppShell>{children}</AppShell>
    </TrackerProvider>
  );
}

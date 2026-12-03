import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // called from a Server Component — the proxy refreshes the session instead
          }
        },
      },
    }
  );
}

/** Returns the verified user + their team_members row, or null. */
export async function getMember() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser(); // verified with Supabase Auth server
  if (!user) return { supabase, user: null, member: null };
  const { data: member } = await supabase
    .from('team_members')
    .select('id, username, display_name, role, color, title, email')
    .eq('user_id', user.id)
    .eq('active', true)
    .maybeSingle();
  return { supabase, user, member };
}

// ---------------------------------------------------------------------------
// ADMIN SERVICE — only works for accounts whose profile.role = 'admin'
// (the database's admin RLS policies allow reading/updating ALL subscriptions).
// ---------------------------------------------------------------------------
import { supabase } from '../lib/supabase';
import type { Subscription } from '../types/models';
import type { Profile } from './profileService';

export type AdminUserRow = Profile & { subscription: Subscription | null };

// Every registered user (profiles) joined with their subscription.
export async function listAllUsers(): Promise<AdminUserRow[]> {
  const [pRes, sRes] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    supabase.from('subscriptions').select('*'),
  ]);
  if (pRes.error) throw new Error(pRes.error.message);
  if (sRes.error) throw new Error(sRes.error.message);

  const subMap = new Map<string, Subscription>();
  (sRes.data ?? []).forEach((s: any) => subMap.set(s.user_id, s as Subscription));

  return (pRes.data ?? []).map((p: any) => ({
    ...(p as Profile),
    subscription: subMap.get(p.id) ?? null,
  }));
}

// UNFREEZE (approve) an account → start its 21-day trial now.
export async function unfreezeUser(userId: string): Promise<void> {
  const now = new Date();
  const end = new Date(Date.now() + 21 * 86400000);
  const { error } = await supabase
    .from('subscriptions')
    .update({
      status: 'trial',
      trial_start: now.toISOString(),
      trial_end: end.toISOString(),
      updated_at: now.toISOString(),
    })
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

// FREEZE (suspend) an account → block their access to the app.
export async function freezeUser(userId: string): Promise<void> {
  const { error } = await supabase
    .from('subscriptions')
    .update({ status: 'frozen', updated_at: new Date().toISOString() })
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

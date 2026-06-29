// ---------------------------------------------------------------------------
// SUBSCRIPTION SERVICE — the 21-day trial & subscription logic.
// ---------------------------------------------------------------------------
import { supabase } from '../lib/supabase';
import type { Subscription } from '../types/models';

export type SubStatus = 'frozen' | 'trial' | 'active' | 'expired';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

// Read the current user's subscription row (created automatically on signup).
export async function getSubscription(userId: string): Promise<Subscription | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Subscription) ?? null;
}

// Work out the REAL status right now from the dates (don't just trust the
// stored text, since a trial can quietly expire as time passes).
export function computeStatus(sub: Subscription | null): {
  status: SubStatus;
  daysLeft: number;
} {
  if (!sub) return { status: 'expired', daysLeft: 0 };
  // Frozen by the admin (or not yet unfrozen) — app access is blocked.
  if (sub.status === 'frozen') return { status: 'frozen', daysLeft: 0 };
  if (sub.status === 'active') return { status: 'active', daysLeft: -1 }; // -1 = unlimited

  const msLeft = new Date(sub.trial_end).getTime() - Date.now();
  const daysLeft = Math.max(0, Math.ceil(msLeft / MS_PER_DAY));
  return { status: msLeft > 0 ? 'trial' : 'expired', daysLeft };
}

// Can the user use paid features (billing, etc.) right now?
export function isAppUsable(sub: Subscription | null): boolean {
  const { status } = computeStatus(sub);
  return status === 'trial' || status === 'active';
}

// Mark the subscription active (used later when you add real payments).
export async function activateSubscription(userId: string): Promise<void> {
  const { error } = await supabase
    .from('subscriptions')
    .update({ status: 'active', updated_at: new Date().toISOString() })
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// SUPABASE CONNECTION SETTINGS
// ---------------------------------------------------------------------------
// Paste the two values from your Supabase project below.
// Find them in the Supabase dashboard:  Project Settings → API
//   • "Project URL"              →  SUPABASE_URL
//   • "Project API keys" → anon  →  SUPABASE_ANON_KEY
//
// ⚠️ IMPORTANT SECURITY NOTE
//   The anon (public) key is SAFE to ship inside the app. It can ONLY do what
//   your Row Level Security rules allow — and those rules say "each user sees
//   only their own rows". So your business data stays private even though this
//   key is in the app.
//   NEVER paste the "service_role" SECRET key here — that one bypasses security.
// ---------------------------------------------------------------------------

export const SUPABASE_URL = 'https://yeijmqntdditskhptgbl.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_PU19hw0CGh8nHlaa8NX8rg_VtNirLQU';

// True once you've pasted real values above. Until then, the app shows a
// friendly "connect your Supabase project" screen instead of crashing.
export const isSupabaseConfigured =
  SUPABASE_URL.startsWith('http') && SUPABASE_ANON_KEY.length > 20;

import { createClient, User as SupabaseUser } from '@supabase/supabase-js';
import { useAppStore } from '../store/useAppStore';

// Configured per environment rather than baked into the source. The anon key is
// publishable by design, but hardcoding it means every fork and every build
// points at one person's project and it cannot be rotated without a code change.
// See desktop/.env.example.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error(
    'Supabase is not configured. Copy desktop/.env.example to desktop/.env and fill it in. ' +
      'Sign-in and cloud sync will be unavailable until then.'
  );
}

export const supabase = createClient(SUPABASE_URL ?? '', SUPABASE_ANON_KEY ?? '');

export async function signInWithGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.href,
    },
  });
  if (error) {
    console.error('Error signing in with Google:', error.message);
    throw error;
  }
  return data;
}

export async function signOutSupabase() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error('Error signing out:', error.message);
  }
  useAppStore.getState().logout();
}

// Subscribe to Supabase auth state changes and sync user to AppStore
export function initSupabaseAuth() {
  // Check initial session
  supabase.auth.getSession().then(({ data: { session } }) => {
    if (session?.user) {
      syncSupabaseUser(session.user);
    }
  });

  // Listen to auth state changes
  supabase.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      syncSupabaseUser(session.user);
    } else {
      useAppStore.getState().logout();
    }
  });
}

function syncSupabaseUser(user: SupabaseUser) {
  const meta = user.user_metadata || {};
  useAppStore.getState().setCurrentUser({
    id: user.id,
    email: user.email || '',
    fullName: meta.full_name || meta.name || user.email?.split('@')[0] || 'Google User',
    avatarUrl: meta.avatar_url || meta.picture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.id}`,
  });
}

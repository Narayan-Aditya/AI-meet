import { createClient, User as SupabaseUser } from '@supabase/supabase-js';
import { useAppStore } from '../store/useAppStore';

const SUPABASE_URL = 'https://wsgzrgktzqovxuofvnaq.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndzZ3pyZ2t0enFvdnh1b2Z2bmFxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUwNDAwNDQsImV4cCI6MjEwMDYxNjA0NH0.rqxgl3_4eLkoJaAcpv5pUznlvbYZlrM8YQ5HVVCZdR4';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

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

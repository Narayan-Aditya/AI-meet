import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { signInWithGoogle, signOutSupabase } from '../lib/supabase';
import { LogOut, ShieldCheck, Cpu, Sun, Moon, Loader2 } from 'lucide-react';

export const Header: React.FC = () => {
  const { currentUser, selectedTeam, theme, toggleTheme } = useAppStore();
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.warn('Google sign-in error:', err);
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <header className="h-16 stitch-panel border-b px-6 flex items-center justify-between select-none">
      <div className="flex items-center space-x-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {selectedTeam ? selectedTeam.name : 'Personal Workspace'}
        </h2>
        <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-400 border border-slate-300 dark:border-slate-700 font-mono text-[11px] font-semibold">
          SQLite Core
        </span>
      </div>

      <div className="flex items-center space-x-3">
        {/* Hardware Status */}
        <div className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-300 shadow-sm">
          <Cpu className="w-3.5 h-3.5 text-slate-900 dark:text-indigo-400" />
          <span className="font-semibold">On-Device AI</span>
          <ShieldCheck className="w-3.5 h-3.5 text-slate-900 dark:text-emerald-400 ml-1" />
        </div>

        {/* Light / Dark Mode Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-xl text-slate-800 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-sm cursor-pointer"
          title="Toggle Light / Dark Mode"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-900" />}
        </button>

        {/* Authenticated Google Account Profile or Direct Google Sign In Button */}
        {currentUser ? (
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 px-3 py-1.5 rounded-xl shadow-sm">
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.fullName}
                className="w-6 h-6 rounded-full border border-slate-300 dark:border-slate-700 object-cover"
                onError={(e) => {
                  (e.target as any).src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser.email}`;
                }}
              />
              <div className="flex flex-col text-left leading-none">
                <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">{currentUser.fullName}</span>
                <span className="text-[10px] text-slate-500 font-mono mt-0.5">{currentUser.email}</span>
              </div>
            </div>
            <button
              onClick={signOutSupabase}
              className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
              title="Sign out of Google Account"
            >
              <LogOut className="w-4 h-4 text-slate-800 dark:text-rose-400" />
            </button>
          </div>
        ) : (
          <button
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="flex items-center space-x-2.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all shadow-md cursor-pointer"
          >
            {isSigningIn ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.15C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.39l3.99-3.15z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.61l3.99 3.15c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
            )}
            <span>{isSigningIn ? 'Connecting...' : 'Sign in with Google'}</span>
          </button>
        )}
      </div>
    </header>
  );
};

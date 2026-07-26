import React from 'react';
import { useAppStore } from '../store/useAppStore';
import { User as UserIcon, LogOut, ShieldCheck, Cpu, Sun, Moon } from 'lucide-react';

interface HeaderProps {
  onOpenAuthModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenAuthModal }) => {
  const { currentUser, selectedTeam, logout, theme, toggleTheme } = useAppStore();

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
          className="p-2 rounded-xl text-slate-800 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-sm"
          title="Toggle Light / Dark Mode"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-900" />}
        </button>

        {/* User Auth */}
        {currentUser ? (
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 px-3 py-1.5 rounded-xl shadow-sm">
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.fullName}
                className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800"
              />
              <span className="text-xs font-bold text-slate-900 dark:text-slate-200">{currentUser.fullName}</span>
            </div>
            <button
              onClick={logout}
              className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
              title="Sign out"
            >
              <LogOut className="w-4 h-4 text-slate-800 dark:text-rose-400" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuthModal}
            className="flex items-center space-x-2 px-4 py-2 bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-slate-900/20"
          >
            <UserIcon className="w-3.5 h-3.5 text-white" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
};

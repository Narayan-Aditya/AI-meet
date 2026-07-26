import React from 'react';
import { useAppStore } from '../store/useAppStore';
import { User as UserIcon, LogOut, ShieldCheck, Cpu } from 'lucide-react';

interface HeaderProps {
  onOpenAuthModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenAuthModal }) => {
  const { currentUser, selectedTeam, logout } = useAppStore();

  return (
    <header className="h-16 glass-panel border-b border-slate-800 px-6 flex items-center justify-between select-none">
      <div className="flex items-center space-x-3">
        <h2 className="text-sm font-semibold text-slate-200">
          {selectedTeam ? selectedTeam.name : 'Personal Workspace'}
        </h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
          Local SQLite
        </span>
      </div>

      <div className="flex items-center space-x-4">
        {/* Hardware / Processing mode badge */}
        <div className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-300">
          <Cpu className="w-3.5 h-3.5 text-indigo-400" />
          <span>Local Engine Active</span>
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 ml-1" />
        </div>

        {/* User profile / login button */}
        {currentUser ? (
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2 bg-slate-900/80 border border-slate-800 px-3 py-1.5 rounded-xl">
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.fullName}
                className="w-6 h-6 rounded-full bg-slate-800"
              />
              <span className="text-xs font-medium text-slate-200">{currentUser.fullName}</span>
            </div>
            <button
              onClick={logout}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-slate-900 transition-colors"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuthModal}
            className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-indigo-600/30"
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
};

import React from 'react';
import { useAppStore } from '../store/useAppStore';
import { Video, Mic, Search, Settings, Plus, Sparkles, ChevronDown, MessageSquare, Bot } from 'lucide-react';

interface SidebarProps {
  onOpenTeamModal: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenTeamModal }) => {
  const { activeTab, setActiveTab, teams, selectedTeam, setSelectedTeam } = useAppStore();

  const navItems = [
    { id: 'meetings', label: 'All Meetings', icon: Video },
    { id: 'live', label: 'Live Recorder', icon: Mic },
    { id: 'chat', label: 'Team Chat & Files', icon: MessageSquare },
    { id: 'ask_ai', label: 'Ask AI (FAISS Q&A)', icon: Bot },
    { id: 'search', label: 'Search & Archive', icon: Search },
    { id: 'settings', label: 'Audio & Settings', icon: Settings },
  ] as const;

  return (
    <aside className="w-64 glass-panel border-r border-slate-800 flex flex-col justify-between p-4 h-screen select-none">
      <div className="space-y-6">
        {/* Brand logo */}
        <div className="flex items-center space-x-3 px-2 pt-1">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight flex items-center gap-1.5">
              Sabh<span className="text-indigo-400">AI</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium">v1.0</span>
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">AI Collaboration Platform</p>
          </div>
        </div>

        {/* Team Selector Dropdown */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            <span>Workspace</span>
            <button
              onClick={onOpenTeamModal}
              className="text-indigo-400 hover:text-indigo-300 p-0.5 rounded hover:bg-slate-800 transition-colors"
              title="Create Team"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative">
            <select
              value={selectedTeam?.id || ''}
              onChange={(e) => {
                const team = teams.find((t) => t.id === e.target.value);
                if (team) setSelectedTeam(team);
              }}
              className="w-full pl-3 pr-8 py-2 bg-slate-900/90 border border-slate-800 rounded-xl text-xs font-medium text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer appearance-none"
            >
              {teams.map((team) => (
                <option key={team.id} value={team.id} className="bg-slate-900 text-slate-200">
                  {team.name} ({team.memberCount} members)
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3 pointer-events-none" />
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1">
          <div className="px-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Navigation
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === (item.id as any);
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as any)}
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* System Local AI Status Card */}
      <div className="rounded-xl glass-card p-3 border border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-300">Local AI Core</span>
          <span className="flex items-center space-x-1.5 text-[10px] text-emerald-400 font-medium bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Phases 1-12 Complete</span>
          </span>
        </div>
        <p className="text-[10px] text-slate-400">
          Silero VAD • DeepFilterNet • faster-whisper • pyannote • Qwen 2.5 • FAISS
        </p>
      </div>
    </aside>
  );
};

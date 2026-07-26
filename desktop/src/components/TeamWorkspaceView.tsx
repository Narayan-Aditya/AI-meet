import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { MessageSquare, Paperclip, Send, Users, File, Download, ShieldCheck } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: string;
  avatar: string;
  text: string;
  timestamp: string;
  attachment?: { name: string; size: string };
}

export const TeamWorkspaceView: React.FC = () => {
  const { selectedTeam, currentUser } = useAppStore();
  const [inputText, setInputText] = useState('');

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg_1',
      sender: 'Priya Sharma',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100',
      text: 'Hey team, I uploaded the benchmark results for faster-whisper live transcription.',
      timestamp: '10:14 AM',
      attachment: { name: 'whisper_int8_benchmark.json', size: '1.2 MB' },
    },
    {
      id: 'msg_2',
      sender: 'Aditya Narayan',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100',
      text: 'Great work Priya! The SQLite full-text search indexing is also integrated.',
      timestamp: '10:18 AM',
    },
  ]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !currentUser) return;

    setMessages((prev) => [
      ...prev,
      {
        id: `msg_${Date.now()}`,
        sender: currentUser.fullName,
        avatar: currentUser.avatarUrl || '',
        text: inputText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setInputText('');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {selectedTeam?.name} — Team Workspace Chat
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">Real-time team messages, meeting notes, and encrypted file sharing</p>
        </div>
        <div className="flex items-center space-x-2 text-xs font-bold text-slate-800 dark:text-emerald-400 bg-slate-200 dark:bg-emerald-500/10 border border-slate-300 dark:border-emerald-500/20 px-3 py-1.5 rounded-xl">
          <ShieldCheck className="w-4 h-4 text-slate-800 dark:text-emerald-400" />
          <span>Local Encrypted Channel</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Chat Feed */}
        <div className="md:col-span-2 stitch-panel rounded-2xl p-6 flex flex-col justify-between h-[540px] shadow-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="space-y-4 overflow-y-auto pr-2">
            {messages.map((msg) => (
              <div key={msg.id} className="flex items-start space-x-3">
                <img src={msg.avatar} alt={msg.sender} className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 mt-0.5" />
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-200">{msg.sender}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-500 font-mono font-semibold">{msg.timestamp}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                    {msg.text}
                    {msg.attachment && (
                      <div className="mt-2.5 p-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 flex items-center justify-between shadow-sm">
                        <div className="flex items-center space-x-2 text-slate-900 dark:text-indigo-400">
                          <File className="w-4 h-4 text-slate-800 dark:text-indigo-400" />
                          <span className="text-xs font-bold text-slate-900 dark:text-indigo-300">{msg.attachment.name}</span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-semibold">{msg.attachment.size}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Send Input */}
          <form onSubmit={handleSendMessage} className="flex items-center space-x-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Send message to team..."
              className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-slate-800 dark:focus:border-indigo-500 shadow-sm"
            />
            <button
              type="submit"
              className="p-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white rounded-xl transition-all shadow-md"
            >
              <Send className="w-4 h-4 text-white" />
            </button>
          </form>
        </div>

        {/* Members & Files Panel */}
        <div className="space-y-6">
          <div className="stitch-card rounded-2xl p-5 space-y-3 shadow-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80">
            <h3 className="text-xs font-extrabold text-slate-700 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-900 dark:text-indigo-400" />
              Team Members ({selectedTeam?.memberCount || 14})
            </h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-300">
                <span>Aditya Narayan (You)</span>
                <span className="text-[10px] text-slate-900 dark:text-emerald-400 font-extrabold">Lead</span>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Priya Sharma</span>
                <span className="text-[10px] text-slate-500">AI Eng</span>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Rahul Verma</span>
                <span className="text-[10px] text-slate-500">Backend</span>
              </div>
            </div>
          </div>

          <div className="stitch-card rounded-2xl p-5 space-y-3 shadow-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80">
            <h3 className="text-xs font-extrabold text-slate-700 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <Paperclip className="w-4 h-4 text-slate-900 dark:text-indigo-400" />
              Shared Files
            </h3>
            <div className="p-2.5 bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between shadow-sm">
              <span className="truncate">whisper_int8_benchmark.json</span>
              <Download className="w-3.5 h-3.5 text-slate-700 hover:text-slate-900 dark:text-slate-400 dark:hover:text-indigo-400 cursor-pointer" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

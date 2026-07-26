import React, { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../lib/api';
import { Meeting } from '../../../shared/types';
import { MeetingDetailView } from './MeetingDetailView';
import { Video, Search, Calendar, Clock, ChevronRight, Sparkles, Filter, FileText } from 'lucide-react';

interface MeetingsListViewProps {
  searchMode?: boolean;
}

export const MeetingsListView: React.FC<MeetingsListViewProps> = ({ searchMode = false }) => {
  const { meetings, selectedTeam, setMeetings } = useAppStore();
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');

  // Saved meetings live in SQLite, so re-read them whenever the workspace
  // changes rather than relying on whatever this browser session recorded.
  useEffect(() => {
    if (!selectedTeam) {
      setMeetings([]);
      return;
    }
    api
      .listMeetings(selectedTeam.id)
      .then(setMeetings)
      .catch(() => console.warn('Could not load meetings from the backend'));
  }, [selectedTeam?.id]);

  const filteredMeetings = meetings.filter(
    (m) =>
      m.title.toLowerCase().includes(globalSearchQuery.toLowerCase()) ||
      m.createdAt.includes(globalSearchQuery)
  );

  if (selectedMeeting) {
    return <MeetingDetailView meeting={selectedMeeting} onBack={() => setSelectedMeeting(null)} />;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {searchMode ? 'Search & Meeting Archive' : 'All Workspace Meetings'}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
            {searchMode
              ? 'Full-text search across all meeting transcripts, titles, and speaker dialogues'
              : `Saved meeting history for ${selectedTeam?.name || 'Workspace'}`}
          </p>
        </div>

        {/* Global Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-600 dark:text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={globalSearchQuery}
            onChange={(e) => setGlobalSearchQuery(e.target.value)}
            placeholder="Search titles or transcripts..."
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-slate-800 dark:focus:border-indigo-500 shadow-sm"
          />
        </div>
      </div>

      {/* List Grid */}
      <div className="space-y-3">
        {filteredMeetings.length === 0 ? (
          <div className="stitch-card rounded-2xl p-12 text-center space-y-3 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-slate-500">
              <Video className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">No meetings found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Start a new meeting using the Live Recorder tab to generate transcripts and saved history.
            </p>
          </div>
        ) : (
          filteredMeetings.map((meeting) => (
            <div
              key={meeting.id}
              onClick={() => setSelectedMeeting(meeting)}
              className="stitch-card rounded-2xl p-5 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-indigo-500/40 cursor-pointer transition-all flex items-center justify-between group bg-white dark:bg-slate-900/80 shadow-sm"
            >
              <div className="flex items-center space-x-4">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-indigo-600/15 border border-slate-300 dark:border-indigo-500/30 flex items-center justify-center text-slate-900 dark:text-indigo-400 group-hover:scale-105 transition-transform">
                  <Video className="w-5 h-5 text-slate-900 dark:text-indigo-400" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 group-hover:text-slate-900 dark:group-hover:text-indigo-300 transition-colors">
                    {meeting.title}
                  </h3>
                  <div className="flex items-center space-x-3 text-xs text-slate-600 dark:text-slate-400 font-mono font-medium">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-600 dark:text-slate-500" />
                      {meeting.createdAt}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-600 dark:text-slate-500" />
                      {Math.round(meeting.durationSeconds / 60)} mins
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1 text-slate-700 dark:text-slate-300 font-semibold">
                      <FileText className="w-3.5 h-3.5 text-slate-800 dark:text-indigo-400" />
                      {meeting.transcriptCount} lines
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <span className="text-xs font-bold text-slate-800 dark:text-emerald-400 bg-slate-100 dark:bg-emerald-500/10 px-2.5 py-1 rounded-full border border-slate-300 dark:border-emerald-500/20">
                  SQLite Stored
                </span>
                <ChevronRight className="w-5 h-5 text-slate-600 dark:text-slate-500 group-hover:text-slate-900 dark:group-hover:text-slate-200 group-hover:translate-x-0.5 transition-all" />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

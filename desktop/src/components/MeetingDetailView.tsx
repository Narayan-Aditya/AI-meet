import React, { useState } from 'react';
import { Meeting, TranscriptSegment, ExportFormat } from '../../../shared/types';
import { TranscriptTimeline } from './TranscriptTimeline';
import { ArrowLeft, Download, Search, Users, Play, Clock, Sparkles, FileText, CheckCircle2 } from 'lucide-react';

interface MeetingDetailViewProps {
  meeting: Meeting;
  onBack: () => void;
}

export const MeetingDetailView: React.FC<MeetingDetailViewProps> = ({ meeting, onBack }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  // Sample detailed transcripts for meeting view
  const [segments, setSegments] = useState<TranscriptSegment[]>([
    {
      id: 'seg_1',
      meetingId: meeting.id,
      speakerId: 'SPEAKER_1',
      speakerName: 'Aditya Narayan',
      startTime: 0,
      endTime: 8.5,
      text: 'Welcome everyone to the SabhAI architecture review. We are validating our local SQLite meeting storage, VAD pipeline, and multi-format exporter.',
      confidence: 0.98,
    },
    {
      id: 'seg_2',
      meetingId: meeting.id,
      speakerId: 'SPEAKER_2',
      speakerName: 'Priya Sharma',
      startTime: 9.0,
      endTime: 18.2,
      text: 'The faster-whisper STT engine is running smoothly with 16kHz audio input, and pyannote diarization is accurately categorizing speakers.',
      confidence: 0.95,
    },
    {
      id: 'seg_3',
      meetingId: meeting.id,
      speakerId: 'SPEAKER_3',
      speakerName: 'Rahul Verma',
      startTime: 19.0,
      endTime: 28.0,
      text: 'We also implemented Markdown, JSON, and TXT exports so users can share meeting notes instantly across enterprise tools.',
      confidence: 0.97,
    },
  ]);

  const filteredSegments = segments.filter(
    (s) =>
      s.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.speakerName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleExport = (format: ExportFormat) => {
    let content = '';
    let filename = `${meeting.title.replace(/\s+/g, '_')}.${format}`;

    if (format === 'md') {
      content = `# ${meeting.title}\nDate: ${meeting.createdAt}\n\n` +
        filteredSegments.map((s) => `### **${s.speakerName}** [${s.startTime}s]\n${s.text}`).join('\n\n');
    } else if (format === 'json') {
      content = JSON.stringify({ meeting, transcripts: filteredSegments }, null, 2);
    } else {
      content = `MEETING: ${meeting.title}\n` +
        filteredSegments.map((s) => `[${s.speakerName}]: ${s.text}`).join('\n');
    }

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);

    setExportSuccess(`Exported successfully as ${filename}`);
    setTimeout(() => setExportSuccess(null), 3000);
  };

  const handleUpdateSegment = (id: string, newText: string, newSpeaker: string) => {
    setSegments((prev) =>
      prev.map((s) => (s.id === id ? { ...s, text: newText, speakerName: newSpeaker } : s))
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Header Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center space-x-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Meetings</span>
        </button>

        {/* Export Buttons Dropdown */}
        <div className="flex items-center space-x-2">
          <span className="text-xs text-slate-400 font-medium mr-1">Export:</span>
          <button
            onClick={() => handleExport('md')}
            className="px-3 py-1.5 bg-slate-900 border border-slate-800 hover:border-indigo-500/50 text-xs font-semibold text-slate-200 rounded-xl transition-all"
          >
            Markdown (.md)
          </button>
          <button
            onClick={() => handleExport('json')}
            className="px-3 py-1.5 bg-slate-900 border border-slate-800 hover:border-indigo-500/50 text-xs font-semibold text-slate-200 rounded-xl transition-all"
          >
            JSON
          </button>
          <button
            onClick={() => handleExport('txt')}
            className="px-3 py-1.5 bg-slate-900 border border-slate-800 hover:border-indigo-500/50 text-xs font-semibold text-slate-200 rounded-xl transition-all"
          >
            Text (.txt)
          </button>
        </div>
      </div>

      {exportSuccess && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{exportSuccess}</span>
        </div>
      )}

      {/* Meeting Summary Banner */}
      <div className="glass-panel rounded-2xl border border-slate-800 p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">{meeting.title}</h1>
            <div className="flex items-center space-x-4 text-xs text-slate-400 mt-1">
              <span className="flex items-center gap-1 font-mono">
                <Clock className="w-3.5 h-3.5 text-indigo-400" />
                {Math.round(meeting.durationSeconds / 60 || 12)} mins
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                3 Speakers
              </span>
              <span>•</span>
              <span>Saved in SQLite DB</span>
            </div>
          </div>

          <button className="flex items-center space-x-2 px-4 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 font-semibold text-xs rounded-xl transition-all">
            <Play className="w-3.5 h-3.5" />
            <span>Play Local Audio</span>
          </button>
        </div>
      </div>

      {/* Search Bar inside Meeting Transcripts */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search within this meeting's transcript text or speaker..."
          className="w-full pl-10 pr-4 py-2.5 bg-slate-900/90 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
        />
      </div>

      {/* Transcript Timeline */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          Interactive Transcript & Diarization Timeline
        </h3>
        <TranscriptTimeline segments={filteredSegments} onUpdateSegment={handleUpdateSegment} />
      </div>
    </div>
  );
};

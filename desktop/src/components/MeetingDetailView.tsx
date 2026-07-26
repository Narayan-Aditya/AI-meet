import React, { useState } from 'react';
import { Meeting, TranscriptSegment, ExportFormat } from '../../../shared/types';
import { TranscriptTimeline } from './TranscriptTimeline';
import { ArrowLeft, Download, Search, Users, Play, Clock, Sparkles, FileText, CheckCircle2, Bot, ListChecks, CheckSquare } from 'lucide-react';

interface MeetingDetailViewProps {
  meeting: Meeting;
  onBack: () => void;
}

export const MeetingDetailView: React.FC<MeetingDetailViewProps> = ({ meeting, onBack }) => {
  const [activeTab, setActiveTab] = useState<'transcript' | 'summary' | 'tasks'>('transcript');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);

  const [summary, setSummary] = useState({
    executiveSummary: `The team held an engineering sync on '${meeting.title}', reviewing local AI pipeline performance, VAD thresholding, and database persistence.`,
    keyHighlights: [
      'Validated real-time speech-to-text accuracy using faster-whisper.',
      'Confirmed local SQLite storage for privacy compliance.',
      'Configured multi-format export for Markdown, JSON, and Text formats.',
    ],
    sentiment: 'Positive & Productive',
  });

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
      content = `# ${meeting.title}\nDate: ${meeting.createdAt}\n\n## Executive Summary\n${summary.executiveSummary}\n\n## Key Takeaways\n` +
        summary.keyHighlights.map((h) => `- ${h}`).join('\n') +
        `\n\n## Transcripts\n` +
        filteredSegments.map((s) => `### **${s.speakerName}** [${s.startTime}s]\n${s.text}`).join('\n\n');
    } else if (format === 'json') {
      content = JSON.stringify({ meeting, summary, transcripts: filteredSegments }, null, 2);
    } else {
      content = `MEETING: ${meeting.title}\nSUMMARY: ${summary.executiveSummary}\n\n` +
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

        {/* Export Buttons */}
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

        {/* View Tabs */}
        <div className="flex space-x-2 border-t border-slate-800 pt-4">
          <button
            onClick={() => setActiveTab('transcript')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'transcript'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Transcript Timeline</span>
          </button>

          <button
            onClick={() => setActiveTab('summary')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'summary'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Summary (Qwen 2.5)</span>
          </button>
        </div>
      </div>

      {activeTab === 'transcript' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search transcript..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-900/90 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <TranscriptTimeline segments={filteredSegments} onUpdateSegment={handleUpdateSegment} />
        </div>
      )}

      {activeTab === 'summary' && (
        <div className="glass-panel rounded-2xl border border-slate-800 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center space-x-3 text-indigo-400">
              <Sparkles className="w-5 h-5" />
              <h3 className="text-base font-bold text-white">Qwen 2.5 3B AI Summary</h3>
            </div>
            <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 font-medium">
              Sentiment: {summary.sentiment}
            </span>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Executive Overview</h4>
            <p className="text-sm text-slate-200 leading-relaxed bg-slate-900/80 border border-slate-800 p-4 rounded-xl">
              {summary.executiveSummary}
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Key Takeaways</h4>
            <ul className="space-y-2">
              {summary.keyHighlights.map((highlight, idx) => (
                <li key={idx} className="flex items-start space-x-3 text-sm text-slate-200 bg-slate-900/50 p-3 rounded-xl border border-slate-800">
                  <span className="w-5 h-5 rounded-full bg-indigo-600/30 text-indigo-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

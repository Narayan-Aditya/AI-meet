import React, { useState } from 'react';
import { TranscriptSegment } from '../../../shared/types';
import { Edit2, Check, User, Clock, Shield } from 'lucide-react';

interface TranscriptTimelineProps {
  segments: TranscriptSegment[];
  onUpdateSegment?: (id: string, newText: string, newSpeaker: string) => void;
}

const speakerColors: Record<string, string> = {
  'SPEAKER_1': 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  'SPEAKER_2': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  'SPEAKER_3': 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  'Aditya Narayan': 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  'Priya Sharma': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  'Rahul Verma': 'bg-amber-500/20 text-amber-300 border-amber-500/40',
};

export const TranscriptTimeline: React.FC<TranscriptTimelineProps> = ({
  segments,
  onUpdateSegment,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editSpeaker, setEditSpeaker] = useState('');

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const startEdit = (seg: TranscriptSegment) => {
    setEditingId(seg.id);
    setEditText(seg.text);
    setEditSpeaker(seg.speakerName);
  };

  const saveEdit = (id: string) => {
    if (onUpdateSegment) {
      onUpdateSegment(id, editText, editSpeaker);
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-4">
      {segments.map((seg) => {
        const isEditing = editingId === seg.id;
        const colorStyle =
          speakerColors[seg.speakerName] || 'bg-slate-800 text-slate-300 border-slate-700';

        return (
          <div
            key={seg.id}
            className="glass-card rounded-2xl p-5 border border-slate-800 space-y-3 transition-all hover:border-slate-700"
          >
            {/* Header: Speaker & Timestamps */}
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs border ${colorStyle}`}
                >
                  {seg.speakerName.charAt(0)}
                </div>

                {isEditing ? (
                  <input
                    type="text"
                    value={editSpeaker}
                    onChange={(e) => setEditSpeaker(e.target.value)}
                    className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs font-semibold text-white focus:outline-none"
                  />
                ) : (
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-bold text-slate-100">{seg.speakerName}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${colorStyle}`}>
                      {seg.speakerId}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center space-x-3 text-xs text-slate-400">
                <span className="flex items-center gap-1 font-mono">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  {formatTime(seg.startTime)} - {formatTime(seg.endTime)}
                </span>

                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                  {Math.round(seg.confidence * 100)}% acc
                </span>

                {isEditing ? (
                  <button
                    onClick={() => saveEdit(seg.id)}
                    className="p-1 text-emerald-400 hover:bg-emerald-500/10 rounded transition-colors"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    onClick={() => startEdit(seg)}
                    className="p-1 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded transition-colors"
                    title="Edit transcript line"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Transcript text block */}
            {isEditing ? (
              <textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                rows={2}
                className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-100 focus:outline-none focus:border-indigo-500 resize-none"
              />
            ) : (
              <p className="text-sm text-slate-200 leading-relaxed pl-11">{seg.text}</p>
            )}
          </div>
        );
      })}
    </div>
  );
};

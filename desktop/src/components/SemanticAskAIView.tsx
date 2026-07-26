import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../lib/api';
import { formatTimestamp } from '../lib/time';
import { AskAnswer } from '../../../shared/types';
import { Sparkles, Send, Bot, FileText, ShieldCheck } from 'lucide-react';

export const SemanticAskAIView: React.FC = () => {
  const { selectedTeam } = useAppStore();
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<AskAnswer[]>([]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = query.trim();
    if (!question || asking) return;

    setAsking(true);
    setError(null);
    try {
      // Every answer below comes from transcripts actually stored on this
      // machine. Nothing is generated when there is no match.
      const result = await api.ask(question, selectedTeam?.id);
      setHistory([result, ...history]);
      setQuery('');
    } catch {
      setError('Could not search your meetings. Is the backend running?');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-slate-900 dark:text-indigo-400" />
            Ask AI About Past Meetings
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
            Search your recorded meeting transcripts, with the exact lines each answer came from
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs font-bold text-slate-800 dark:text-emerald-400 bg-slate-200 dark:bg-emerald-500/10 border border-slate-300 dark:border-emerald-500/20 px-3 py-1.5 rounded-xl">
          <ShieldCheck className="w-4 h-4 text-slate-800 dark:text-emerald-400" />
          <span>Searched locally</span>
        </div>
      </div>

      <form onSubmit={handleAsk} className="relative">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          disabled={asking}
          placeholder="Ask anything (e.g. 'kal kya deploy karna hai?' or 'what did we decide about Postgres?')"
          className="w-full pl-4 pr-12 py-3.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-2xl text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-slate-800 dark:focus:border-indigo-500 shadow-sm disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={asking}
          className="absolute right-2 top-2 p-2 bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-60 text-white rounded-xl transition-all shadow-md"
        >
          <Send className="w-4 h-4 text-white" />
        </button>
      </form>

      {error && (
        <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">{error}</p>
      )}
      {asking && (
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Searching your meetings...</p>
      )}

      <div className="space-y-5">
        {history.map((item, idx) => (
          <div key={idx} className="stitch-card rounded-2xl p-6 space-y-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-sm">
            <div className="flex items-center space-x-3 text-slate-900 dark:text-indigo-300">
              <Bot className="w-5 h-5 text-slate-900 dark:text-indigo-400 shrink-0" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{item.question}</h3>
            </div>

            {item.sources.length === 0 && (
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-4 rounded-xl">
                Nothing in your recorded meetings matches this question.
              </p>
            )}

            {item.answer && (
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-4 rounded-xl">
                {item.answer}
              </p>
            )}

            {/* Without a local LLM there is no answer to write, so the matching
                lines are shown directly rather than paraphrased into a guess. */}
            {!item.answer && item.sources.length > 0 && (
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Ollama is not running, so these are the matching lines rather than a written answer.
              </p>
            )}

            {item.sources.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    From your meetings ({item.sources.length})
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-500">
                    {item.retrieval === 'embeddings' ? 'semantic ranking' : 'keyword ranking'}
                  </span>
                </div>
                {item.sources.map((src, sIdx) => (
                  <div key={sIdx} className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-slate-800 dark:text-indigo-400" />
                        {src.meetingTitle}
                      </span>
                      <span className="text-slate-600 dark:text-slate-500 font-mono">
                        [{formatTimestamp(src.startTime)}] — {src.speaker}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 italic font-medium">"{src.text}"</p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-600">
                      match {src.relevanceScore}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

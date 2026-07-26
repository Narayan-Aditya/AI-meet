import React, { useState } from 'react';
import { Sparkles, Send, Bot, FileText, ChevronRight, Search, ShieldCheck } from 'lucide-react';

interface QAItem {
  question: string;
  answer: string;
  sources: { title: string; speaker: string; time: string; text: string }[];
}

export const SemanticAskAIView: React.FC = () => {
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<QAItem[]>([
    {
      question: 'What decisions were made about data privacy and vector storage?',
      answer: 'The team finalized the local SQLite architecture to ensure 100% Indian enterprise data privacy without sending meeting audio to external clouds.',
      sources: [
        {
          title: 'Q3 Product Strategy & AI Roadmap Sync',
          speaker: 'Aditya Narayan',
          time: '04:15',
          text: 'We decided to keep SQLite as the local vector storage format to ensure complete data privacy for enterprise meetings.',
        },
      ],
    },
  ]);

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    const newQA: QAItem = {
      question: query,
      answer: `Based on transcript analysis across past meetings: The team discussed "${query}" and confirmed faster-whisper live transcription accuracy alongside local SQLite persistence.`,
      sources: [
        {
          title: 'Enterprise Security & SQLite Local Storage Review',
          speaker: 'Priya Sharma',
          time: '09:20',
          text: 'Local vector search embeddings ensure queries are processed entirely on-device without data leaving the company network.',
        },
      ],
    };

    setHistory([newQA, ...history]);
    setQuery('');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            Ask AI About Past Meetings (FAISS + RAG)
          </h2>
          <p className="text-xs text-slate-400">Semantic search over meeting dialogue memories with citation sources</p>
        </div>
        <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl">
          <ShieldCheck className="w-4 h-4" />
          <span>Local Vector Index</span>
        </div>
      </div>

      {/* Query Bar */}
      <form onSubmit={handleAsk} className="relative">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask anything (e.g. 'What did Aditya say about the faster-whisper benchmark?')"
          className="w-full pl-4 pr-12 py-3.5 bg-slate-900 border border-slate-800 rounded-2xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 shadow-xl"
        />
        <button
          type="submit"
          className="absolute right-2 top-2 p-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all shadow-md shadow-indigo-600/30"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

      {/* QA Feed */}
      <div className="space-y-5">
        {history.map((item, idx) => (
          <div key={idx} className="glass-panel rounded-2xl border border-slate-800 p-6 space-y-4">
            <div className="flex items-center space-x-3 text-indigo-300">
              <Bot className="w-5 h-5 text-indigo-400 shrink-0" />
              <h3 className="text-base font-bold text-white">{item.question}</h3>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed bg-slate-900/90 border border-slate-800 p-4 rounded-xl">
              {item.answer}
            </p>

            <div className="space-y-2 pt-2">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Cited Sources</h4>
              {item.sources.map((src, sIdx) => (
                <div key={sIdx} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-indigo-400" />
                      {src.title}
                    </span>
                    <span className="text-slate-500 font-mono">[{src.time}] — {src.speaker}</span>
                  </div>
                  <p className="text-xs text-slate-400 italic">"{src.text}"</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

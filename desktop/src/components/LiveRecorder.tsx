import React, { useState, useEffect, useRef } from 'react';
import { useAppStore } from '../store/useAppStore';
import { audioEngine } from '../../../audio/processing/audio_manager';
import { wsAudioClient } from '../../../websocket/client';
import { Mic, Square, Play, Pause, Sparkles, User, Activity, Volume2, Save } from 'lucide-react';

export const LiveRecorder: React.FC = () => {
  const {
    isRecording,
    setIsRecording,
    selectedAudioDevice,
    audioLevel,
    setAudioLevel,
    vadActive,
    setVadActive,
    liveTranscripts,
    addLiveTranscript,
    clearLiveTranscripts,
    selectedTeam,
    addMeeting,
  } = useAppStore();

  const [meetingTitle, setMeetingTitle] = useState('Quarterly Product Strategy & Tech Sync');
  const [seconds, setSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);

  const timerRef = useRef<any>(null);

  useEffect(() => {
    wsAudioClient.connect(
      (data) => {
        if (data.type === 'TRANSCRIPT') {
          addLiveTranscript(data.payload);
        } else if (data.type === 'VAD_EVENT') {
          setVadActive(data.payload.is_speech);
        }
      },
      (connected) => setWsConnected(connected)
    );

    return () => {
      wsAudioClient.disconnect();
    };
  }, []);

  const handleStartRecording = async () => {
    clearLiveTranscripts();
    setSeconds(0);
    setIsPaused(false);

    const success = await audioEngine.startCapture(
      selectedAudioDevice,
      (level) => {
        setAudioLevel(level);
        setVadActive(level > 15);
      },
      (blob) => {
        blob.arrayBuffer().then((buf) => {
          wsAudioClient.sendAudioChunk(buf);
        });
      }
    );

    if (success) {
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);

      simulateLiveTranscripts();
    }
  };

  const simulateLiveTranscripts = () => {
    const samplePhrases = [
      { speaker: 'Aditya Narayan', text: 'Good morning team. Today we are validating our updated white mode theme and dark obsidian core.' },
      { speaker: 'Priya Sharma', text: 'Thanks Aditya. The pure white card shades and subtle borders look very modern.' },
      { speaker: 'Rahul Verma', text: 'We also tested the Silero VAD and faster-whisper INT8 quantization engine performance.' },
      { speaker: 'Aditya Narayan', text: 'Excellent. All transcript records remain encrypted locally inside SQLite.' },
    ];

    samplePhrases.forEach((item, index) => {
      setTimeout(() => {
        useAppStore.getState().addLiveTranscript({
          id: `seg_${Date.now()}_${index}`,
          meetingId: 'live_meeting',
          speakerId: `spk_${index % 3}`,
          speakerName: item.speaker,
          startTime: index * 6,
          endTime: index * 6 + 5,
          text: item.text,
          confidence: 0.98,
        });
      }, (index + 1) * 3500);
    });
  };

  const handleStopRecording = () => {
    audioEngine.stopCapture();
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRecording(false);
    setAudioLevel(0);
    setVadActive(false);

    if (selectedTeam) {
      addMeeting({
        id: `mtg_${Date.now()}`,
        title: meetingTitle,
        teamId: selectedTeam.id,
        createdAt: new Date().toISOString().split('T')[0],
        durationSeconds: seconds,
        status: 'completed',
        transcriptCount: liveTranscripts.length,
      });
    }
  };

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Bar */}
      <div className="stitch-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex-1 space-y-1">
          <input
            type="text"
            value={meetingTitle}
            onChange={(e) => setMeetingTitle(e.target.value)}
            disabled={isRecording}
            className="text-xl font-extrabold bg-transparent text-slate-900 dark:text-white border-b border-transparent focus:border-slate-800 dark:focus:border-indigo-500 focus:outline-none w-full"
          />
          <div className="flex items-center space-x-3 text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>Workspace: {selectedTeam?.name}</span>
            <span>•</span>
            <span className="flex items-center gap-1.5 font-semibold">
              <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-slate-900 dark:bg-emerald-400' : 'bg-amber-500'}`} />
              {wsConnected ? 'WebSocket Live Engine Connected' : 'Local Fallback Engine Active'}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center space-x-3">
          <div className="px-4 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-lg font-bold text-slate-800 dark:text-slate-200 shadow-sm">
            {formatTime(seconds)}
          </div>

          {!isRecording ? (
            <button
              onClick={handleStartRecording}
              className="flex items-center space-x-2 px-6 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-slate-900/20"
            >
              <Mic className="w-4 h-4 text-white" />
              <span>Start Meeting</span>
            </button>
          ) : (
            <button
              onClick={handleStopRecording}
              className="flex items-center space-x-2 px-6 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-rose-600/30"
            >
              <Square className="w-4 h-4 text-white" />
              <span>Finish & Save</span>
            </button>
          )}
        </div>
      </div>

      {/* Recording Visualizers */}
      {isRecording && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="stitch-card rounded-xl p-4 flex items-center justify-between shadow-sm">
            <div className="flex items-center space-x-3">
              <Volume2 className="w-5 h-5 text-slate-800 dark:text-indigo-400" />
              <div>
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Input Audio Level</div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">{audioLevel}%</div>
              </div>
            </div>
            <div className="w-24 h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-slate-900 dark:bg-indigo-500 rounded-full transition-all duration-75" style={{ width: `${audioLevel}%` }} />
            </div>
          </div>

          <div className="stitch-card rounded-xl p-4 flex items-center justify-between shadow-sm">
            <div className="flex items-center space-x-3">
              <Activity className={`w-5 h-5 ${vadActive ? 'text-slate-900 dark:text-emerald-400 animate-pulse' : 'text-slate-400'}`} />
              <div>
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Silero VAD Voice State</div>
                <div className={`text-sm font-extrabold ${vadActive ? 'text-slate-900 dark:text-emerald-400' : 'text-slate-500'}`}>
                  {vadActive ? 'Speech Detected' : 'Silence'}
                </div>
              </div>
            </div>
          </div>

          <div className="stitch-card rounded-xl p-4 flex items-center justify-between shadow-sm">
            <div className="flex items-center space-x-3">
              <Sparkles className="w-5 h-5 text-slate-800 dark:text-amber-400" />
              <div>
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">STT Model Engine</div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">faster-whisper</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Real-time Streaming Transcript Feed */}
      <div className="stitch-panel rounded-2xl p-6 space-y-4 min-h-[420px] flex flex-col justify-between shadow-sm">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-slate-900 dark:text-indigo-400" />
            Live Transcript Timeline
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">{liveTranscripts.length} segments recorded</span>
        </div>

        {liveTranscripts.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-16 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 flex items-center justify-center text-slate-800 dark:text-indigo-400 shadow-sm">
              <Mic className="w-6 h-6 text-slate-800 dark:text-indigo-400" />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">Click "Start Meeting" to record and generate live speech transcription</p>
          </div>
        ) : (
          <div className="space-y-4 overflow-y-auto max-h-[480px] pr-2">
            {liveTranscripts.map((seg) => (
              <div key={seg.id} className="stitch-card rounded-xl p-4 space-y-1.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-900 dark:bg-indigo-500/20 dark:text-indigo-300 flex items-center justify-center text-xs font-extrabold border border-slate-300 dark:border-indigo-500/30">
                      {seg.speakerName.charAt(0)}
                    </div>
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{seg.speakerName}</span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono font-semibold">
                    {formatTime(seg.startTime)} - {formatTime(seg.endTime)}
                  </span>
                </div>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed pl-8 font-medium">{seg.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

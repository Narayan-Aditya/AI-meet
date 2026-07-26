import React, { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { audioEngine } from '../../../audio/processing/audio_manager';
import { Mic, Volume2, Sliders, RefreshCw, Radio, CheckCircle2 } from 'lucide-react';

export const AudioDeviceSelector: React.FC = () => {
  const {
    audioDevices,
    setAudioDevices,
    selectedAudioDevice,
    setSelectedAudioDevice,
    audioLevel,
    setAudioLevel,
  } = useAppStore();

  const [testActive, setTestActive] = useState(false);
  const [sampleRate, setSampleRate] = useState('16000');
  const [noiseRemoval, setNoiseRemoval] = useState(true);
  const [vadSensitivity, setVadSensitivity] = useState(70);

  const fetchDevices = async () => {
    const devices = await audioEngine.getAudioInputDevices();
    setAudioDevices(devices);
    if (devices.length > 0 && selectedAudioDevice === 'default') {
      setSelectedAudioDevice(devices[0].deviceId);
    }
  };

  useEffect(() => {
    fetchDevices();
  }, []);

  const toggleTestMicrophone = async () => {
    if (testActive) {
      audioEngine.stopCapture();
      setTestActive(false);
      setAudioLevel(0);
    } else {
      const success = await audioEngine.startCapture(
        selectedAudioDevice,
        (level) => setAudioLevel(level)
      );
      if (success) setTestActive(true);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Audio & Processing Hardware</h2>
          <p className="text-xs text-slate-400">Configure microphone devices, Silero VAD, and DeepFilterNet settings</p>
        </div>
        <button
          onClick={fetchDevices}
          className="flex items-center space-x-2 px-3.5 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-xs font-medium text-slate-300 rounded-xl transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Devices</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Device Selection Card */}
        <div className="glass-panel rounded-2xl border border-slate-800 p-6 space-y-5">
          <div className="flex items-center space-x-2 text-indigo-400">
            <Mic className="w-5 h-5" />
            <h3 className="text-base font-semibold text-slate-100">Microphone Input</h3>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">Select Audio Source</label>
            <select
              value={selectedAudioDevice}
              onChange={(e) => setSelectedAudioDevice(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              {audioDevices.map((device) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label} {device.isDefault ? '(Default)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300 flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5 text-slate-400" />
                Live Level Meter
              </span>
              <span className="font-semibold text-indigo-400">{audioLevel}%</span>
            </div>

            {/* Level Bar */}
            <div className="h-3 w-full bg-slate-900 border border-slate-800 rounded-full overflow-hidden p-0.5">
              <div
                className="h-full rounded-full transition-all duration-75 bg-gradient-to-r from-indigo-500 via-indigo-400 to-emerald-400"
                style={{ width: `${audioLevel}%` }}
              />
            </div>
          </div>

          <button
            onClick={toggleTestMicrophone}
            className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition-all ${
              testActive
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/30'
            }`}
          >
            <Radio className={`w-4 h-4 ${testActive ? 'animate-pulse text-rose-400' : ''}`} />
            <span>{testActive ? 'Stop Input Test' : 'Test Microphone Stream'}</span>
          </button>
        </div>

        {/* AI Audio Pipeline Settings */}
        <div className="glass-panel rounded-2xl border border-slate-800 p-6 space-y-5">
          <div className="flex items-center space-x-2 text-indigo-400">
            <Sliders className="w-5 h-5" />
            <h3 className="text-base font-semibold text-slate-100">Audio Pipeline Config</h3>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-300">Target Sample Rate</label>
              <select
                value={sampleRate}
                onChange={(e) => setSampleRate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="16000">16,000 Hz (Optimal for faster-whisper)</option>
                <option value="44100">44,100 Hz (High Fidelity Studio)</option>
              </select>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800">
              <div>
                <div className="text-xs font-semibold text-slate-200">DeepFilterNet Noise Removal</div>
                <div className="text-[11px] text-slate-400">Suppress ambient room background noise</div>
              </div>
              <input
                type="checkbox"
                checked={noiseRemoval}
                onChange={(e) => setNoiseRemoval(e.target.checked)}
                className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-300">Silero VAD Sensitivity</span>
                <span className="text-indigo-400 font-semibold">{vadSensitivity}%</span>
              </div>
              <input
                type="range"
                min="30"
                max="95"
                value={vadSensitivity}
                onChange={(e) => setVadSensitivity(Number(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center space-x-2 text-[11px] text-emerald-400 font-medium">
            <CheckCircle2 className="w-4 h-4" />
            <span>Audio stream hardware configuration optimized</span>
          </div>
        </div>
      </div>
    </div>
  );
};

import { AudioDevice } from '../../shared/types';

export class LocalAudioEngine {
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private animFrameId: number | null = null;

  public async getAudioInputDevices(): Promise<AudioDevice[]> {
    try {
      // Request permission if needed
      await navigator.mediaDevices.getUserMedia({ audio: true });
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter((d) => d.kind === 'audioinput');

      return audioInputs.map((device, idx) => ({
        deviceId: device.deviceId,
        label: device.label || `Microphone ${idx + 1}`,
        isDefault: device.deviceId === 'default' || idx === 0,
      }));
    } catch (err) {
      console.warn('Microphone permission or enumeration error:', err);
      return [
        { deviceId: 'default', label: 'Default System Microphone', isDefault: true },
      ];
    }
  }

  public async startCapture(
    deviceId: string,
    onAudioLevel: (level: number) => void,
    onPCMChunkAvailable?: (pcmBuffer: ArrayBuffer) => void
  ): Promise<boolean> {
    try {
      this.stopCapture();

      const constraints: MediaStreamConstraints = {
        audio: deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : true,
      };

      this.mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 16000,
      });

      const source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      source.connect(this.analyser);

      // Setup audio level animation loop
      const bufferLength = this.analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const updateLevel = () => {
        if (!this.analyser) return;
        this.analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const average = sum / bufferLength;
        const normalized = Math.min(100, Math.round((average / 128) * 100));
        onAudioLevel(normalized);

        this.animFrameId = requestAnimationFrame(updateLevel);
      };
      updateLevel();

      // ScriptProcessorNode for real 16kHz Int16 PCM binary audio streaming
      const scriptNode = this.audioContext.createScriptProcessor(4096, 1, 1);
      scriptNode.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        const pcmInt16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]));
          pcmInt16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }
        if (onPCMChunkAvailable) {
          onPCMChunkAvailable(pcmInt16.buffer);
        }
      };

      source.connect(scriptNode);
      scriptNode.connect(this.audioContext.destination);
      this.scriptProcessor = scriptNode;

      return true;
    } catch (err) {
      console.error('Failed to start audio capture:', err);
      return false;
    }
  }

  public stopCapture(): Blob | null {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect();
      this.scriptProcessor = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    return null;
  }
}


export const audioEngine = new LocalAudioEngine();

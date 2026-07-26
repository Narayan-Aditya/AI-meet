import { AudioDevice } from '../../shared/types';

export class LocalAudioEngine {
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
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
        { deviceId: 'array-mic', label: 'Realtek High Definition Audio (Built-in)', isDefault: false },
      ];
    }
  }

  public async startCapture(
    deviceId: string,
    onAudioLevel: (level: number) => void,
    onDataAvailable?: (blob: Blob) => void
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

      // Setup MediaRecorder for local saving
      this.audioChunks = [];
      this.mediaRecorder = new MediaRecorder(this.mediaStream, { mimeType: 'audio/webm' });
      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
          if (onDataAvailable) onDataAvailable(event.data);
        }
      };
      this.mediaRecorder.start(250); // Emit 250ms chunks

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

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    if (this.audioChunks.length > 0) {
      const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
      this.audioChunks = [];
      return audioBlob;
    }

    return null;
  }
}

export const audioEngine = new LocalAudioEngine();

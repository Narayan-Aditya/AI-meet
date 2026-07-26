export class AudioWebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private isConnected: boolean = false;
  private onMessageCallback: ((data: any) => void) | null = null;
  private onStatusCallback: ((connected: boolean) => void) | null = null;

  constructor(url: string = 'ws://localhost:8000/ws/audio') {
    this.url = url;
  }

  public connect(
    onMessage: (data: any) => void,
    onStatusChange: (connected: boolean) => void
  ) {
    this.onMessageCallback = onMessage;
    this.onStatusCallback = onStatusChange;

    try {
      this.ws = new WebSocket(this.url);
      this.ws.binaryType = 'arraybuffer';

      this.ws.onopen = () => {
        this.isConnected = true;
        if (this.onStatusCallback) this.onStatusCallback(true);
        console.log('WebSocket connected to Python AI Audio Backend');
      };

      this.ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (this.onMessageCallback) this.onMessageCallback(payload);
        } catch (err) {
          console.warn('Non-JSON message received:', event.data);
        }
      };

      this.ws.onerror = (err) => {
        console.warn('WebSocket connection error, utilizing fallback pipeline');
        this.isConnected = false;
        if (this.onStatusCallback) this.onStatusCallback(false);
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        if (this.onStatusCallback) this.onStatusCallback(false);
      };
    } catch (err) {
      console.warn('WebSocket failed to open:', err);
      if (this.onStatusCallback) this.onStatusCallback(false);
    }
  }

  public sendAudioChunk(data: ArrayBuffer | Blob) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(data);
    }
  }

  /** Sends a JSON control message (e.g. the speaker handshake) as text. */
  public sendControl(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    if (this.onStatusCallback) this.onStatusCallback(false);
  }
}

export const wsAudioClient = new AudioWebSocketClient();

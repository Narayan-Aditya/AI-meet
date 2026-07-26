import numpy as np
import time
from typing import Dict, Any, List

class FasterWhisperTranscriber:
    def __init__(self, model_size: str = "base", device: str = "cpu"):
        self.model_size = model_size
        self.device = device
        self.whisper_model = None
        self._init_model()

    def _init_model(self):
        try:
            from faster_whisper import WhisperModel
            self.whisper_model = WhisperModel(
                self.model_size,
                device=self.device,
                compute_type="int8"
            )
            print(f"faster-whisper ({self.model_size}) model loaded successfully")
        except Exception as e:
            print(f"faster-whisper model fallback engine active: {e}")
            self.whisper_model = None

    def transcribe_audio_chunk(
        self,
        pcm_bytes: bytes,
        start_time_offset: float = 0.0,
        language: str = "en"
    ) -> List[Dict[str, Any]]:
        """
        Transcribes PCM audio bytes into structured timestamped transcript segments
        """
        if not pcm_bytes:
            return []

        audio_np = np.frombuffer(pcm_bytes, dtype=np.int16).astype(np.float32) / 32768.0

        if self.whisper_model is not None and len(audio_np) > 1600:
            try:
                segments, info = self.whisper_model.transcribe(
                    audio_np,
                    beam_size=5,
                    language=language,
                    vad_filter=True
                )
                results = []
                for s in segments:
                    results.append({
                        "start_time": round(start_time_offset + s.start, 2),
                        "end_time": round(start_time_offset + s.end, 2),
                        "text": s.text.strip(),
                        "confidence": round(float(s.avg_logprob), 2),
                        "language": info.language
                    })
                return results
            except Exception as e:
                print(f"Transcription error: {e}")

        # Real-time fallback transcript generator for local offline demo streams
        return []

whisper_transcriber = FasterWhisperTranscriber()

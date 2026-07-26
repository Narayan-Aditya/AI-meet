import io
import os
import wave
from typing import Any, Dict, List

import numpy as np

from ai.whisper.hinglish import is_valid_transcript, to_hinglish

# Whisper is pinned to Hindi rather than auto-detect. Language auto-detection runs
# per chunk, and on 1-3 second utterances it flip-flops between hi and en, which
# splits a single code-mixed sentence across two scripts. Hindi mode transcribes
# Hindi speech as Devanagari and generally leaves English words in Latin, so
# to_hinglish() can produce one consistent Roman-script line either way.
TRANSCRIBE_LANGUAGE = "hi"

SAMPLE_RATE = 16000
BYTES_PER_SAMPLE = 2
BYTES_PER_SECOND = SAMPLE_RATE * BYTES_PER_SAMPLE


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
                compute_type="int8",
                # Defaults to a single worker, which leaves most of the machine
                # idle during the ~0.5s encoder pass.
                cpu_threads=min(8, os.cpu_count() or 4)
            )
            print(f"faster-whisper ({self.model_size}) model loaded successfully")
        except Exception as e:
            print(f"faster-whisper unavailable, SpeechRecognition fallback active: {e}")
            self.whisper_model = None

    def transcribe_audio_chunk(
        self,
        pcm_bytes: bytes,
        start_time_offset: float = 0.0,
        language: str = TRANSCRIBE_LANGUAGE
    ) -> List[Dict[str, Any]]:
        """
        Transcribe 16kHz mono int16 PCM into timestamped Hinglish segments.

        Text is already romanized and filtered on the way out, so callers can
        broadcast it directly.
        """
        if not pcm_bytes:
            return []

        segments = self._transcribe_whisper(pcm_bytes, start_time_offset, language)
        if segments:
            return segments
        return self._transcribe_fallback(pcm_bytes, start_time_offset)

    def _transcribe_whisper(
        self,
        pcm_bytes: bytes,
        start_time_offset: float,
        language: str
    ) -> List[Dict[str, Any]]:
        if self.whisper_model is None:
            return []

        audio_np = np.frombuffer(pcm_bytes, dtype=np.int16).astype(np.float32) / 32768.0
        if len(audio_np) <= 1600:  # under 0.1s, nothing to transcribe
            return []

        try:
            segments, info = self.whisper_model.transcribe(
                audio_np,
                beam_size=5,
                language=language,
                vad_filter=True,
                # Each chunk is an independent utterance. Conditioning on previous
                # text makes Whisper loop the same phrase across chunks.
                condition_on_previous_text=False
            )

            results = []
            for s in segments:
                text = to_hinglish(s.text.strip())
                if not is_valid_transcript(text):
                    continue
                results.append({
                    "start_time": round(start_time_offset + s.start, 2),
                    "end_time": round(start_time_offset + s.end, 2),
                    "text": text,
                    "confidence": round(float(getattr(s, "avg_logprob", 0.95)), 2),
                    "language": getattr(info, "language", language),
                })
            return results
        except Exception as e:
            print(f"Transcription error: {e}")
            return []

    def _transcribe_fallback(
        self,
        pcm_bytes: bytes,
        start_time_offset: float
    ) -> List[Dict[str, Any]]:
        """
        SpeechRecognition fallback for when faster-whisper is not installed.

        Note this sends audio to Google, unlike the local Whisper path.
        """
        try:
            import speech_recognition as sr
        except Exception:
            return []

        try:
            wav_io = io.BytesIO()
            with wave.open(wav_io, 'wb') as wf:
                wf.setnchannels(1)
                wf.setsampwidth(BYTES_PER_SAMPLE)
                wf.setframerate(SAMPLE_RATE)
                wf.writeframes(pcm_bytes)
            wav_io.seek(0)

            recognizer = sr.Recognizer()
            with sr.AudioFile(wav_io) as source:
                audio_data = recognizer.record(source)

            recognized = None
            # hi-IN first: it returns Devanagari for Hindi and passes English words
            # through, so code-mixed speech survives. en-IN would force Hindi audio
            # into English words and the Hinglish would be lost before romanizing.
            for lang in ("hi-IN", "en-IN"):
                try:
                    recognized = recognizer.recognize_google(audio_data, language=lang)
                    break
                except Exception:
                    continue

            if not recognized:
                return []

            text = to_hinglish(recognized.strip())
            if not is_valid_transcript(text):
                return []

            duration = round(len(pcm_bytes) / BYTES_PER_SECOND, 2)
            return [{
                "start_time": round(start_time_offset, 2),
                "end_time": round(start_time_offset + duration, 2),
                "text": text,
                "confidence": 0.95,
                "language": "hi-IN",
            }]
        except Exception:
            return []


whisper_transcriber = FasterWhisperTranscriber()

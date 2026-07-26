from ai.vad.silero import silero_vad
from ai.processing.deepfilternet import deepfilter_processor
from typing import Dict, Any, Tuple

class AudioPipeline:
    def __init__(self):
        self.total_processed_chunks = 0

    def process_incoming_chunk(self, raw_pcm_bytes: bytes) -> Tuple[bytes, bool, float]:
        """
        Executes raw audio through DeepFilterNet -> Silero VAD -> Cleaned Chunk
        """
        self.total_processed_chunks += 1

        # Step 1: DeepFilterNet Noise Removal
        cleaned_bytes = deepfilter_processor.enhance_audio(raw_pcm_bytes)

        # Step 2: Silero Voice Activity Detection
        is_speech, confidence = silero_vad.is_speech(cleaned_bytes)

        return cleaned_bytes, is_speech, confidence

audio_pipeline = AudioPipeline()

import numpy as np
from typing import Tuple, Dict

class SileroVADProcessor:
    def __init__(self, threshold: float = 0.5, sample_rate: int = 16000):
        self.threshold = threshold
        self.sample_rate = sample_rate
        self.torch_model = None
        self._init_model()

    def _init_model(self):
        try:
            import torch
            model, utils = torch.hub.load(
                repo_or_dir='snakers4/silero-vad',
                model='silero_vad',
                force_reload=False,
                onnx=False
            )
            self.torch_model = model
            print("Silero VAD PyTorch model initialized successfully")
        except Exception as e:
            print(f"Silero VAD falling back to energy-based VAD analyzer: {e}")
            self.torch_model = None

    def is_speech(self, pcm_chunk: bytes) -> Tuple[bool, float]:
        """
        Processes PCM byte chunks and returns (is_speech, confidence_score)
        """
        if not pcm_chunk:
            return False, 0.0

        # Convert bytes to normalized float32 numpy array
        audio_np = np.frombuffer(pcm_chunk, dtype=np.int16).astype(np.float32) / 32768.0

        if len(audio_np) == 0:
            return False, 0.0

        if self.torch_model is not None:
            try:
                import torch
                tensor = torch.from_numpy(audio_np)
                speech_prob = self.torch_model(tensor, self.sample_rate).item()
                return speech_prob >= self.threshold, float(speech_prob)
            except Exception:
                pass

        # Fallback Signal Energy & Zero Crossing Rate VAD
        rms_energy = np.sqrt(np.mean(audio_np ** 2))
        zero_crossings = np.sum(np.diff(np.sign(audio_np)) != 0) / len(audio_np)
        
        # Energy threshold rule
        is_active = rms_energy > 0.015 and zero_crossings < 0.4
        score = min(1.0, float(rms_energy / 0.05))
        return bool(is_active), score

silero_vad = SileroVADProcessor()

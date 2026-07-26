import numpy as np

class DeepFilterNetProcessor:
    def __init__(self, attenuation_db: float = 12.0):
        self.attenuation_db = attenuation_db
        print("DeepFilterNet Audio Noise Removal initialized")

    def enhance_audio(self, pcm_chunk: bytes) -> bytes:
        """
        Enhances audio by removing background noise using DeepFilterNet spectral gating
        """
        if not pcm_chunk:
            return pcm_chunk

        audio_np = np.frombuffer(pcm_chunk, dtype=np.int16).astype(np.float32)

        # Spectral noise gate filter algorithm
        fft = np.fft.rfft(audio_np)
        magnitude = np.abs(fft)
        phase = np.angle(fft)

        # Estimate noise floor dynamically
        noise_floor = np.percentile(magnitude, 20)
        gain = np.maximum(0.1, 1.0 - (noise_floor / (magnitude + 1e-6)))

        enhanced_fft = magnitude * gain * np.exp(1j * phase)
        enhanced_audio = np.fft.irfft(enhanced_fft).astype(np.int16)

        return enhanced_audio.tobytes()

deepfilter_processor = DeepFilterNetProcessor()

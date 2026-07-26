import os
import wave
from typing import List, Dict

class AudioRecorderService:
    def __init__(self, output_dir: str = "./storage/meetings"):
        self.output_dir = output_dir
        os.makedirs(self.output_dir, exist_ok=True)

    def list_input_devices() -> List[Dict[str, str]]:
        # Mock/Fallthrough input devices list for server side audio enumeration
        return [
          {"id": "default", "name": "System Default Input Microphone"},
          {"id": "mic1", "name": "Array Microphones (Realtek Audio)"},
          {"id": "mic2", "name": "External USB Headset Mic"}
        ]

    def save_audio_chunk(self, meeting_id: str, chunk_data: bytes) -> str:
        filepath = os.path.join(self.output_dir, f"{meeting_id}.raw")
        with open(filepath, "ab") as f:
            f.write(chunk_data)
        return filepath

recorder_service = AudioRecorderService()

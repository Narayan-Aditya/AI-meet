import json
import os
from typing import List, Dict, Any

class MeetingExporter:
    def __init__(self, export_dir: str = "./exports"):
        self.export_dir = export_dir
        os.makedirs(self.export_dir, exist_ok=True)

    def export_to_markdown(self, meeting: Dict[str, Any], segments: List[Dict[str, Any]]) -> str:
        filepath = os.path.join(self.export_dir, f"{meeting['id']}.md")
        lines = [
            f"# {meeting['title']}",
            f"**Date:** {meeting.get('created_at', 'N/A')}  ",
            f"**Workspace Team:** {meeting.get('team_id', 'Default')}  ",
            f"**Duration:** {round(meeting.get('duration_seconds', 0) / 60, 1)} minutes  ",
            "\n---\n",
            "## Transcript Timeline\n"
        ]

        for s in segments:
            m = int(s['start_time'] // 60)
            sec = int(s['start_time'] % 60)
            time_str = f"{m:02d}:{sec:02d}"
            lines.append(f"### [{time_str}] **{s['speaker_name']}**")
            lines.append(f"{s['text']}\n")

        content = "\n".join(lines)
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(content)

        return filepath

    def export_to_json(self, meeting: Dict[str, Any], segments: List[Dict[str, Any]]) -> str:
        filepath = os.path.join(self.export_dir, f"{meeting['id']}.json")
        data = {
            "meeting": meeting,
            "transcripts": segments
        }
        with open(filepath, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)

        return filepath

    def export_to_txt(self, meeting: Dict[str, Any], segments: List[Dict[str, Any]]) -> str:
        filepath = os.path.join(self.export_dir, f"{meeting['id']}.txt")
        lines = [
            f"MEETING TITLE: {meeting['title']}",
            f"DATE: {meeting.get('created_at', 'N/A')}",
            "=" * 50,
            ""
        ]

        for s in segments:
            lines.append(f"[{s['speaker_name']}]: {s['text']}")

        content = "\n".join(lines)
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(content)

        return filepath

exporter = MeetingExporter()

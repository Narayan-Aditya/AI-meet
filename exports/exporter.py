import json
import os
from typing import List, Dict, Any

class MeetingExporter:
    def __init__(self, export_dir: str = "./exports"):
        self.export_dir = export_dir
        os.makedirs(self.export_dir, exist_ok=True)

    def export_to_markdown(
        self,
        meeting: Dict[str, Any],
        segments: List[Dict[str, Any]],
        summary: Dict[str, Any] = None,
        tasks: Dict[str, Any] = None,
    ) -> str:
        filepath = os.path.join(self.export_dir, f"{meeting['id']}.md")
        lines = [
            f"# {meeting['title']}",
            f"**Date:** {meeting.get('created_at', 'N/A')}  ",
            f"**Workspace Team:** {meeting.get('team_id', 'Default')}  ",
            f"**Duration:** {round(meeting.get('duration_seconds', 0) / 60, 1)} minutes  ",
            "\n---\n",
        ]

        if summary and summary.get("executive_summary"):
            lines.append("## Executive Summary\n")
            lines.append(f"{summary['executive_summary']}\n")
            highlights = summary.get("key_highlights") or []
            if highlights:
                lines.append("## Key Takeaways\n")
                lines.extend(f"- {h}" for h in highlights)
                lines.append("")

        if tasks:
            action_items = tasks.get("tasks") or []
            if action_items:
                lines.append("## Action Items\n")
                for t in action_items:
                    due = f" _(due {t['deadline']})_" if t.get("deadline") else ""
                    lines.append(f"- [{t.get('priority', 'medium')}] {t['title']}{due}")
                lines.append("")

            decisions = tasks.get("decisions") or []
            if decisions:
                lines.append("## Decisions\n")
                lines.extend(f"- {d['decision']} — {d.get('proposed_by', '')}" for d in decisions)
                lines.append("")

        lines.append("## Transcript Timeline\n")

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

    def export_to_json(
        self,
        meeting: Dict[str, Any],
        segments: List[Dict[str, Any]],
        summary: Dict[str, Any] = None,
        tasks: Dict[str, Any] = None,
    ) -> str:
        filepath = os.path.join(self.export_dir, f"{meeting['id']}.json")
        data = {
            "meeting": meeting,
            "summary": summary,
            "action_items": (tasks or {}).get("tasks", []),
            "decisions": (tasks or {}).get("decisions", []),
            "transcripts": segments
        }
        with open(filepath, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)

        return filepath

    def export_to_txt(
        self,
        meeting: Dict[str, Any],
        segments: List[Dict[str, Any]],
        summary: Dict[str, Any] = None,
        tasks: Dict[str, Any] = None,
    ) -> str:
        filepath = os.path.join(self.export_dir, f"{meeting['id']}.txt")
        lines = [
            f"MEETING TITLE: {meeting['title']}",
            f"DATE: {meeting.get('created_at', 'N/A')}",
            "=" * 50,
            ""
        ]

        if summary and summary.get("executive_summary"):
            lines.append(f"SUMMARY: {summary['executive_summary']}")
            lines.append("")

        for t in (tasks or {}).get("tasks", []):
            due = f" (due {t['deadline']})" if t.get("deadline") else ""
            lines.append(f"ACTION: {t['title']}{due}")
        if (tasks or {}).get("tasks"):
            lines.append("")

        for s in segments:
            lines.append(f"[{s['speaker_name']}]: {s['text']}")

        content = "\n".join(lines)
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(content)

        return filepath

exporter = MeetingExporter()

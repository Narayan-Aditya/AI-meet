from typing import Any, Dict, List

# Transcripts reach this module as Hinglish (see ai/whisper/hinglish.py), so the
# cues below cover both English and romanized Hindi. An English-only word list
# silently misses most of what is actually said in these meetings.

TASK_CUES = (
    # English
    "will ", "need to", "needs to", "have to", "has to", "should ", "must ",
    "action item", "todo", "to-do", "assign", "take care of", "responsible for",
    "let's ", "lets ", "i'll ", "we'll ", "follow up",
    # Hinglish
    "karenge", "karunga", "karungi", "chahiye",
    "dekh lo", "bhej do", "check karo", "update karo", "kar dena", "kar do",
    # Obligation is productive in Hindi: any verb stem + "na hai/hoga/padega"
    # ("dekhna hoga", "bhejna hai", "banana padega"), so match the suffix rather
    # than listing every verb.
    "na hai", "na hoga", "na padega", "ni hogi", "ni padegi",
)

DECISION_CUES = (
    # English
    "decided", "we agreed", "agreed to", "consensus", "finalized", "finalised",
    "concluded", "sign off", "signed off", "approved",
    # Hinglish
    "tay hua", "tay kiya", "decide kiya", "decide hua", "final kiya",
    "final hua", "approve kiya",
)

URGENCY_CUES = ("urgent", "asap", "critical", "blocker", "immediately", "turant", "jaldi")

# Only deadlines actually spoken are recorded. Defaulting every task to
# "End of Week" - as this module used to - invents a commitment nobody made.
DEADLINE_CUES = {
    "day after tomorrow": "Day after tomorrow",
    "parson": "Day after tomorrow",
    "tomorrow": "Tomorrow",
    "kal": "Tomorrow",
    "today": "Today",
    "aaj": "Today",
    "monday": "Monday",
    "tuesday": "Tuesday",
    "wednesday": "Wednesday",
    "thursday": "Thursday",
    "friday": "Friday",
    "saturday": "Saturday",
    "sunday": "Sunday",
    "next week": "Next week",
    "agle hafte": "Next week",
    "this week": "This week",
    "is hafte": "This week",
    "end of day": "End of day",
    "end of week": "End of week",
    "month end": "Month end",
}


def _find_deadline(lowered: str):
    """Return the deadline mentioned in the line, or None if none was said."""
    for cue, label in DEADLINE_CUES.items():
        if cue in lowered:
            return label
    return None


class AITaskExtractor:
    """
    Cue-based extraction of action items and decisions from a transcript.

    Deliberately not a language model: it runs instantly, works offline, and
    every item it produces is traceable to the exact line it came from, which is
    what makes it safe to show as "what the meeting committed to".
    """

    def extract_tasks_and_decisions(
        self, transcripts: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        tasks: List[Dict[str, Any]] = []
        decisions: List[Dict[str, Any]] = []
        seen_tasks = set()
        seen_decisions = set()

        for seg in transcripts:
            text = (seg.get("text") or "").strip()
            if not text:
                continue

            lowered = text.lower()
            speaker = seg.get("speaker_name") or "Team Member"
            start_time = seg.get("start_time", 0.0)

            if any(cue in lowered for cue in DECISION_CUES):
                if lowered not in seen_decisions:
                    seen_decisions.add(lowered)
                    decisions.append({
                        "id": f"dec_{len(decisions) + 1}",
                        "decision": text,
                        "proposed_by": speaker,
                        "start_time": start_time,
                    })
                # A line recording a decision is not also an action item.
                continue

            if any(cue in lowered for cue in TASK_CUES):
                if lowered in seen_tasks:
                    continue
                seen_tasks.add(lowered)
                tasks.append({
                    "id": f"task_{len(tasks) + 1}",
                    "title": text,
                    # Who raised it, not necessarily who owns it - the transcript
                    # rarely says. Labelled honestly in the UI.
                    "raised_by": speaker,
                    "deadline": _find_deadline(lowered),
                    "status": "pending",
                    "priority": "high" if any(u in lowered for u in URGENCY_CUES) else "medium",
                    "start_time": start_time,
                })

        return {"tasks": tasks, "decisions": decisions}


ai_task_extractor = AITaskExtractor()

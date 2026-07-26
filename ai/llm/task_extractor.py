import re
from typing import List, Dict, Any

class AITaskExtractor:
    def __init__(self):
        pass

    def extract_tasks_and_decisions(self, transcripts: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Extracts action items, assigned owners, deadlines, and key decisions from transcript segments
        """
        tasks = []
        decisions = []

        # Action phrases regex patterns
        action_patterns = [
            r"(?:will|should|need to|must|assigned to|responsible for|take care of)\s+(.+)",
            r"([A-Z][a-z]+)\s+to\s+(.+)"
        ]

        for seg in transcripts:
            text = seg.get("text", "")
            speaker = seg.get("speaker_name", "Team Member")

            # Check for decisions
            if any(k in text.lower() for kk in ["decided", "agreed", "consensus", "finalized"] for k in [kk]):
                decisions.append({
                    "id": f"dec_{len(decisions) + 1}",
                    "decision": text,
                    "proposed_by": speaker
                })

            # Check for tasks
            if any(k in text.lower() for kk in ["will", "need to", "task", "action item", "todo", "update", "implement"] for k in [kk]):
                deadline = "End of Week"
                if "friday" in text.lower():
                    deadline = "Friday 5 PM"
                elif "tomorrow" in text.lower():
                    deadline = "Tomorrow"

                tasks.append({
                    "id": f"task_{len(tasks) + 1}",
                    "title": text,
                    "assignee": speaker,
                    "deadline": deadline,
                    "status": "pending",
                    "priority": "high" if "urgent" in text.lower() or "must" in text.lower() else "medium"
                })

        return {"tasks": tasks, "decisions": decisions}

ai_task_extractor = AITaskExtractor()

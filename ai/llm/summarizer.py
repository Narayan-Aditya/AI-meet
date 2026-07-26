import json
import os
import urllib.request
import urllib.error
from typing import Dict, Any, List

# docker-compose reaches Ollama at http://ollama:11434, not localhost, so the
# host has to come from the environment or the container can never reach it.
DEFAULT_OLLAMA_URL = os.environ.get("OLLAMA_HOST", "http://localhost:11434")

class LocalLLMSummarizer:
    def __init__(self, ollama_url: str = DEFAULT_OLLAMA_URL, model: str = "qwen2.5:3b"):
        self.ollama_url = ollama_url
        self.model = model
        # Which engine produced the last summary: "llm" when Ollama answered,
        # "fallback" when it was the offline NLP path. The UI reports this rather
        # than claiming a model that may never have run.
        self.last_source = "fallback"

    def generate_summary(self, title: str, transcripts: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Generates structured executive summaries using Ollama Qwen 2.5 3B or intelligent NLP fallback
        """
        dialogue = "\n".join([f"{t['speaker_name']}: {t['text']}" for t in transcripts])

        prompt = f"""
You are an expert AI meeting assistant for an Indian enterprise. Analyze the following meeting transcript:

Title: {title}
Transcript:
{dialogue}

Return a valid JSON object with the following fields:
- executive_summary: A 2-3 sentence overview of the discussion.
- key_highlights: List of 3-5 bullet points of main discussion points.
- sentiment: "positive", "neutral", or "constructive".
- language_mix: "English", "Hinglish", or "Multilingual".
"""

        try:
            req = urllib.request.Request(
                f"{self.ollama_url}/api/generate",
                data=json.dumps({
                    "model": self.model,
                    "prompt": prompt,
                    "stream": False,
                    "format": "json"
                }).encode("utf-8"),
                headers={"Content-Type": "application/json"}
            )
            with urllib.request.urlopen(req, timeout=10) as response:
                result = json.loads(response.read().decode("utf-8"))
                response_text = result.get("response", "{}")
                parsed = json.loads(response_text)
                self.last_source = "llm"
                return parsed
        except Exception as e:
            print(f"Ollama local service unavailable ({e}), utilizing local NLP summarization engine")
            self.last_source = "fallback"
            return self._fallback_summary(title, transcripts)

    def _fallback_summary(self, title: str, transcripts: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not transcripts:
            return {
                "executive_summary": f"Meeting record for '{title}'. No transcripts recorded.",
                "key_highlights": [],
                "sentiment": "neutral",
                "language_mix": "English"
            }

        speaker_names = list(set(t.get('speaker_name', 'Unknown') for t in transcripts))
        total_lines = len(transcripts)

        return {
            "executive_summary": f"Meeting '{title}' recorded {total_lines} dialogue segment(s) with participants: {', '.join(speaker_names)}.",
            "key_highlights": [
                f"Recorded {total_lines} audio dialogue segment(s).",
                f"Identified speaker(s): {', '.join(speaker_names)}."
            ],
            "sentiment": "neutral",
            "language_mix": "English"
        }

llm_summarizer = LocalLLMSummarizer()

"""
Retrieval over stored meeting transcripts.

Ranking is real: cosine similarity when sentence-transformers is installed,
lexical overlap otherwise. Whichever ran is reported back as `retrieval` so the
UI can say what it actually did rather than claiming embeddings it never
computed.

Nothing here writes an answer out of thin air. If a local LLM is reachable the
answer is generated strictly from the retrieved excerpts; if not, the excerpts
are returned on their own and the caller presents them. An unsourced sentence
about what a meeting "confirmed" is worse than no answer at all.
"""

import json
import os
import re
import urllib.request
from typing import Any, Dict, List, Optional

import numpy as np

# Matches ai/llm/summarizer.py: in docker-compose Ollama is at http://ollama:11434.
DEFAULT_OLLAMA_URL = os.environ.get("OLLAMA_HOST", "http://localhost:11434")

# Words too common to signal relevance, in both English and romanized Hindi.
STOPWORDS = {
    "the", "a", "an", "is", "are", "was", "were", "be", "been", "am",
    "and", "or", "but", "if", "of", "to", "in", "on", "at", "for", "with",
    "what", "when", "where", "who", "how", "why", "which", "did", "do", "does",
    "we", "i", "you", "he", "she", "it", "they", "this", "that", "these", "those",
    "about", "from", "by", "as", "our", "my", "your", "their", "me", "us",
    "hai", "tha", "thi", "ka", "ki", "ke", "ko", "se", "mein",
    "aur", "ya", "ye", "vo", "hum", "aap", "kya", "kaun", "kab", "kahan",
    "par", "bhi", "toh", "na", "nahi", "haan", "kar", "karo",
}

MIN_KEYWORD_LENGTH = 3


def _tokenize(text: str) -> set:
    tokens = re.findall(r"[a-z0-9]+", (text or "").lower())
    return {t for t in tokens if len(t) >= MIN_KEYWORD_LENGTH and t not in STOPWORDS}


class VectorSemanticSearch:
    def __init__(self, ollama_url: str = DEFAULT_OLLAMA_URL, model: str = "qwen2.5:3b"):
        self.model = None
        self.ollama_url = ollama_url
        self.llm_model = model
        self._init_model()

    def _init_model(self):
        try:
            from sentence_transformers import SentenceTransformer
            self.model = SentenceTransformer("all-MiniLM-L6-v2")
            print("sentence-transformers all-MiniLM-L6-v2 loaded successfully")
        except Exception as e:
            print(f"Vector search using lexical overlap ranking: {e}")
            self.model = None

    # --- retrieval -------------------------------------------------------

    def _rank_by_embeddings(self, question: str, transcripts: List[Dict[str, Any]]) -> List[tuple]:
        texts = [t.get("text", "") for t in transcripts]
        vectors = self.model.encode([question] + texts, normalize_embeddings=True)
        question_vec, segment_vecs = vectors[0], np.array(vectors[1:])
        # Vectors are normalized, so the dot product is the cosine similarity.
        scores = segment_vecs @ question_vec
        return [(seg, float(score)) for seg, score in zip(transcripts, scores)]

    def _rank_by_keywords(self, question: str, transcripts: List[Dict[str, Any]]) -> List[tuple]:
        query_tokens = _tokenize(question)
        if not query_tokens:
            return []

        ranked = []
        for seg in transcripts:
            seg_tokens = _tokenize(seg.get("text", ""))
            if not seg_tokens:
                continue
            overlap = query_tokens & seg_tokens
            if not overlap:
                continue
            # How much of the question this line covers, damped by line length so
            # a long rambling segment cannot outrank a short exact one.
            coverage = len(overlap) / len(query_tokens)
            density = len(overlap) / (len(seg_tokens) ** 0.5)
            ranked.append((seg, float(coverage * 0.7 + min(density, 1.0) * 0.3)))
        return ranked

    def search(
        self,
        question: str,
        transcripts: List[Dict[str, Any]],
        top_k: int = 5,
        min_score: float = 0.15,
    ) -> Dict[str, Any]:
        """Rank transcript segments against the question. Scores are computed, not assumed."""
        if not question or not question.strip() or not transcripts:
            return {"results": [], "retrieval": "embeddings" if self.model else "keyword"}

        if self.model is not None:
            ranked = self._rank_by_embeddings(question, transcripts)
            retrieval = "embeddings"
        else:
            ranked = self._rank_by_keywords(question, transcripts)
            retrieval = "keyword"

        ranked = [(seg, score) for seg, score in ranked if score >= min_score]
        ranked.sort(key=lambda pair: pair[1], reverse=True)

        results = [
            {
                "meeting_id": seg.get("meeting_id"),
                "meeting_title": seg.get("meeting_title", "Untitled meeting"),
                "speaker": seg.get("speaker_name", "Speaker"),
                "start_time": seg.get("start_time", 0.0),
                "text": seg.get("text", ""),
                "relevance_score": round(score, 3),
            }
            for seg, score in ranked[:top_k]
        ]
        return {"results": results, "retrieval": retrieval}

    # --- answering -------------------------------------------------------

    def _generate_grounded_answer(
        self, question: str, sources: List[Dict[str, Any]]
    ) -> Optional[str]:
        """
        Ask the local LLM to answer using only the retrieved excerpts. Returns
        None when the model is unreachable, so the caller shows the excerpts
        alone instead of inventing prose.
        """
        context = "\n".join(
            f"[{s['meeting_title']}] {s['speaker']}: {s['text']}" for s in sources
        )
        prompt = (
            "Answer the question using ONLY the meeting excerpts below. "
            "If they do not contain the answer, say so plainly. "
            "Do not add facts that are not in the excerpts.\n\n"
            f"Excerpts:\n{context}\n\nQuestion: {question}\nAnswer:"
        )
        try:
            req = urllib.request.Request(
                f"{self.ollama_url}/api/generate",
                data=json.dumps({
                    "model": self.llm_model,
                    "prompt": prompt,
                    "stream": False,
                }).encode("utf-8"),
                headers={"Content-Type": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=20) as response:
                result = json.loads(response.read().decode("utf-8"))
                return (result.get("response") or "").strip() or None
        except Exception as e:
            print(f"Grounded answer unavailable ({e}); returning excerpts only")
            return None

    def ask_ai_about_meetings(
        self, user_question: str, transcripts: List[Dict[str, Any]], top_k: int = 5
    ) -> Dict[str, Any]:
        if not user_question or not user_question.strip():
            return {
                "question": user_question,
                "answer": None,
                "sources": [],
                "retrieval": "embeddings" if self.model else "keyword",
                "answer_source": "none",
            }

        found = self.search(user_question, transcripts, top_k=top_k)
        sources = found["results"]

        if not sources:
            return {
                "question": user_question,
                "answer": None,
                "sources": [],
                "retrieval": found["retrieval"],
                "answer_source": "none",
            }

        answer = self._generate_grounded_answer(user_question, sources)
        return {
            "question": user_question,
            "answer": answer,
            "sources": sources,
            "retrieval": found["retrieval"],
            "answer_source": "llm" if answer else "excerpts",
        }


vector_search_engine = VectorSemanticSearch()

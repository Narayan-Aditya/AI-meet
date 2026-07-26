import unittest
import os
import json
import tempfile
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from database.database import Base
from database import crud
from shared.schemas import UserCreate, TeamCreate, MeetingCreate, TranscriptSegmentSchema
from exports.exporter import MeetingExporter
from ai.llm.summarizer import LocalLLMSummarizer
from ai.llm.task_extractor import AITaskExtractor
from ai.embeddings.vector_search import VectorSemanticSearch
from ai.vad.silero import SileroVADProcessor
from ai.processing.deepfilternet import DeepFilterNetProcessor

from ai.whisper.transcriber import FasterWhisperTranscriber
from ai.whisper.hinglish import to_hinglish, is_valid_transcript


class TestSemanticRetrieval(unittest.TestCase):
    """Ask AI must only ever return lines that are actually in the transcripts."""

    SEGMENTS = [
        {"meeting_id": "m1", "meeting_title": "Sprint Planning", "speaker_name": "Aditya",
         "start_time": 12.0, "text": "Hum kal tak API ka response time fix karenge"},
        {"meeting_id": "m1", "meeting_title": "Sprint Planning", "speaker_name": "Priya",
         "start_time": 40.0, "text": "Humne decide kiya ki Postgres pe migrate karenge"},
        {"meeting_id": "m2", "meeting_title": "Ops Sync", "speaker_name": "Rahul",
         "start_time": 55.0, "text": "I will send the deployment report by Friday"},
        {"meeting_id": "m2", "meeting_title": "Ops Sync", "speaker_name": "Aditya",
         "start_time": 70.0, "text": "Mausam accha hai chai peene chalte hain"},
    ]

    def setUp(self):
        self.engine = VectorSemanticSearch()

    def test_finds_the_relevant_segment(self):
        found = self.engine.search("what did we decide about Postgres?", self.SEGMENTS)
        self.assertGreaterEqual(len(found["results"]), 1)
        self.assertIn("Postgres", found["results"][0]["text"])

    def test_unrelated_question_returns_nothing_rather_than_a_guess(self):
        result = self.engine.ask_ai_about_meetings("pizza toppings", self.SEGMENTS)
        self.assertEqual(result["sources"], [])
        self.assertIsNone(result["answer"])
        self.assertEqual(result["answer_source"], "none")

    def test_sources_are_real_segments_only(self):
        result = self.engine.ask_ai_about_meetings("deployment report", self.SEGMENTS)
        stored = {s["text"] for s in self.SEGMENTS}
        for source in result["sources"]:
            self.assertIn(source["text"], stored)

    def test_scores_reflect_relevance(self):
        # The old implementation hardcoded relevance_score 0.92 on every hit, so
        # ranking was meaningless. A fuller match must now outrank a weaker one.
        found = self.engine.search("Postgres migrate karenge", self.SEGMENTS)
        results = found["results"]
        self.assertGreaterEqual(len(results), 2)

        # "Postgres migrate karenge" matches all three terms; the API line shares
        # only "karenge".
        best, weaker = results[0], results[1]
        self.assertIn("Postgres", best["text"])
        self.assertGreater(best["relevance_score"], weaker["relevance_score"])

    def test_reports_which_ranking_ran(self):
        found = self.engine.search("Postgres", self.SEGMENTS)
        self.assertIn(found["retrieval"], ("embeddings", "keyword"))

    def test_empty_question_is_handled(self):
        result = self.engine.ask_ai_about_meetings("   ", self.SEGMENTS)
        self.assertEqual(result["sources"], [])
        self.assertEqual(result["answer_source"], "none")


class TestTaskExtraction(unittest.TestCase):
    """Transcripts are Hinglish, so extraction must work on romanized Hindi too."""

    def setUp(self):
        self.extractor = AITaskExtractor()

    def test_extracts_hinglish_and_english_tasks(self):
        result = self.extractor.extract_tasks_and_decisions([
            {"speaker_name": "Aditya", "text": "Hum kal tak API fix karenge", "start_time": 1.0},
            {"speaker_name": "Rahul", "text": "I will send the report by Friday", "start_time": 2.0},
        ])
        titles = [t["title"] for t in result["tasks"]]
        self.assertEqual(len(titles), 2)
        self.assertEqual(result["tasks"][0]["deadline"], "Tomorrow")   # "kal"
        self.assertEqual(result["tasks"][1]["deadline"], "Friday")

    def test_hindi_obligation_forms_are_tasks(self):
        # "...na hoga / ...na hai" is productive, so it must match by suffix.
        result = self.extractor.extract_tasks_and_decisions([
            {"speaker_name": "Priya", "text": "Ye turant dekhna hoga", "start_time": 1.0},
            {"speaker_name": "Priya", "text": "Report bhejna hai", "start_time": 2.0},
        ])
        self.assertEqual(len(result["tasks"]), 2)
        # "turant" is an urgency cue
        self.assertEqual(result["tasks"][0]["priority"], "high")

    def test_no_deadline_is_invented(self):
        # The old version defaulted every task to "End of Week", inventing a
        # commitment nobody made.
        result = self.extractor.extract_tasks_and_decisions([
            {"speaker_name": "Aditya", "text": "We need to refactor the parser", "start_time": 1.0},
        ])
        self.assertIsNone(result["tasks"][0]["deadline"])

    def test_decisions_are_not_also_tasks(self):
        result = self.extractor.extract_tasks_and_decisions([
            {"speaker_name": "Priya", "text": "Humne decide kiya ki migrate karenge", "start_time": 1.0},
        ])
        self.assertEqual(len(result["decisions"]), 1)
        self.assertEqual(result["tasks"], [])

    def test_small_talk_is_ignored_and_duplicates_collapse(self):
        result = self.extractor.extract_tasks_and_decisions([
            {"speaker_name": "Aditya", "text": "Mausam accha hai", "start_time": 1.0},
            {"speaker_name": "Aditya", "text": "Chai peene chalte hain", "start_time": 2.0},
            {"speaker_name": "Aditya", "text": "Report bhejna hai", "start_time": 3.0},
            {"speaker_name": "Rahul", "text": "Report bhejna hai", "start_time": 4.0},
        ])
        self.assertEqual(len(result["tasks"]), 1)


class TestHinglishNormalization(unittest.TestCase):
    """The live transcript must read as Roman Hinglish for Hindi, English or mixed speech."""

    def test_hindi_is_romanized(self):
        self.assertEqual(to_hinglish('आज की मीटिंग स्टार्ट करते हैं'), 'Aaj ki meeting start karte hain')
        self.assertEqual(to_hinglish('मुझे लगता है'), 'Mujhe lagta hai')

    def test_english_passes_through_untouched(self):
        text = 'We will deploy the server tomorrow'
        self.assertEqual(to_hinglish(text), text)

    def test_code_mixed_keeps_english_words(self):
        self.assertEqual(to_hinglish('प्रोजेक्ट का status क्या है'), 'Project ka status kya hai')

    def test_no_devanagari_ever_reaches_output(self):
        for sentence in [
            'ये बहुत बड़ा issue है',
            'हमें कल तक ये काम खत्म करना चाहिए',
            'ठीक है भाई, अभी देखो',
            'मेरा नाम आदित्य है',
        ]:
            out = to_hinglish(sentence)
            leaked = [c for c in out if 'ऀ' <= c <= 'ॿ']
            self.assertEqual(leaked, [], f"Devanagari leaked into {out!r}")

    def test_decomposed_nukta_is_composed(self):
        # ड + combining nukta should behave like the precomposed ड़
        decomposed = 'ब' + 'ड' + '़' + 'ा'
        self.assertEqual(to_hinglish(decomposed), 'Bada')

    def test_english_words_keep_their_casing_when_code_mixed(self):
        # The transliterator lowercases what it romanizes; Latin words must be
        # left alone so "I" and acronyms survive.
        self.assertEqual(to_hinglish('API का response time slow है'), 'API ka response time slow hai')
        self.assertIn(' I ', to_hinglish('मेरा नाम है and I lead the team'))

    def test_conjunct_semivowel_keeps_inherent_vowel(self):
        # त्य closes with a semivowel -> "satya", not "saty"
        self.assertEqual(to_hinglish('सत्य'), 'Satya')
        # ...but a conjunct closing on a stop still drops it
        self.assertEqual(to_hinglish('वक्त'), 'Vakt')

    def test_idempotent_on_already_romanized_text(self):
        once = to_hinglish('आज की मीटिंग')
        self.assertEqual(to_hinglish(once), once)

    def test_rejects_hallucinations_and_foreign_scripts(self):
        self.assertFalse(is_valid_transcript(''))
        self.assertFalse(is_valid_transcript('   '))
        self.assertFalse(is_valid_transcript('Thank you.'))
        self.assertFalse(is_valid_transcript('subtitles by'))
        self.assertFalse(is_valid_transcript('这是中文'))
        self.assertTrue(is_valid_transcript('Aaj ki meeting start karte hain'))

class TestSabhAIBackend(unittest.TestCase):
    def setUp(self):
        # Create an in-memory SQLite database for testing
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(bind=self.engine)
        TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        self.db = TestingSessionLocal()

    def tearDown(self):
        self.db.close()

    def test_database_crud(self):
        # Test User creation
        user = crud.create_user(self.db, UserCreate(email="test@sabhai.in", full_name="Test User", password="securepassword123"))
        self.assertIsNotNone(user.id)
        self.assertEqual(user.email, "test@sabhai.in")

        # Test Team creation
        team = crud.create_team(self.db, TeamCreate(name="Engineering", description="Core AI team"))
        self.assertIsNotNone(team.id)

        teams = crud.get_teams(self.db)
        self.assertGreaterEqual(len(teams), 1)

        # Test Meeting creation
        meeting = crud.create_meeting(self.db, MeetingCreate(title="Sprint Planning", team_id=team.id))
        self.assertIsNotNone(meeting.id)

        meetings = crud.get_meetings_by_team(self.db, team.id)
        self.assertEqual(len(meetings), 1)

        # Test Transcript Segment addition
        segment = crud.add_transcript_segment(
            self.db,
            TranscriptSegmentSchema(
                id="seg_1",
                meeting_id=meeting.id,
                speaker_id="spk_1",
                speaker_name="Aditya",
                start_time=0.0,
                end_time=5.0,
                text="Namaste, welcome to the SabhAI architecture review.",
                confidence=0.95
            )
        )
        self.assertEqual(segment.id, "seg_1")

        # Test Full Text Search
        search_results = crud.search_transcripts(self.db, "architecture")
        self.assertEqual(len(search_results), 1)
        self.assertEqual(search_results[0].speaker_name, "Aditya")

    def test_meeting_lifecycle_and_transcript_persistence(self):
        team = crud.create_team(self.db, TeamCreate(name="Ops", description="ops team"))
        meeting = crud.create_meeting(self.db, MeetingCreate(title="Daily Standup", team_id=team.id))

        # Meetings open as "live" because they are created when recording starts.
        self.assertEqual(meeting.status, "live")
        self.assertEqual(crud.count_transcripts(self.db, meeting.id), 0)

        # Segments arrive out of order; reading them back must be ordered by time.
        for seg_id, start, end, text in [
            ("seg_b", 5.0, 8.0, "Kal deploy karenge"),
            ("seg_a", 0.0, 4.0, "Aaj ki meeting start karte hain"),
        ]:
            crud.add_transcript_segment(self.db, TranscriptSegmentSchema(
                id=seg_id, meeting_id=meeting.id, speaker_id="spk_1",
                speaker_name="Aditya", start_time=start, end_time=end,
                text=text, confidence=0.95,
            ))

        stored = crud.get_transcripts_by_meeting(self.db, meeting.id)
        self.assertEqual([s.id for s in stored], ["seg_a", "seg_b"])
        self.assertEqual(crud.count_transcripts(self.db, meeting.id), 2)

        finalized = crud.finalize_meeting(self.db, meeting.id, duration_seconds=42.5)
        self.assertEqual(finalized.status, "completed")
        self.assertEqual(finalized.duration_seconds, 42.5)

        # Transcripts belong to their own meeting only.
        other = crud.create_meeting(self.db, MeetingCreate(title="Retro", team_id=team.id))
        self.assertEqual(crud.get_transcripts_by_meeting(self.db, other.id), [])

    def test_sync_state_tracking(self):
        team = crud.create_team(self.db, TeamCreate(name="Sync", description="cloud"))
        meeting = crud.create_meeting(self.db, MeetingCreate(title="Cloud Test", team_id=team.id))

        # Still recording, so not a sync candidate: a partial upload would have
        # to be reconciled once the rest of the transcript arrives.
        self.assertEqual(crud.get_unsynced_meetings(self.db), [])

        crud.finalize_meeting(self.db, meeting.id, duration_seconds=30.0)
        pending = crud.get_unsynced_meetings(self.db)
        self.assertEqual([m.id for m in pending], [meeting.id])

        # Marking synced takes it out of the retry queue.
        synced = crud.mark_meeting_synced(self.db, meeting.id)
        self.assertIsNotNone(synced.synced_at)
        self.assertEqual(crud.get_unsynced_meetings(self.db), [])

    def test_unsynced_meeting_stays_pending_until_marked(self):
        # A failed upload must leave the meeting queued, never silently dropped.
        team = crud.create_team(self.db, TeamCreate(name="Offline", description="no net"))
        for title in ("First", "Second"):
            m = crud.create_meeting(self.db, MeetingCreate(title=title, team_id=team.id))
            crud.finalize_meeting(self.db, m.id, duration_seconds=5.0)

        self.assertEqual(len(crud.get_unsynced_meetings(self.db)), 2)
        # Only one upload succeeds; the other must still be pending.
        first = crud.get_unsynced_meetings(self.db)[0]
        crud.mark_meeting_synced(self.db, first.id)
        still_pending = crud.get_unsynced_meetings(self.db)
        self.assertEqual(len(still_pending), 1)
        self.assertNotEqual(still_pending[0].id, first.id)

    def test_mark_synced_missing_meeting_returns_none(self):
        self.assertIsNone(crud.mark_meeting_synced(self.db, "mtg_nope"))

    def test_finalize_missing_meeting_returns_none(self):
        self.assertIsNone(crud.finalize_meeting(self.db, "mtg_does_not_exist", 10.0))

    def test_exporter(self):
        exporter = MeetingExporter(export_dir=tempfile.gettempdir())
        meeting = {"id": "mtg_123", "title": "AI Design Sync", "team_id": "team_1", "created_at": "2026-07-26", "duration_seconds": 300}
        segments = [{"id": "s1", "speaker_name": "Rajesh", "start_time": 0.0, "end_time": 4.0, "text": "We are deploying local Whisper.", "confidence": 0.98}]

        md_path = exporter.export_to_markdown(meeting, segments)
        self.assertTrue(os.path.exists(md_path))
        with open(md_path, 'r', encoding='utf-8') as f:
            content = f.read()
            self.assertIn("AI Design Sync", content)
            self.assertIn("Rajesh", content)

        json_path = exporter.export_to_json(meeting, segments)
        self.assertTrue(os.path.exists(json_path))

        txt_path = exporter.export_to_txt(meeting, segments)
        self.assertTrue(os.path.exists(txt_path))

    def test_ai_fallback_engines(self):
        # Test Local LLM Fallback Summarizer
        summarizer = LocalLLMSummarizer()
        summary = summarizer._fallback_summary("Quarterly Review", [{"speaker_name": "Priya", "text": "Q3 targets met."}])
        self.assertIn("Quarterly Review", summary["executive_summary"])

        # Test Task Extractor
        task_extractor = AITaskExtractor()
        extracted = task_extractor.extract_tasks_and_decisions([{"speaker_name": "Aditya", "text": "We need to deploy the server by tomorrow."}])
        self.assertGreaterEqual(len(extracted["tasks"]), 1)
        # "raised_by", not "assignee": the transcript says who spoke, not who owns it.
        self.assertIn("raised_by", extracted["tasks"][0])

        # Test Vector Search Fallback
        vector_search = VectorSemanticSearch()
        results = vector_search.ask_ai_about_meetings("deploy", [{"meeting_title": "Ops Sync", "speaker_name": "Amit", "text": "We will deploy tomorrow", "start_time": 10.0}])
        self.assertGreaterEqual(len(results["sources"]), 1)

        # Test Silero VAD Processor Fallback
        vad = SileroVADProcessor()
        is_speech, conf = vad.is_speech(b'\x00' * 3200)
        self.assertIsInstance(is_speech, bool)

        # Test DeepFilterNet Processor Fallback
        df = DeepFilterNetProcessor()
        audio_out = df.enhance_audio(b'\x00' * 3200)
        self.assertEqual(len(audio_out), 3200)

        # Test Whisper Transcriber Live Chunk
        transcriber = FasterWhisperTranscriber()
        segments = transcriber.transcribe_audio_chunk(b'\x00' * 32000, start_time_offset=0.0)
        self.assertIsInstance(segments, list)

if __name__ == "__main__":
    unittest.main()



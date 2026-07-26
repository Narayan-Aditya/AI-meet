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
        self.assertIn("assignee", extracted["tasks"][0])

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

if __name__ == "__main__":
    unittest.main()

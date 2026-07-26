import asyncio
import json
import os
import re
import time
import uuid

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from database.database import Base, SessionLocal, engine, ensure_schema, get_db
from database import crud
from shared.schemas import (
    AskRequest, UserCreate, TeamCreate, MeetingCreate, MeetingFinalize, SearchQuery,
    ExportRequest, TranscriptSegmentSchema
)
from websocket.handler import ws_manager
from ai.vad.silero import silero_vad
from ai.processing.deepfilternet import deepfilter_processor
from ai.whisper.transcriber import whisper_transcriber
from ai.llm.summarizer import llm_summarizer
from ai.llm.task_extractor import ai_task_extractor
from ai.embeddings.vector_search import vector_search_engine
from exports.exporter import exporter

# Initialize SQLite tables, then patch up databases created by older builds
Base.metadata.create_all(bind=engine)
ensure_schema()

app = FastAPI(
    title="SabhAI API Engine",
    description="Open-Source Local AI Meeting & Transcription Platform for Indian Enterprises",
    version="1.0.0"
)

# This backend runs on the user's own machine and serves the desktop app only.
# "*" with allow_credentials meant any page the user visited could call these
# endpoints and read their meeting transcripts off localhost.
ALLOWED_ORIGINS = [
    "http://localhost:3000",      # vite dev server
    "http://127.0.0.1:3000",
    "tauri://localhost",          # packaged Tauri app
    "https://tauri.localhost",    # packaged Tauri app on Windows
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("SABHAI_ALLOWED_ORIGINS", "").split(",")
    if os.environ.get("SABHAI_ALLOWED_ORIGINS")
    else ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)

@app.get("/")
def read_root():
    return {
        "status": "online",
        "app": "SabhAI AI Collaboration Platform",
        "version": "1.0.0",
        "engine": "Silero VAD + DeepFilterNet + faster-whisper + pyannote.audio"
    }

# --- Teams & Auth REST APIs ---

@app.get("/api/teams")
def get_teams(db: Session = Depends(get_db)):
    return crud.get_teams(db)

@app.post("/api/teams")
def create_team(team: TeamCreate, db: Session = Depends(get_db)):
    return crud.create_team(db, team)

# --- Meetings & Search REST APIs ---

def _serialize_meeting(meeting, transcript_count: int):
    return {
        "id": meeting.id,
        "title": meeting.title,
        "team_id": meeting.team_id,
        "created_at": meeting.created_at,
        "duration_seconds": meeting.duration_seconds,
        "status": meeting.status,
        "audio_filepath": meeting.audio_filepath,
        "synced_at": meeting.synced_at,
        "transcript_count": transcript_count,
    }

@app.get("/api/meetings/{team_id}")
def get_meetings(team_id: str, db: Session = Depends(get_db)):
    meetings = crud.get_meetings_by_team(db, team_id)
    return [_serialize_meeting(m, crud.count_transcripts(db, m.id)) for m in meetings]

@app.post("/api/meetings")
def create_meeting(meeting: MeetingCreate, db: Session = Depends(get_db)):
    created = crud.create_meeting(db, meeting)
    return _serialize_meeting(created, 0)

def _transcripts_as_dicts(db: Session, meeting_id: str):
    return [
        {
            "speaker_name": t.speaker_name,
            "text": t.text,
            "start_time": t.start_time,
            "end_time": t.end_time,
        }
        for t in crud.get_transcripts_by_meeting(db, meeting_id)
    ]

# These are deliberately sync `def` endpoints: FastAPI runs them in a threadpool,
# so the Ollama call inside the summarizer cannot block the event loop (and with
# it the live audio WebSocket) while it waits.

@app.get("/api/meetings/{meeting_id}/summary")
def get_meeting_summary(meeting_id: str, db: Session = Depends(get_db)):
    meeting = crud.get_meeting(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    segments = _transcripts_as_dicts(db, meeting_id)
    summary = llm_summarizer.generate_summary(meeting.title, segments)
    # Report whether this came from the local LLM or the offline fallback rather
    # than letting the UI claim "Qwen 2.5" regardless.
    summary["source"] = "llm" if llm_summarizer.last_source == "llm" else "fallback"
    summary["segment_count"] = len(segments)
    return summary

@app.get("/api/meetings/{meeting_id}/tasks")
def get_meeting_tasks(meeting_id: str, db: Session = Depends(get_db)):
    meeting = crud.get_meeting(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return ai_task_extractor.extract_tasks_and_decisions(_transcripts_as_dicts(db, meeting_id))

@app.post("/api/ask")
def ask_about_meetings(req: AskRequest, db: Session = Depends(get_db)):
    """
    Retrieval over stored transcripts. Answers are grounded in the excerpts that
    were actually retrieved - if nothing matches, this says so rather than
    producing prose with invented citations.
    """
    segments = crud.get_all_transcripts_with_meeting(db, req.team_id)
    return vector_search_engine.ask_ai_about_meetings(req.query, segments)

@app.get("/api/sync/pending")
def get_pending_sync(db: Session = Depends(get_db)):
    """Finished meetings still waiting to be uploaded to Supabase."""
    meetings = crud.get_unsynced_meetings(db)
    return [_serialize_meeting(m, crud.count_transcripts(db, m.id)) for m in meetings]

@app.post("/api/sync/{meeting_id}/complete")
def mark_synced(meeting_id: str, db: Session = Depends(get_db)):
    """Called by the client once Supabase has accepted the meeting."""
    meeting = crud.mark_meeting_synced(db, meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return _serialize_meeting(meeting, crud.count_transcripts(db, meeting_id))

@app.get("/api/meetings/{meeting_id}/transcripts")
def get_meeting_transcripts(meeting_id: str, db: Session = Depends(get_db)):
    return crud.get_transcripts_by_meeting(db, meeting_id)

@app.post("/api/meetings/{meeting_id}/finalize")
def finalize_meeting(meeting_id: str, body: MeetingFinalize, db: Session = Depends(get_db)):
    meeting = crud.finalize_meeting(db, meeting_id, body.duration_seconds)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return _serialize_meeting(meeting, crud.count_transcripts(db, meeting_id))

@app.post("/api/search")
def search_meetings(search: SearchQuery, db: Session = Depends(get_db)):
    results = crud.search_transcripts(db, search.query)
    return {"query": search.query, "results": results}

# --- Export REST Endpoint ---

@app.post("/api/export")
def export_meeting(req: ExportRequest, db: Session = Depends(get_db)):
    meeting = crud.get_meeting(db, req.meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    meeting_dict = {
        "id": meeting.id,
        "title": meeting.title,
        "team_id": meeting.team_id,
        "created_at": meeting.created_at,
        "duration_seconds": meeting.duration_seconds
    }

    segments = [
        {
            "id": t.id,
            "speaker_name": t.speaker_name,
            "start_time": t.start_time,
            "end_time": t.end_time,
            "text": t.text,
            "confidence": t.confidence
        }
        for t in meeting.transcripts
    ]

    # Exports carry the same derived insights the app shows on screen, so a
    # shared file is not missing what the reader saw in the UI.
    insight_segments = _transcripts_as_dicts(db, req.meeting_id)
    summary = llm_summarizer.generate_summary(meeting.title, insight_segments)
    tasks = ai_task_extractor.extract_tasks_and_decisions(insight_segments)

    if req.format == "md":
        path = exporter.export_to_markdown(meeting_dict, segments, summary, tasks)
    elif req.format == "json":
        path = exporter.export_to_json(meeting_dict, segments, summary, tasks)
    else:
        path = exporter.export_to_txt(meeting_dict, segments, summary, tasks)

    # Name the download after the meeting rather than its internal id.
    safe_title = re.sub(r"[^\w\-]+", "_", meeting.title).strip("_") or meeting.id
    extension = os.path.splitext(path)[1]
    return FileResponse(path, filename=f"{safe_title}{extension}")

# --- Live Audio Streaming ---

SAMPLE_RATE = 16000
BYTES_PER_SECOND = SAMPLE_RATE * 2  # 16-bit mono

# An utterance is flushed to Whisper on a natural pause rather than on a fixed
# timer. Whole phrases transcribe far more accurately than arbitrary 1-second
# slices, which cut words in half and lose the sentence context Whisper needs to
# resolve code-mixed Hindi/English.
#
# These are the main latency knobs. Text cannot appear before the speaker pauses
# for SILENCE_CHUNKS_TO_FLUSH chunks, and a speaker who never pauses waits
# MAX_UTTERANCE_SECONDS. Lowering either shows text sooner at the cost of cutting
# mid-sentence, which hurts accuracy on code-mixed speech.
MIN_UTTERANCE_SECONDS = 1.0
MAX_UTTERANCE_SECONDS = 6.0
SILENCE_CHUNKS_TO_FLUSH = 2  # ~0.5s pause at the client's 4096-sample chunks

DEFAULT_SPEAKER = "Speaker"


def _persist_segment(segment_id: str, meeting_id: str, speaker: str, seg: dict):
    """
    Write one transcript segment. Runs in a worker thread with its own session -
    a SQLAlchemy Session is not safe to share across threads.
    """
    db = SessionLocal()
    try:
        crud.add_transcript_segment(db, TranscriptSegmentSchema(
            id=segment_id,
            meeting_id=meeting_id,
            speaker_id="spk_1",
            speaker_name=speaker,
            start_time=seg["start_time"],
            end_time=seg["end_time"],
            text=seg["text"],
            confidence=seg["confidence"],
        ))
    except Exception as e:
        print(f"Failed to persist segment {segment_id}: {e}")
    finally:
        db.close()


@app.websocket("/ws/audio")
async def websocket_audio_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)

    audio_buffer = bytearray()
    stream_seconds = 0.0     # total audio received, i.e. position in the meeting
    utterance_start = 0.0    # meeting position where the current utterance began
    speech_seconds = 0.0     # speech in the buffer, excluding trailing silence
    silent_chunks = 0
    speaker_name = DEFAULT_SPEAKER
    # Set by the client handshake. Until a real meeting id arrives, segments are
    # broadcast to the UI but not written to the database - there is nothing valid
    # to attach them to.
    meeting_id = None

    # Whisper is a blocking CPU call of roughly half a second. Running it inline
    # would stop this socket being read for that whole time, so incoming audio
    # backs up and every utterance lands further behind the speaker than the last.
    # The receive loop only enqueues; a worker transcribes off the event loop.
    utterances: asyncio.Queue = asyncio.Queue()

    def flush_utterance():
        """Hand the buffered utterance to the transcription worker."""
        nonlocal audio_buffer, speech_seconds

        pcm_chunk = bytes(audio_buffer)
        audio_buffer = bytearray()
        speech_seconds = 0.0
        if pcm_chunk:
            utterances.put_nowait((pcm_chunk, utterance_start, speaker_name, meeting_id))

    async def transcription_worker():
        while True:
            pcm_chunk, start_offset, speaker, target_meeting = await utterances.get()
            try:
                # Text arrives already romanized and hallucination-filtered.
                segments = await asyncio.to_thread(
                    whisper_transcriber.transcribe_audio_chunk,
                    pcm_chunk,
                    start_offset
                )
                for seg in segments:
                    segment_id = f"seg_{uuid.uuid4().hex[:12]}"

                    if target_meeting:
                        await asyncio.to_thread(
                            _persist_segment, segment_id, target_meeting, speaker, seg
                        )

                    await ws_manager.broadcast_event("TRANSCRIPT", {
                        "id": segment_id,
                        "meetingId": target_meeting or "live_meeting",
                        "speakerId": "spk_1",
                        "speakerName": speaker,
                        "startTime": seg["start_time"],
                        "endTime": seg["end_time"],
                        "text": seg["text"],
                        "confidence": seg["confidence"],
                    })
            except Exception as e:
                print(f"Transcription error: {e}")
            finally:
                utterances.task_done()

    worker = asyncio.create_task(transcription_worker())

    try:
        while True:
            message = await websocket.receive()

            if message.get("type") == "websocket.disconnect":
                break

            # Optional text handshake carrying who is speaking.
            if message.get("text") is not None:
                try:
                    payload = json.loads(message["text"])
                    if payload.get("speakerName"):
                        speaker_name = payload["speakerName"]
                    if payload.get("meetingId"):
                        meeting_id = payload["meetingId"]
                except (ValueError, TypeError):
                    pass
                continue

            data = message.get("bytes")
            if not data:
                continue

            chunk_seconds = len(data) / BYTES_PER_SECOND
            stream_seconds += chunk_seconds

            cleaned_audio = deepfilter_processor.enhance_audio(data)
            is_speech, confidence = silero_vad.is_speech(cleaned_audio)

            await ws_manager.broadcast_event("VAD_EVENT", {
                "is_speech": is_speech,
                "confidence": confidence
            })

            if is_speech:
                if not audio_buffer:
                    # This chunk opens the utterance, so it starts where the chunk did.
                    utterance_start = round(stream_seconds - chunk_seconds, 2)
                audio_buffer.extend(cleaned_audio)
                speech_seconds += chunk_seconds
                silent_chunks = 0

                # Long monologue with no pause - flush so the feed keeps moving.
                if speech_seconds >= MAX_UTTERANCE_SECONDS:
                    flush_utterance()
                continue

            silent_chunks += 1
            if not audio_buffer:
                continue

            # Keep a little trailing silence: Whisper clips the final word without it.
            audio_buffer.extend(cleaned_audio)

            if silent_chunks >= SILENCE_CHUNKS_TO_FLUSH:
                if speech_seconds >= MIN_UTTERANCE_SECONDS:
                    flush_utterance()
                else:
                    # Too short to be speech - a cough, a door, a VAD blip.
                    audio_buffer = bytearray()
                    speech_seconds = 0.0
                silent_chunks = 0

    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f"WebSocket error: {e}")
    finally:
        worker.cancel()
        ws_manager.disconnect(websocket)

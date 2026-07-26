import os
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from database.database import Base, engine, get_db
from database import crud
from shared.schemas import UserCreate, TeamCreate, MeetingCreate, SearchQuery, ExportRequest
from websocket.handler import ws_manager
from ai.vad.silero import silero_vad
from ai.processing.deepfilternet import deepfilter_processor
from ai.whisper.transcriber import whisper_transcriber
from ai.diarization.speaker_id import pyannote_diarizer
from exports.exporter import exporter

# Initialize SQLite tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="SabhAI API Engine",
    description="Open-Source Local AI Meeting & Transcription Platform for Indian Enterprises",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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

@app.get("/api/meetings/{team_id}")
def get_meetings(team_id: str, db: Session = Depends(get_db)):
    return crud.get_meetings_by_team(db, team_id)

@app.post("/api/meetings")
def create_meeting(meeting: MeetingCreate, db: Session = Depends(get_db)):
    return crud.create_meeting(db, meeting)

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

    if req.format == "md":
        path = exporter.export_to_markdown(meeting_dict, segments)
    elif req.format == "json":
        path = exporter.export_to_json(meeting_dict, segments)
    else:
        path = exporter.export_to_txt(meeting_dict, segments)

    return FileResponse(path, filename=os.path.basename(path))

# --- WebSocket Audio Streaming Endpoint ---

@app.websocket("/ws/audio")
async def websocket_audio_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            # Receive PCM binary chunk from desktop frontend
            data = await websocket.receive_bytes()
            
            # Step 1: DeepFilterNet Noise Removal
            cleaned_audio = deepfilter_processor.enhance_audio(data)

            # Step 2: Silero VAD
            is_speech, confidence = silero_vad.is_speech(cleaned_audio)
            
            # Emit VAD event
            await ws_manager.broadcast_event("VAD_EVENT", {"is_speech": is_speech, "confidence": confidence})

    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        print(f"WebSocket error: {e}")
        ws_manager.disconnect(websocket)

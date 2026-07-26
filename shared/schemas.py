from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class UserBase(BaseModel):
    email: str
    full_name: str
    avatar_url: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: str
    created_at: str

class TeamBase(BaseModel):
    name: str
    description: Optional[str] = None

class TeamCreate(TeamBase):
    pass

class TeamResponse(TeamBase):
    id: str
    member_count: int
    created_at: str

class SpeakerProfile(BaseModel):
    id: str
    name: str
    color: str
    sample_count: int = 0

class TranscriptSegmentSchema(BaseModel):
    id: str
    meeting_id: str
    speaker_id: str
    speaker_name: str
    start_time: float
    end_time: float
    text: str
    confidence: float

class MeetingBase(BaseModel):
    title: str
    team_id: str
    language: str = "en-IN"

class MeetingCreate(MeetingBase):
    pass

class MeetingResponse(MeetingBase):
    id: str
    title: str
    team_id: str
    created_at: str
    duration_seconds: float
    status: str  # "live", "processing", "completed"
    audio_filepath: Optional[str] = None
    transcript_count: int = 0

class AskRequest(BaseModel):
    query: str
    team_id: Optional[str] = None

class MeetingFinalize(BaseModel):
    duration_seconds: float

class SearchQuery(BaseModel):
    query: str
    team_id: Optional[str] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None

class ExportRequest(BaseModel):
    meeting_id: str
    format: str  # "md", "json", "txt", "pdf"

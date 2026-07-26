from sqlalchemy import Column, String, Float, Integer, ForeignKey, Text, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from database.database import Base

class UserModel(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    full_name = Column(String)
    avatar_url = Column(String, nullable=True)
    created_at = Column(String, default=lambda: datetime.utcnow().isoformat())

class TeamModel(Base):
    __tablename__ = "teams"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, index=True)
    description = Column(String, nullable=True)
    member_count = Column(Integer, default=1)
    created_at = Column(String, default=lambda: datetime.utcnow().isoformat())

class MeetingModel(Base):
    __tablename__ = "meetings"

    id = Column(String, primary_key=True, index=True)
    title = Column(String, index=True)
    team_id = Column(String, ForeignKey("teams.id"))
    created_at = Column(String, default=lambda: datetime.utcnow().isoformat())
    duration_seconds = Column(Float, default=0.0)
    status = Column(String, default="completed")
    audio_filepath = Column(String, nullable=True)
    # Set once the meeting has been pushed to Supabase. NULL means it is still
    # local-only, so it will be retried on the next sync pass.
    synced_at = Column(String, nullable=True)

    transcripts = relationship("TranscriptModel", back_populates="meeting", cascade="all, delete-orphan")

class TranscriptModel(Base):
    __tablename__ = "transcripts"

    id = Column(String, primary_key=True, index=True)
    meeting_id = Column(String, ForeignKey("meetings.id"), index=True)
    speaker_id = Column(String)
    speaker_name = Column(String)
    start_time = Column(Float)
    end_time = Column(Float)
    text = Column(Text, index=True)
    confidence = Column(Float, default=0.95)

    meeting = relationship("MeetingModel", back_populates="transcripts")

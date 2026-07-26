from sqlalchemy.orm import Session
from sqlalchemy import or_
from database.models import UserModel, TeamModel, MeetingModel, TranscriptModel
from shared.schemas import UserCreate, TeamCreate, MeetingCreate, TranscriptSegmentSchema
from datetime import datetime
import uuid

def create_user(db: Session, user: UserCreate):
    db_user = UserModel(
        id=f"usr_{uuid.uuid4().hex[:8]}",
        email=user.email,
        full_name=user.full_name,
        avatar_url=user.avatar_url,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def create_team(db: Session, team: TeamCreate):
    db_team = TeamModel(
        id=f"team_{uuid.uuid4().hex[:8]}",
        name=team.name,
        description=team.description,
    )
    db.add(db_team)
    db.commit()
    db.refresh(db_team)
    return db_team

def get_teams(db: Session):
    return db.query(TeamModel).all()

def create_meeting(db: Session, meeting: MeetingCreate):
    db_meeting = MeetingModel(
        id=f"mtg_{uuid.uuid4().hex[:8]}",
        title=meeting.title,
        team_id=meeting.team_id,
        duration_seconds=0.0,
        # Meetings are created when recording starts, so they open as "live" and
        # are moved to "completed" by finalize_meeting when the user stops.
        status="live"
    )
    db.add(db_meeting)
    db.commit()
    db.refresh(db_meeting)
    return db_meeting

def get_meetings_by_team(db: Session, team_id: str):
    return db.query(MeetingModel).filter(MeetingModel.team_id == team_id).all()

def get_meeting(db: Session, meeting_id: str):
    return db.query(MeetingModel).filter(MeetingModel.id == meeting_id).first()

def add_transcript_segment(db: Session, seg: TranscriptSegmentSchema):
    db_seg = TranscriptModel(
        id=seg.id,
        meeting_id=seg.meeting_id,
        speaker_id=seg.speaker_id,
        speaker_name=seg.speaker_name,
        start_time=seg.start_time,
        end_time=seg.end_time,
        text=seg.text,
        confidence=seg.confidence
    )
    db.add(db_seg)
    db.commit()
    db.refresh(db_seg)
    return db_seg

def get_transcripts_by_meeting(db: Session, meeting_id: str):
    """Transcript segments for a meeting, in playback order."""
    return (
        db.query(TranscriptModel)
        .filter(TranscriptModel.meeting_id == meeting_id)
        .order_by(TranscriptModel.start_time)
        .all()
    )


def finalize_meeting(db: Session, meeting_id: str, duration_seconds: float):
    """Close out a recording: record its real duration and mark it completed."""
    meeting = get_meeting(db, meeting_id)
    if not meeting:
        return None
    meeting.duration_seconds = duration_seconds
    meeting.status = "completed"
    db.commit()
    db.refresh(meeting)
    return meeting


def get_all_transcripts_with_meeting(db: Session, team_id: str = None):
    """
    Every stored segment joined to the meeting it came from, so search results
    can cite which meeting a line was said in.
    """
    query = db.query(TranscriptModel, MeetingModel).join(
        MeetingModel, TranscriptModel.meeting_id == MeetingModel.id
    )
    if team_id:
        query = query.filter(MeetingModel.team_id == team_id)

    return [
        {
            "meeting_id": meeting.id,
            "meeting_title": meeting.title,
            "speaker_name": transcript.speaker_name,
            "start_time": transcript.start_time,
            "text": transcript.text,
        }
        for transcript, meeting in query.all()
    ]


def get_unsynced_meetings(db: Session):
    """
    Completed meetings that have not reached Supabase yet.

    Anything still recording is skipped - it is not finished, and a partial
    upload would have to be reconciled later.
    """
    return (
        db.query(MeetingModel)
        .filter(MeetingModel.synced_at.is_(None), MeetingModel.status == "completed")
        .all()
    )


def mark_meeting_synced(db: Session, meeting_id: str, synced_at: str = None):
    meeting = get_meeting(db, meeting_id)
    if not meeting:
        return None
    meeting.synced_at = synced_at or datetime.utcnow().isoformat()
    db.commit()
    db.refresh(meeting)
    return meeting


def count_transcripts(db: Session, meeting_id: str) -> int:
    return db.query(TranscriptModel).filter(TranscriptModel.meeting_id == meeting_id).count()


def search_transcripts(db: Session, query: str):
    """
    Full-text SQLite search across transcript text and meeting titles
    """
    search_pattern = f"%{query}%"
    return db.query(TranscriptModel).filter(
        or_(
            TranscriptModel.text.like(search_pattern),
            TranscriptModel.speaker_name.like(search_pattern)
        )
    ).all()

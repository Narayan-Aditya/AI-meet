import {
  AskAnswer,
  ExportFormat,
  Meeting,
  MeetingSummary,
  MeetingTasks,
  Team,
  TranscriptSegment,
} from '../../../shared/types';

// Same host as the audio WebSocket in websocket/client.ts.
const API_BASE = 'http://localhost:8000';

/**
 * The backend speaks snake_case (SQLAlchemy models) while the UI types are
 * camelCase, so every response is mapped here rather than leaking snake_case
 * field names into components.
 */

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!response.ok) {
    throw new Error(`${init?.method || 'GET'} ${path} failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

function toTeam(row: any): Team {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    memberCount: row.member_count ?? 1,
    createdAt: (row.created_at ?? '').split('T')[0],
  };
}

function toMeeting(row: any): Meeting {
  return {
    id: row.id,
    title: row.title,
    teamId: row.team_id,
    createdAt: (row.created_at ?? '').split('T')[0],
    durationSeconds: row.duration_seconds ?? 0,
    status: row.status ?? 'completed',
    audioFilepath: row.audio_filepath ?? undefined,
    syncedAt: row.synced_at ?? undefined,
    transcriptCount: row.transcript_count ?? 0,
  };
}

function toSegment(row: any): TranscriptSegment {
  return {
    id: row.id,
    meetingId: row.meeting_id,
    speakerId: row.speaker_id,
    speakerName: row.speaker_name,
    startTime: row.start_time,
    endTime: row.end_time,
    text: row.text,
    confidence: row.confidence,
  };
}

export const api = {
  async listTeams(): Promise<Team[]> {
    const rows = await request<any[]>('/api/teams');
    return rows.map(toTeam);
  },

  async createTeam(name: string, description?: string): Promise<Team> {
    const row = await request<any>('/api/teams', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
    return toTeam(row);
  },

  async listMeetings(teamId: string): Promise<Meeting[]> {
    const rows = await request<any[]>(`/api/meetings/${teamId}`);
    return rows.map(toMeeting);
  },

  /** Called when recording starts; the meeting opens with status "live". */
  async createMeeting(title: string, teamId: string): Promise<Meeting> {
    const row = await request<any>('/api/meetings', {
      method: 'POST',
      body: JSON.stringify({ title, team_id: teamId }),
    });
    return toMeeting(row);
  },

  /** Called when recording stops; records the duration and marks it completed. */
  async finalizeMeeting(meetingId: string, durationSeconds: number): Promise<Meeting> {
    const row = await request<any>(`/api/meetings/${meetingId}/finalize`, {
      method: 'POST',
      body: JSON.stringify({ duration_seconds: durationSeconds }),
    });
    return toMeeting(row);
  },

  /**
   * Renders the meeting through the backend exporter, so md/json/txt all come
   * from one implementation instead of being rebuilt in the browser.
   */
  async exportMeeting(meetingId: string, format: ExportFormat): Promise<Blob> {
    const response = await fetch(`${API_BASE}/api/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ meeting_id: meetingId, format }),
    });
    if (!response.ok) {
      throw new Error(`Export failed: ${response.status}`);
    }
    return response.blob();
  },

  /** Retrieval over stored transcripts. Sources are real rows, not examples. */
  async ask(query: string, teamId?: string): Promise<AskAnswer> {
    const row = await request<any>('/api/ask', {
      method: 'POST',
      body: JSON.stringify({ query, team_id: teamId ?? null }),
    });
    return {
      question: row.question,
      answer: row.answer ?? null,
      answerSource: row.answer_source ?? 'none',
      retrieval: row.retrieval === 'embeddings' ? 'embeddings' : 'keyword',
      sources: (row.sources ?? []).map((s: any) => ({
        meetingId: s.meeting_id,
        meetingTitle: s.meeting_title,
        speaker: s.speaker,
        startTime: s.start_time ?? 0,
        text: s.text,
        relevanceScore: s.relevance_score ?? 0,
      })),
    };
  },

  async getSummary(meetingId: string): Promise<MeetingSummary> {
    const row = await request<any>(`/api/meetings/${meetingId}/summary`);
    return {
      executiveSummary: row.executive_summary ?? '',
      keyHighlights: row.key_highlights ?? [],
      sentiment: row.sentiment ?? 'neutral',
      languageMix: row.language_mix ?? 'Hinglish',
      source: row.source === 'llm' ? 'llm' : 'fallback',
      segmentCount: row.segment_count ?? 0,
    };
  },

  async getTasks(meetingId: string): Promise<MeetingTasks> {
    const row = await request<any>(`/api/meetings/${meetingId}/tasks`);
    return {
      tasks: (row.tasks ?? []).map((t: any) => ({
        id: t.id,
        title: t.title,
        raisedBy: t.raised_by,
        deadline: t.deadline ?? null,
        status: t.status,
        priority: t.priority,
        startTime: t.start_time ?? 0,
      })),
      decisions: (row.decisions ?? []).map((d: any) => ({
        id: d.id,
        decision: d.decision,
        proposedBy: d.proposed_by,
        startTime: d.start_time ?? 0,
      })),
    };
  },

  /** Finished meetings that have not been uploaded to Supabase yet. */
  async listPendingSync(): Promise<Meeting[]> {
    const rows = await request<any[]>('/api/sync/pending');
    return rows.map(toMeeting);
  },

  /** Records that Supabase has accepted a meeting, so it stops being retried. */
  async markSynced(meetingId: string): Promise<Meeting> {
    const row = await request<any>(`/api/sync/${meetingId}/complete`, { method: 'POST' });
    return toMeeting(row);
  },

  async listTranscripts(meetingId: string): Promise<TranscriptSegment[]> {
    const rows = await request<any[]>(`/api/meetings/${meetingId}/transcripts`);
    return rows.map(toSegment);
  },

  async searchTranscripts(query: string): Promise<TranscriptSegment[]> {
    const body = await request<{ results: any[] }>('/api/search', {
      method: 'POST',
      body: JSON.stringify({ query }),
    });
    return (body.results || []).map(toSegment);
  },
};

export interface User {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
}

export interface Team {
  id: string;
  name: string;
  description?: string;
  memberCount: number;
  createdAt: string;
}

export interface Speaker {
  id: string;
  name: string;
  color: string;
  sampleCount: number;
}

export interface TranscriptSegment {
  id: string;
  meetingId: string;
  speakerId: string;
  speakerName: string;
  startTime: number; // seconds
  endTime: number; // seconds
  text: string;
  confidence: number;
}

export interface Meeting {
  id: string;
  title: string;
  teamId: string;
  createdAt: string;
  durationSeconds: number;
  status: 'live' | 'processing' | 'completed';
  audioFilepath?: string;
  /** Set once the meeting has been uploaded to Supabase; undefined means local-only. */
  syncedAt?: string;
  transcriptCount: number;
}

export interface MeetingSummary {
  executiveSummary: string;
  keyHighlights: string[];
  sentiment: string;
  languageMix: string;
  /** "llm" when Ollama produced this, "fallback" when the offline path did. */
  source: 'llm' | 'fallback';
  segmentCount: number;
}

export interface ActionItem {
  id: string;
  title: string;
  /** Who raised it. The transcript rarely states an owner, so this is not an assignee. */
  raisedBy: string;
  /** Only set when a deadline was actually spoken. */
  deadline: string | null;
  status: string;
  priority: string;
  startTime: number;
}

export interface Decision {
  id: string;
  decision: string;
  proposedBy: string;
  startTime: number;
}

export interface MeetingTasks {
  tasks: ActionItem[];
  decisions: Decision[];
}

export interface AudioDevice {
  deviceId: string;
  label: string;
  isDefault: boolean;
}

export type ExportFormat = 'md' | 'json' | 'txt' | 'pdf';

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
  transcriptCount: number;
}

export interface AudioDevice {
  deviceId: string;
  label: string;
  isDefault: boolean;
}

export type ExportFormat = 'md' | 'json' | 'txt' | 'pdf';

import { supabase } from './supabase';
import { api } from './api';
import { Meeting } from '../../../shared/types';

/**
 * Cloud sync: SQLite is the live path, Supabase is the durable copy.
 *
 * Nothing is uploaded while a meeting is recording - writing partial transcripts
 * over the network on every utterance would put the network in the hot path and
 * leave half-meetings in the cloud to reconcile. Instead the meeting is finalized
 * locally first, then pushed here as one complete unit.
 *
 * Uploads go through supabase-js with the signed-in user's JWT, so RLS decides
 * what may be written. That is why no service key exists anywhere in this app.
 *
 * A meeting is only marked synced in SQLite after Supabase accepts it, so a
 * failed or offline upload simply stays pending and is retried on next launch.
 */

export interface SyncResult {
  synced: number;
  failed: number;
  skipped: boolean;
  reason?: string;
}

/** Uploads one meeting and its transcript. Returns false if it could not be stored. */
export async function pushMeeting(meeting: Meeting): Promise<boolean> {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) return false;

  try {
    const segments = await api.listTranscripts(meeting.id);

    // The team row must exist first - meetings reference it. Local teams are
    // created offline, so the cloud may not have seen this one yet.
    if (meeting.teamId) {
      const teams = await api.listTeams();
      const team = teams.find((t) => t.id === meeting.teamId);
      if (team) {
        const { error } = await supabase.from('teams').upsert({
          id: team.id,
          owner_id: userId,
          name: team.name,
          description: team.description ?? null,
          member_count: team.memberCount,
        });
        if (error) throw error;
      }
    }

    const { error: meetingError } = await supabase.from('meetings').upsert({
      id: meeting.id,
      owner_id: userId,
      team_id: meeting.teamId || null,
      title: meeting.title,
      duration_seconds: meeting.durationSeconds,
      status: meeting.status,
      synced_at: new Date().toISOString(),
    });
    if (meetingError) throw meetingError;

    if (segments.length > 0) {
      // Upsert keyed on the SQLite segment id, so a retry after a partial
      // failure replaces rows instead of duplicating the transcript.
      const { error: segmentError } = await supabase.from('transcripts').upsert(
        segments.map((s) => ({
          id: s.id,
          owner_id: userId,
          meeting_id: meeting.id,
          speaker_id: s.speakerId,
          speaker_name: s.speakerName,
          start_time: s.startTime,
          end_time: s.endTime,
          text: s.text,
          confidence: s.confidence,
        }))
      );
      if (segmentError) throw segmentError;
    }

    // Only now is it safe to stop retrying this meeting.
    await api.markSynced(meeting.id);
    return true;
  } catch (err) {
    console.warn(`Cloud sync failed for meeting ${meeting.id}:`, err);
    return false;
  }
}

/**
 * Pushes every finished meeting that has not reached Supabase yet.
 * Safe to call on startup and after each recording.
 */
export async function syncPendingMeetings(): Promise<SyncResult> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session?.user) {
    return { synced: 0, failed: 0, skipped: true, reason: 'Not signed in' };
  }

  let pending: Meeting[];
  try {
    pending = await api.listPendingSync();
  } catch {
    return { synced: 0, failed: 0, skipped: true, reason: 'Backend unreachable' };
  }

  let synced = 0;
  let failed = 0;
  for (const meeting of pending) {
    if (await pushMeeting(meeting)) synced += 1;
    else failed += 1;
  }
  return { synced, failed, skipped: false };
}

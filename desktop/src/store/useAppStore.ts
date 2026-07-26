import { create } from 'zustand';
import { User, Team, Meeting, TranscriptSegment, AudioDevice } from '../../../shared/types';

interface AppState {
  // Theme State
  theme: 'dark' | 'light';
  toggleTheme: () => void;

  // Auth state
  currentUser: User | null;
  isAuthenticated: boolean;
  setCurrentUser: (user: User | null) => void;
  logout: () => void;

  // Teams state
  teams: Team[];
  selectedTeam: Team | null;
  setTeams: (teams: Team[]) => void;
  setSelectedTeam: (team: Team | null) => void;
  addTeam: (team: Team) => void;

  // Active View navigation
  activeTab: 'meetings' | 'live' | 'chat' | 'ask_ai' | 'search' | 'settings';
  setActiveTab: (tab: 'meetings' | 'live' | 'chat' | 'ask_ai' | 'search' | 'settings') => void;

  // Audio & Live state
  audioDevices: AudioDevice[];
  selectedAudioDevice: string;
  setAudioDevices: (devices: AudioDevice[]) => void;
  setSelectedAudioDevice: (deviceId: string) => void;
  isRecording: boolean;
  setIsRecording: (recording: boolean) => void;
  audioLevel: number;
  setAudioLevel: (level: number) => void;
  vadActive: boolean;
  setVadActive: (active: boolean) => void;

  // Live Meeting & Transcripts
  activeMeeting: Meeting | null;
  setActiveMeeting: (meeting: Meeting | null) => void;
  liveTranscripts: TranscriptSegment[];
  addLiveTranscript: (segment: TranscriptSegment) => void;
  updateLiveTranscript: (id: string, text: string) => void;
  clearLiveTranscripts: () => void;

  // Meetings History & Search
  meetings: Meeting[];
  setMeetings: (meetings: Meeting[]) => void;
  addMeeting: (meeting: Meeting) => void;
  selectedMeetingDetail: Meeting | null;
  setSelectedMeetingDetail: (meeting: Meeting | null) => void;
  meetingTranscripts: TranscriptSegment[];
  setMeetingTranscripts: (transcripts: TranscriptSegment[]) => void;
}

export const useAppStore = create<AppState>((set) => ({
  theme: 'dark',
  toggleTheme: () => set((state) => {
    const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    return { theme: nextTheme };
  }),

  currentUser: null,
  isAuthenticated: false,
  setCurrentUser: (user) => set({ currentUser: user, isAuthenticated: !!user }),
  logout: () => set({ currentUser: null, isAuthenticated: false }),

  teams: [],
  selectedTeam: null,
  setTeams: (teams) => set({ teams }),
  setSelectedTeam: (team) => set({ selectedTeam: team }),
  addTeam: (team) => set((state) => ({ teams: [...state.teams, team], selectedTeam: team })),

  activeTab: 'meetings',
  setActiveTab: (tab) => set({ activeTab: tab }),

  audioDevices: [],
  selectedAudioDevice: 'default',
  setAudioDevices: (devices) => set({ audioDevices: devices }),
  setSelectedAudioDevice: (deviceId) => set({ selectedAudioDevice: deviceId }),
  isRecording: false,
  setIsRecording: (isRecording) => set({ isRecording }),
  audioLevel: 0,
  setAudioLevel: (audioLevel) => set({ audioLevel }),
  vadActive: false,
  setVadActive: (vadActive) => set({ vadActive }),

  activeMeeting: null,
  setActiveMeeting: (meeting) => set({ activeMeeting: meeting }),
  liveTranscripts: [],
  addLiveTranscript: (segment) =>
    set((state) => ({ liveTranscripts: [...state.liveTranscripts, segment] })),
  updateLiveTranscript: (id, text) =>
    set((state) => ({
      liveTranscripts: state.liveTranscripts.map((t) =>
        t.id === id ? { ...t, text } : t
      ),
    })),
  clearLiveTranscripts: () => set({ liveTranscripts: [] }),

  meetings: [],
  setMeetings: (meetings) => set({ meetings }),
  addMeeting: (meeting) => set((state) => ({ meetings: [meeting, ...state.meetings] })),
  selectedMeetingDetail: null,
  setSelectedMeetingDetail: (meeting) => set({ selectedMeetingDetail: meeting }),
  meetingTranscripts: [],
  setMeetingTranscripts: (transcripts) => set({ meetingTranscripts: transcripts }),
}));

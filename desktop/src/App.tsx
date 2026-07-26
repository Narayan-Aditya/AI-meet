import React, { useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { TeamModal } from './components/TeamModal';
import { useAppStore } from './store/useAppStore';
import { initSupabaseAuth } from './lib/supabase';
import { api } from './lib/api';
import { syncPendingMeetings } from './lib/cloudSync';
import { AudioDeviceSelector } from './components/AudioDeviceSelector';
import { LiveRecorder } from './components/LiveRecorder';
import { MeetingDetailView } from './components/MeetingDetailView';
import { MeetingsListView } from './components/MeetingsListView';
import { TeamWorkspaceView } from './components/TeamWorkspaceView';
import { SemanticAskAIView } from './components/SemanticAskAIView';

export function App() {
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const { activeTab, setTeams, setSelectedTeam } = useAppStore();

  useEffect(() => {
    // Initialize Supabase auth listener to sync Google account
    initSupabaseAuth();

    // Retry anything recorded while offline or signed out. Uploads need a
    // session, so this is a no-op until the user has signed in.
    syncPendingMeetings()
      .then((result) => {
        if (result.synced > 0) {
          console.info(`Uploaded ${result.synced} pending meeting(s) to the cloud`);
        }
      })
      .catch(() => console.warn('Cloud sync retry failed'));

    // Load workspaces from the backend so previous sessions are still there
    // after a reload. Meetings hang off whichever team is selected here.
    api
      .listTeams()
      .then((teams) => {
        setTeams(teams);
        if (teams.length > 0) setSelectedTeam(teams[0]);
      })
      .catch(() => {
        // Backend down - the UI stays usable, the workspace picker is just empty.
        console.warn('Could not load workspaces from the backend');
      });
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <Sidebar onOpenTeamModal={() => setIsTeamModalOpen(true)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto p-6 bg-slate-50 dark:bg-slate-950/40">
          {activeTab === 'meetings' && <MeetingsListView />}
          {activeTab === 'live' && <LiveRecorder />}
          {activeTab === 'chat' && <TeamWorkspaceView />}
          {activeTab === 'ask_ai' && <SemanticAskAIView />}
          {activeTab === 'search' && <MeetingsListView searchMode />}
          {activeTab === 'settings' && <AudioDeviceSelector />}
        </main>
      </div>

      {/* Workspace Creation Modal */}
      <TeamModal isOpen={isTeamModalOpen} onClose={() => setIsTeamModalOpen(false)} />
    </div>
  );
}

export default App;

import React, { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { AuthModal } from './components/AuthModal';
import { TeamModal } from './components/TeamModal';
import { useAppStore } from './store/useAppStore';
import { AudioDeviceSelector } from './components/AudioDeviceSelector';
import { LiveRecorder } from './components/LiveRecorder';
import { MeetingDetailView } from './components/MeetingDetailView';
import { MeetingsListView } from './components/MeetingsListView';
import { TeamWorkspaceView } from './components/TeamWorkspaceView';
import { SemanticAskAIView } from './components/SemanticAskAIView';

export function App() {
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const { activeTab } = useAppStore();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <Sidebar onOpenTeamModal={() => setIsTeamModalOpen(true)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <Header onOpenAuthModal={() => setIsAuthModalOpen(true)} />

        <main className="flex-1 overflow-y-auto p-6 bg-slate-50 dark:bg-slate-950/40">
          {activeTab === 'meetings' && <MeetingsListView />}
          {activeTab === 'live' && <LiveRecorder />}
          {activeTab === 'chat' && <TeamWorkspaceView />}
          {activeTab === 'ask_ai' && <SemanticAskAIView />}
          {activeTab === 'search' && <MeetingsListView searchMode />}
          {activeTab === 'settings' && <AudioDeviceSelector />}
        </main>
      </div>

      {/* Modals */}
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <TeamModal isOpen={isTeamModalOpen} onClose={() => setIsTeamModalOpen(false)} />
    </div>
  );
}

export default App;

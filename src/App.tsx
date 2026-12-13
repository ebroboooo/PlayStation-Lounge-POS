import React, { useState, useEffect } from 'react';
import { usePOS, POSProvider } from './context/POSContext';
import { useRole } from './context/RoleContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { RoomsView } from './components/RoomsView';
import { CounterSalesView } from './components/CounterSalesView';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { ReceiptsView } from './components/ReceiptsView';
import { CustomersView } from './components/CustomersView';
import { AuditLogsView } from './components/AuditLogsView';
import { SettingsView } from './components/SettingsView';
import { RefreshCw } from 'lucide-react';
import { trackScreen } from './utils/errorReport';
import { LoginScreen } from './components/LoginScreen';
import { DemoExpiredScreen } from './components/DemoExpiredScreen';
import { SetupScreen } from './components/SetupScreen';
import { LoginSession, readSession, writeSession } from './services/LoginService';
import { AuthService } from './services/AuthService';
import { isDemoBuild } from './utils/demo';
import { seedDemoData } from './services/DemoSeed';
import { useDemoClock } from './utils/demoClock';

const AppContent: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const { loading, currentShift, initializationError } = usePOS();
  const { role, canAccessAuditLogs, canChangeSettings } = useRole();
  const [activeTab, setActiveTab] = useState<string>('rooms');

  // Tell the error report which screen the cashier was on.
  useEffect(() => {
    trackScreen(activeTab);
  }, [activeTab]);

  // Enforce role-based access security on active view
  useEffect(() => {
    if (activeTab === 'auditLogs' && !canAccessAuditLogs) {
      setActiveTab('rooms');
    }
    if (activeTab === 'settings' && !canChangeSettings) {
      setActiveTab('rooms');
    }
  }, [role, activeTab, canAccessAuditLogs, canChangeSettings]);

  if(initializationError)return <div className="min-h-screen grid place-items-center bg-zinc-950 text-white p-6"><div role="alert" className="max-w-md space-y-3"><h1 className="text-xl font-bold">Database unavailable / قاعدة البيانات غير متاحة</h1><p>{initializationError}</p><p>Do not clear browser data. / لا تحذف بيانات المتصفح.</p><button onClick={()=>window.location.reload()} className="rounded bg-purple-600 p-3">Reload / إعادة التحميل</button></div></div>;
  if (loading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-zinc-950 text-white gap-4">
        <RefreshCw className="h-10 w-10 text-purple-500 animate-spin" />
        <div className="text-center space-y-1">
          <h2 className="text-md font-bold">PLAYSTATION LOUNGE</h2>
          <p className="text-xs text-zinc-500 font-mono">Initializing IndexedDB & Seeding defaults...</p>
        </div>
      </div>
    );
  }

  // Render view corresponding to selected navigation tab
  const renderView = () => {
    switch (activeTab) {
      case 'rooms':
        return <RoomsView />;
      case 'dashboard':
        return <DashboardView />;
      case 'counter':
        return <CounterSalesView />;
      case 'inventory':
        return <InventoryView />;
      case 'receipts':
        return <ReceiptsView />;
      case 'customers':
        return <CustomersView />;
      case 'auditLogs':
        return canAccessAuditLogs ? <AuditLogsView /> : <RoomsView />;
      case 'settings':
        return canChangeSettings ? <SettingsView /> : <RoomsView />;
      default:
        return <RoomsView />;
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col antialiased relative">
      {/* Start-of-day overlay when shift is closed */}
      {!loading && !currentShift?.isOpen && (
        <div className="fixed inset-0 z-20 bg-zinc-950/70 backdrop-blur-[2px] pointer-events-none" aria-hidden="true" />
      )}

      {/* Top Navigation Header */}
      <Header onLogout={onLogout} />

      {/* Workspace Panel */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar Navigation */}
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

        {/* Main Content Area */}
        <main className="flex-1 overflow-hidden relative">
          {renderView()}
        </main>
      </div>
    </div>
  );
};

function App() {
  const { setRole } = useRole();
  const [session, setSession] = useState<LoginSession | null>(() => readSession());
  // null until the first-run check answers, so the login form never flashes before setup.
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const clock = useDemoClock();

  // A fresh install has no password yet: the owner sets one before anything else.
  // The hosted demo skips this and uses its own known login.
  useEffect(() => {
    if (isDemoBuild()) {
      let alive=true;
      if(readSession())seedDemoData().then(()=>{if(alive)setNeedsSetup(false);}).catch(e=>{console.error('Demo recovery',e);if(alive){setSession(null);setNeedsSetup(false);}});
      else setNeedsSetup(false);
      return ()=>{alive=false;};
    }
    let alive = true;
    AuthService.isSetUp('admin')
      .then((done) => { if (alive) setNeedsSetup(!done); })
      .catch(() => { if (alive) setNeedsSetup(false); });
    return () => { alive = false; };
  }, []);

  // The signed-in role is what the whole app reads when it checks permissions.
  useEffect(() => {
    if (session) setRole(session.role);
  }, [session, setRole]);

  // A demo that ran out blocks the whole app, login form included, so logging out
  // and back in with the printed credentials cannot unlock it again.
  if (clock.expired) return <DemoExpiredScreen />;

  if (needsSetup === null) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-zinc-950 text-white">
        <RefreshCw className="h-8 w-8 text-purple-500 animate-spin" />
      </div>
    );
  }

  if (needsSetup) {
    return <SetupScreen onDone={() => setNeedsSetup(false)} />;
  }

  // At the end of the cooldown, do not revive the previous demo session. The
  // visitor starts a fresh timed run by explicitly entering the public demo.
  if (!session || clock.restartRequired) {
    return (
      <LoginScreen
        onLogin={(next) => {
          writeSession(next);
          setSession(next);
        }}
      />
    );
  }

  return (
    <POSProvider>
      <AppContent onLogout={() => setSession(null)} />
    </POSProvider>
  );
}

export default App;

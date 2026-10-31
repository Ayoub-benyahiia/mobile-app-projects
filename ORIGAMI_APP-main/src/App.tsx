import React, { useState, lazy, Suspense, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { BottomNav } from './components/BottomNav';
import { AchievementProvider } from './context/AchievementContext';
import { usePatternStore } from './store/useAppStore';

// Onboarding is eager — it's the first screen for new users, must load instantly
import { Onboarding } from './pages/Onboarding';
import { storage } from './lib/storage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { InstallPrompt } from './components/InstallPrompt';
import { notificationService } from './services/notificationService';
import { isModalHandlingBack } from './hooks/useModalBackHandler';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

// All other pages are lazy-loaded to reduce initial bundle size
const Home = lazy(() => import('./pages/Home').then(m => ({ default: m.Home })));
const Browse = lazy(() => import('./pages/Browse').then(m => ({ default: m.Browse })));
const PatternDetail = lazy(() => import('./pages/PatternDetail').then(m => ({ default: m.PatternDetail })));
const FoldMode = lazy(() => import('./pages/FoldMode').then(m => ({ default: m.FoldMode })));
const Projects = lazy(() => import('./pages/Projects').then(m => ({ default: m.Projects })));
const Settings = lazy(() => import('./pages/Settings').then(m => ({ default: m.Settings })));
const PaperStash = lazy(() => import('./pages/PaperStash').then(m => ({ default: m.PaperStash })));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy').then(m => ({ default: m.PrivacyPolicy })));
const Academy = lazy(() => import('./pages/Academy').then(m => ({ default: m.Academy })));
const LessonPage = lazy(() => import('./pages/LessonPage').then(m => ({ default: m.LessonPage })));
const QuizPage = lazy(() => import('./pages/QuizPage').then(m => ({ default: m.QuizPage })));

const IS_DEV = import.meta.env.DEV;

// Loading fallback — purely token-driven, no hardcoded zinc
function AppLoadingFallback() {
  return (
    <div className="flex-1 flex items-center justify-center w-full h-full min-h-[60vh]">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 rounded-full border-2 border-crease-light border-t-accent animate-spin" />
        <span className="text-[10px] uppercase tracking-widest font-bold text-ink-light">Loading…</span>
      </div>
    </div>
  );
}

interface EBProps { children: React.ReactNode }
interface EBState { hasError: boolean; error: Error | null }

class ErrorBoundary extends React.Component<EBProps, EBState> {
  state: EBState = { hasError: false, error: null };
  static getDerivedStateFromError(error: Error) { return { hasError: true, error }; }
  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) { console.error(error, errorInfo); }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen w-full p-8 text-ink bg-paper-light relative z-[999]">
          <h1 className="text-2xl font-bold text-red-500 mb-4">Something went wrong</h1>
          <pre className="text-xs bg-paper p-4 rounded overflow-auto border border-crease text-left w-full max-w-md text-ink-light">
            {this.state.error?.message}
            {IS_DEV && (
              <>
                {'\n'}
                {this.state.error?.stack}
              </>
            )}
          </pre>
          <button
            className="mt-6 px-6 py-2 bg-accent text-white rounded-lg font-semibold hover:opacity-90 transition-opacity"
            onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}
          >
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const isFoldMode = location.pathname.startsWith('/fold/');
  const fetchPatterns = usePatternStore(state => state.fetchPatterns);

  useEffect(() => {
    fetchPatterns();
  }, [fetchPatterns]);

  // C2: Android hardware back button handling
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listener = CapApp.addListener('backButton', ({ canGoBack }) => {
      // An open modal intercepts the back press itself (useModalBackHandler) —
      // Capacitor fires all listeners, so skip navigation to avoid closing
      // the modal AND navigating at the same time.
      if (isModalHandlingBack()) return;
      if (canGoBack) {
        navigate(-1);
      } else {
        CapApp.minimizeApp();
      }
    });

    return () => { listener.then(h => h.remove()); };
  }, [navigate]);

  const [onboardingState, setOnboardingState] = useState(() => {
    return storage.getItem('oristep:onboarding', { completed: false, level: 'Beginner', interests: [] });
  });

  useEffect(() => {
    if (onboardingState?.completed) {
      // notificationService.initPushNotifications();
    }
  }, [onboardingState?.completed]);

  const handleOnboardingComplete = (data: { completed: boolean; level: string; interests: string[] }, navigateTo?: string) => {
    storage.setItem('oristep:onboarding', data);
    setOnboardingState(data);
    if (navigateTo) {
       navigate(navigateTo);
    } else {
       navigate('/');
    }
  };

  return (
    <div className="pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] h-screen min-h-screen w-full max-w-md mx-auto bg-paper-light relative shadow-2xl overflow-hidden md:rounded-[2.5rem] md:h-[850px] md:my-10 md:min-h-0 border border-crease-light text-ink">
      {IS_DEV && (
        <div className="absolute top-0 right-0 z-[999] p-2">
           <button onClick={() => { localStorage.clear(); window.location.reload(); }} className="bg-red-500 text-white text-[10px] px-2 py-1 rounded shadow-sm opacity-50 hover:opacity-100 transition-opacity">DEV CLEAR</button>
        </div>
      )}
      {!onboardingState?.completed ? (
         <Onboarding onComplete={handleOnboardingComplete} />
      ) : (
        <>
          <div className="h-full overflow-y-auto scrollbar-hide">
            <Suspense fallback={<AppLoadingFallback />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/browse" element={<Browse />} />
                <Route path="/pattern/:slug" element={<PatternDetail />} />
                <Route path="/fold/:slug" element={<FoldMode />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/stash" element={<PaperStash />} />
                <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                <Route path="/academy" element={<Academy />} />
                <Route path="/academy/lesson/:id" element={<LessonPage />} />
                <Route path="/academy/quiz/:id" element={<QuizPage />} />
                <Route path="*" element={<Home />} />
              </Routes>
            </Suspense>
          </div>
          <OfflineIndicator />
          <InstallPrompt />
          {!isFoldMode && <BottomNav />}
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-paper-light flex items-center justify-center transition-colors duration-200">
        <AchievementProvider>
          <Router>
            <AppContent />
          </Router>
        </AchievementProvider>
      </div>
    </ErrorBoundary>
  );
}

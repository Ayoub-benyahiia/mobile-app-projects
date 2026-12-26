import { storage } from '../lib/storage';
import React, { useState, useEffect } from 'react';
import { 
  Moon, Sun, Shield, Info, Mail, RotateCcw,
  Trash2, FileText, CheckCircle2, ChevronRight, X, Timer, Bell, Clock, Copy, Check
} from 'lucide-react';
import { SUPPORT_EMAIL, SUPPORT_MAILTO, copyEmailToClipboard } from '../lib/contactHelpers';
import { notificationService } from '../services/notificationService';
import {  useProgressStore  } from '../store/useAppStore';
import { useAchievements } from '../context/AchievementContext';
import {  usePaperStashStore  } from '../store/useAppStore';
import {  useThemeStore  } from '../store/useAppStore';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { Link } from 'react-router-dom';
import { PrivacyPolicyContent } from '../components/PrivacyPolicyContent';
import { useModalBackHandler } from '../hooks/useModalBackHandler';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-4 pt-2">
    <h2 className="text-sm font-bold tracking-widest uppercase text-ink-light px-2">{title}</h2>
    <div className="bg-paper rounded-[2rem] shadow-sm border border-crease overflow-hidden divide-y divide-crease-light">
      {children}
    </div>
  </div>
);

export function Settings() {
  const data = useProgressStore();
  const { resetAllProgress, resetFavorites, resetAllData, setAutoAdvanceInterval, updateSettings } = data;
  const { resetAchievements } = useAchievements();
  const { resetPaperStash } = usePaperStashStore();
  const { theme, setTheme } = useThemeStore();

  const [onboardingData, setOnboardingData] = useState<{level: string, interests: string[]} | null>(null);
  const [showAbout, setShowAbout] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [emailCopyStatus, setEmailCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  // A1: Handle Android hardware back button for active modals
  useModalBackHandler(showAbout, () => setShowAbout(false));
  useModalBackHandler(showContact, () => setShowContact(false));

  const [resetError, setResetError] = useState('');
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    const saved = storage.getItem<{ completed?: boolean; level?: string; interests?: string[] } | null>('oristep:onboarding', null);
    if (saved?.completed === true) {
      setOnboardingData({
        level: typeof saved.level === 'string' ? saved.level : 'Not set',
        interests: Array.isArray(saved.interests) ? saved.interests.filter(value => typeof value === 'string') : [],
      });
    }
  }, []);

  const resetAndReload = async (reset: () => Promise<void>) => {
    setResetting(true);
    setResetError('');
    try {
      await reset();
      window.location.reload();
    } catch (error) {
      console.error('[Settings] Could not reset saved data', error);
      setResetError('Some saved data could not be removed. Please try again.');
      setResetting(false);
    }
  };

  const handleResetOnboarding = () => {
    if (window.confirm('Are you sure you want to reset your onboarding preferences? You will be guided through setup again next time.')) {
      void resetAndReload(() => storage.removeItem('oristep:onboarding'));
    }
  };

  const confirmReset = (action: string, fn: () => void) => {
    if (window.confirm(`Are you sure you want to ${action}? This action cannot be undone.`)) fn();
  };



  return (
    <div className="pb-32 px-5 pt-12 space-y-10 max-w-md mx-auto min-h-screen text-ink">
      <header className="space-y-4">
        <h1 className="text-3xl font-heading text-ink">Settings</h1>
      </header>
      {resetError && <p role="alert">{resetError}</p>}

      <Section title="Appearance & Experience">
        <div className="p-5 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 rounded-full bg-paper-light flex items-center justify-center text-ink border border-crease-light">
              {theme === 'light' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </div>
            <div>
              <p className="font-bold text-sm text-ink">Theme</p>
              <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Light / Dark</p>
            </div>
          </div>
          <div className="flex bg-paper-light rounded-full p-1 border border-crease-light">
             <button
               onClick={() => setTheme('light')}
               className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-all", theme === 'light' ? "bg-paper shadow-sm text-ink" : "text-ink-light")}
             >
               Light
             </button>
             <button
               onClick={() => setTheme('dark')}
               className={cn("px-4 py-1.5 rounded-full text-xs font-bold transition-all", theme === 'dark' ? "bg-paper shadow-sm text-ink" : "text-ink-light")}
             >
               Dark
             </button>
          </div>
        </div>
        


        {/* Auto-Advance Timer */}
        <div className="p-5 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 rounded-full bg-paper-light flex items-center justify-center text-ink border border-crease-light">
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-sm text-ink">Auto-Advance</p>
              <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Timer per step</p>
            </div>
          </div>
          <div className="flex bg-paper-light rounded-full p-1 border border-crease-light gap-0.5">
            {([0, 15, 30, 45, 60] as const).map((v) => {
              const active = (data.settings?.autoAdvanceInterval ?? 0) === v;
              return (
                <button
                  key={v}
                  onClick={() => setAutoAdvanceInterval(v)}
                  aria-label={v === 0 ? 'Disable auto-advance' : `Set auto-advance to ${v} seconds`}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[10px] font-bold transition-all',
                    active ? 'bg-accent text-paper shadow-sm' : 'text-ink-light hover:text-ink'
                  )}
                >
                  {v === 0 ? 'Off' : v === 60 ? '1m' : `${v}s`}
                </button>
              );
            })}
          </div>
        </div>
      </Section>

      {/* <Section title="Notifications">
          Removed temporarily for debugging
      </Section> */}

      <Section title="Folding Preferences">
        {onboardingData && (
          <>
            <div className="p-5 flex items-center justify-between">
              <div>
                <p className="font-bold text-sm text-ink">Skill Level</p>
                <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">{onboardingData.level}</p>
              </div>
            </div>
            <div className="p-5 flex items-center justify-between">
              <div>
                <p className="font-bold text-sm text-ink">Interests</p>
                <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">
                  {onboardingData.interests.length > 0 ? onboardingData.interests.join(', ') : 'None selected'}
                </p>
              </div>
            </div>
          </>
        )}
        <button 
          disabled={resetting} onClick={handleResetOnboarding}
          className="w-full p-5 flex items-center justify-between hover:bg-paper-light transition-colors text-left"
        >
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 rounded-full bg-paper-light flex items-center justify-center text-ink border border-crease-light">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-sm text-ink">Reset Onboarding</p>
              <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Change preferences</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-ink-light/50" />
        </button>
        <Link to="/stash" className="p-5 flex items-center justify-between hover:bg-paper-light transition-colors">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 rounded-full bg-paper-light flex items-center justify-center text-ink border border-crease-light">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-sm text-ink">Paper Stash</p>
              <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Manage your origami paper</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-ink-light/50" />
        </Link>
      </Section>

      <Section title="Data & Storage">
        <button onClick={() => confirmReset('reset your progress', resetAllProgress)} className="w-full p-5 flex items-center justify-between hover:bg-paper-light transition-colors text-left">
          <div>
            <p className="font-bold text-sm text-ink">Reset Progress</p>
            <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Clear all started projects</p>
          </div>
          <Trash2 className="w-4 h-4 text-ink-light/70" />
        </button>
        <button onClick={() => confirmReset('clear all favorites', resetFavorites)} className="w-full p-5 flex items-center justify-between hover:bg-paper-light transition-colors text-left">
          <div>
            <p className="font-bold text-sm text-ink">Reset Favorites</p>
            <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Remove saved patterns</p>
          </div>
          <Trash2 className="w-4 h-4 text-ink-light/70" />
        </button>
        <button onClick={() => confirmReset('reset your paper stash', resetPaperStash)} className="w-full p-5 flex items-center justify-between hover:bg-paper-light transition-colors text-left">
          <div>
            <p className="font-bold text-sm text-ink">Reset Paper Stash</p>
            <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Clear all saved paper</p>
          </div>
          <Trash2 className="w-4 h-4 text-ink-light/70" />
        </button>
        <button onClick={() => confirmReset('reset your achievements', resetAchievements)} className="w-full p-5 flex items-center justify-between hover:bg-paper-light transition-colors text-left">
           <div>
            <p className="font-bold text-sm text-ink">Reset Achievements</p>
            <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Clear unlocked badges</p>
          </div>
          <Trash2 className="w-4 h-4 text-ink-light/70" />
        </button>
        <button disabled={resetting} onClick={() => confirmReset('delete ALL your data', () => { void resetAndReload(resetAllData); })} className="w-full p-5 flex items-center justify-between hover:bg-red-500/10 transition-colors text-left">
          <div>
            <p className="font-bold text-sm text-red-600">Reset All Local Data</p>
            <p className="text-[10px] uppercase tracking-widest text-red-500/70 font-bold mt-1">Completely clear everything Oristep</p>
          </div>
          <Trash2 className="w-4 h-4 text-red-500/70" />
        </button>
      </Section>

      <Section title="About App">
        <div className="p-5 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 rounded-full bg-ink flex items-center justify-center text-paper-light shadow-sm">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-sm text-ink">Oristep</p>
              <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Version 1.0.1</p>
            </div>
          </div>
        </div>
        <button onClick={() => setShowAbout(true)} className="w-full p-5 flex items-center justify-between hover:bg-paper-light transition-colors text-left group">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 rounded-full bg-paper-light flex items-center justify-center text-ink border border-transparent group-hover:border-crease-light transition-colors">
              <Info className="w-5 h-5" />
            </div>
            <p className="font-bold text-sm text-ink">About Oristep</p>
          </div>
          <ChevronRight className="w-5 h-5 text-ink-light/50" />
        </button>
        <Link to="/privacy-policy" className="w-full p-5 flex items-center justify-between hover:bg-paper-light transition-colors text-left group">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 rounded-full bg-paper-light flex items-center justify-center text-ink border border-transparent group-hover:border-crease-light transition-colors">
              <Shield className="w-5 h-5" />
            </div>
            <p className="font-bold text-sm text-ink">Privacy Policy</p>
          </div>
          <ChevronRight className="w-5 h-5 text-ink-light/50" />
        </Link>
        <button onClick={() => setShowContact(true)} className="w-full p-5 flex items-center justify-between hover:bg-paper-light transition-colors text-left group">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 rounded-full bg-paper-light flex items-center justify-center text-ink border border-transparent group-hover:border-crease-light transition-colors">
              <Mail className="w-5 h-5" />
            </div>
            <p className="font-bold text-sm text-ink">Contact / Feedback</p>
          </div>
          <ChevronRight className="w-5 h-5 text-ink-light/50" />
        </button>
      </Section>
      
      <p className="text-center text-xs text-ink-light/50 font-medium pb-8 mt-12">Crafted with precision</p>

      {/* About Modal */}
      <AnimatePresence>
        {showAbout && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setShowAbout(false)}
            className="fixed inset-0 z-[200] bg-ink/70 backdrop-blur-sm flex items-center justify-center px-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="about-modal-title"
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="w-full max-w-sm max-h-[90vh] overflow-y-auto bg-paper rounded-[2.5rem] p-8 text-center shadow-2xl border border-crease text-ink"
            >
              <div className="w-20 h-20 mx-auto mb-6 rounded-[1.5rem] bg-paper-light text-ink flex items-center justify-center shadow-inner border border-crease-light">
                 <CheckCircle2 className="w-10 h-10" />
              </div>
              <h2 id="about-modal-title" className="text-3xl font-heading mb-3">Oristep</h2>
              <p className="text-ink-light font-medium text-[15px] leading-relaxed mb-6 px-2">
                A mobile-first origami companion powered by Firebase Firestore content with full offline support and local storage.
              </p>
              <p className="text-[10px] uppercase font-bold tracking-widest text-ink/50 mb-8 px-2">Version 1.0.1</p>
              <button type="button" onClick={() => setShowAbout(false)}
                className="w-full py-4 rounded-full bg-ink text-paper-light font-bold tracking-widest uppercase text-xs shadow-md hover:bg-ink-dark active:scale-[0.98] transition-all"
              >Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contact Modal */}
      <AnimatePresence>
        {showContact && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => { setShowContact(false); setEmailCopyStatus('idle'); }}
            className="fixed inset-0 z-[200] bg-ink/70 backdrop-blur-sm flex items-center justify-center px-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="contact-modal-title"
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="w-full max-w-sm max-h-[90vh] overflow-y-auto bg-paper rounded-[2.5rem] p-8 text-center shadow-2xl border border-crease text-ink relative"
            >
              <div className="absolute top-0 left-0 w-full h-32 bg-accent/10 -z-10" />
              <div className="w-20 h-20 mx-auto mb-6 rounded-[1.5rem] bg-paper text-accent flex items-center justify-center shadow-md border border-crease">
                 <Mail className="w-10 h-10" />
              </div>
              <h2 id="contact-modal-title" className="text-2xl font-heading mb-3">Get in Touch</h2>
              <p className="text-ink-light font-medium text-[14px] leading-relaxed mb-6 px-2">
                Have questions, feedback, or need help? We'd love to hear from you.
              </p>
              
              <div className="bg-paper-light border border-crease-light rounded-2xl p-4 mb-6 space-y-3">
                <p className="text-[10px] uppercase font-bold tracking-widest text-ink-light">Email Address</p>
                <a href={SUPPORT_MAILTO} className="block text-[15px] font-bold text-accent break-all hover:underline">
                  {SUPPORT_EMAIL}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    void copyEmailToClipboard(SUPPORT_EMAIL).then(ok => {
                      setEmailCopyStatus(ok ? 'copied' : 'failed');
                    });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-paper border border-crease text-[11px] font-bold uppercase tracking-wider text-ink hover:border-ink/30 active:scale-[0.98] transition-all"
                >
                  {emailCopyStatus === 'copied' ? (
                    <><Check className="w-3.5 h-3.5 text-accent" /> Copied!</>
                  ) : (
                    <><Copy className="w-3.5 h-3.5" /> Copy Email</>
                  )}
                </button>
                {emailCopyStatus === 'failed' && (
                  <p role="status" className="text-[11px] text-ink-light">
                    Clipboard unavailable — tap the email address above to open your mail app.
                  </p>
                )}
              </div>

              <button type="button" onClick={() => { setShowContact(false); setEmailCopyStatus('idle'); }}
                className="w-full py-4 rounded-full bg-ink text-paper-light font-bold tracking-widest uppercase text-xs shadow-md hover:bg-ink-dark active:scale-[0.98] transition-all"
              >Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>


    </div>
  );
}

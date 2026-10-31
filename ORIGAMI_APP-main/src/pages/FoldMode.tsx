import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { X, ChevronLeft, ChevronRight, Check, HelpCircle, Timer, Pause, Play, AlertTriangle, WifiOff } from 'lucide-react';
import { useProgressStore, usePatternStore } from '../store/useAppStore';
import { fetchPatternSteps } from '../services/patternService';

import { cn } from '../lib/utils';
import { OrigamiStep } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { preloadImage } from '../lib/imageHelpers';
import { OptimizedImage } from '../components/OptimizedImage';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';

// ─── Interval options ────────────────────────────────────────────────────────
const INTERVAL_OPTIONS = [
  { label: 'Off',  value: 0 },
  { label: '15s',  value: 15 },
  { label: '30s',  value: 30 },
  { label: '45s',  value: 45 },
  { label: '1 min', value: 60 },
];

// ─── SVG countdown ring ───────────────────────────────────────────────────────
const SIZE = 48;
const STROKE = 3.5;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

function CountdownRing({
  total,
  remaining,
  paused,
  onClick,
}: {
  total: number;
  remaining: number;
  paused: boolean;
  onClick: () => void;
}) {
  const progress = total > 0 ? remaining / total : 0;
  const dash = CIRC * progress;

  return (
    <button
      onClick={onClick}
      aria-label={paused ? 'Resume auto-advance timer' : 'Pause auto-advance timer'}
      className="relative w-12 h-12 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
    >
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="absolute inset-0 -rotate-90"
      >
        {/* Track */}
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE}
          className="text-crease-light"
        />
        {/* Progress arc */}
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${CIRC}`}
          className="text-accent transition-all duration-1000 ease-linear"
        />
      </svg>
      {/* Centre icon */}
      <span className="relative z-10 text-ink">
        {paused ? (
          <Play className="w-4 h-4 fill-current" />
        ) : (
          <span className="text-[11px] font-bold tabular-nums text-ink">{remaining}</span>
        )}
      </span>
    </button>
  );
}

// ─── Interval picker bottom sheet ─────────────────────────────────────────────
function IntervalSheet({
  current,
  onSelect,
  onClose,
}: {
  current: number;
  onSelect: (v: number) => void;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[300] bg-ink/50 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 380, damping: 36 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-paper rounded-t-[2.5rem] p-8 pb-12 border-t border-crease shadow-2xl"
      >
        <div className="w-10 h-1 bg-crease rounded-full mx-auto mb-6" />
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center">
            <Timer className="w-5 h-5 text-accent" />
          </div>
          <div>
            <p className="font-bold text-sm text-ink">Auto-Advance</p>
            <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-0.5">
              Move to next step automatically
            </p>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {INTERVAL_OPTIONS.map((opt) => {
            const active = current === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => { onSelect(opt.value); onClose(); }}
                className={cn(
                  'py-3 rounded-2xl font-bold text-sm transition-all active:scale-95 border',
                  active
                    ? 'bg-accent text-paper border-accent shadow-md'
                    : 'bg-paper-light text-ink border-crease-light hover:border-crease'
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <p className="text-center text-[11px] text-ink-light font-medium mt-5">
          Tap a step to reset the timer
        </p>
      </motion.div>
    </motion.div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export function FoldMode() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const data = useProgressStore();
  const { updateProgress, setAutoAdvanceInterval  } = data;
  // Subscribe to the patterns array (not the getter fn) so a cold deep-link
  // re-renders once patterns arrive instead of staying "Pattern Not Found"
  const patterns = usePatternStore(state => state.patterns);

  const pattern = slug ? patterns.find(p => p.slug === slug) : undefined;
  const progress = pattern ? data.progress[pattern.id] : null;

  // ── Core state ──────────────────────────────────────────────────────────────
  const [viewIndex, setViewIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [showCompletion, setShowCompletion] = useState(false);
  const [steps, setSteps] = useState<OrigamiStep[]>(pattern?.steps || []);
  const [isLoadingSteps, setIsLoadingSteps] = useState(pattern && !pattern.steps ? true : false);
  const [stepLoadError, setStepLoadError] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);

  // ── Preload next/prev steps ──────────────────────────────────────────────────
  useEffect(() => {
    if (!steps || steps.length === 0) return;
    
    const urlsToPreload: string[] = [];
    if (viewIndex < steps.length - 1) {
      const nextStep = steps[viewIndex + 1];
      const nextRaw = nextStep.imageUrl || pattern?.thumbnail || pattern?.imageUrl || '';
      const nextImg = nextRaw.trim();
      if (nextImg) urlsToPreload.push(nextImg);
    }
    if (viewIndex > 0) {
      const prevStep = steps[viewIndex - 1];
      const prevRaw = prevStep.imageUrl || pattern?.thumbnail || pattern?.imageUrl || '';
      const prevImg = prevRaw.trim();
      if (prevImg) urlsToPreload.push(prevImg);
    }

    urlsToPreload.forEach(url => {
      preloadImage(url).catch(() => {});
    });
  }, [viewIndex, steps, pattern]);


  // ── Auto-advance timer state ────────────────────────────────────────────────
  const [showIntervalSheet, setShowIntervalSheet] = useState(false);
  const [timerPaused, setTimerPaused] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const countdownRef = useRef(0); // mirrors state but readable in intervals without stale closure
  const handlePrimaryRef = useRef<(() => void) | null>(null);
  const goPrevRef = useRef<(() => void) | null>(null);

  // A1: Handle Android hardware back button for active modals
  useModalBackHandler(showIntervalSheet, () => setShowIntervalSheet(false));
  useModalBackHandler(showCompletion, () => setShowCompletion(false));

  const autoAdvanceInterval = data.settings?.autoAdvanceInterval ?? 0;

  // ── Restore progress on mount ───────────────────────────────────────────────
  const isInitialized = useRef(false);
  useEffect(() => {
    if (!isInitialized.current && progress && !progress.completed) {
      setViewIndex(Math.max(0, Math.min(progress.currentStepIndex, (pattern?.totalSteps || 1) - 1)));
      isInitialized.current = true;
    }
  }, [progress, pattern?.totalSteps]);

  // H3: Reset all local state when slug changes (same component, different pattern)
  useEffect(() => {
    isInitialized.current = false;
    setViewIndex(0);
    setShowCompletion(false);
    setShowHint(false);
    setTimeElapsed(0);
    setStepLoadError(false);
    setDirection(0);
  }, [slug]);

  // ── Elapsed timer ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (showCompletion || isLoadingSteps) return;
    const interval = setInterval(() => setTimeElapsed(prev => prev + 1), 1000);
    return () => clearInterval(interval);
  }, [showCompletion, isLoadingSteps]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // ── Fetch steps ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (pattern && (!pattern.steps || pattern.steps.length === 0)) {
      let cancelled = false;
      setIsLoadingSteps(true);
      fetchPatternSteps(pattern.id).then(fetchedSteps => {
        if (!cancelled) { setSteps(fetchedSteps); setIsLoadingSteps(false); setStepLoadError(false); }
      }).catch(err => {
        console.error('Failed to fetch steps:', err);
        if (!cancelled) { setIsLoadingSteps(false); setStepLoadError(true); }
      });
      return () => { cancelled = true; };
    } else if (pattern?.steps) {
      setSteps(pattern.steps);
    }
  }, [pattern?.id]);



  // ── Early returns ───────────────────────────────────────────────────────────
  if (!pattern) return (
    <div className="absolute inset-0 bg-paper-light z-[100] flex flex-col items-center justify-center p-6 text-center text-ink">
       <div className="w-20 h-20 bg-paper rounded-full flex items-center justify-center shadow-sm border border-crease mb-6">
          <X className="w-8 h-8 text-ink-light" />
       </div>
       <h1 className="font-heading text-3xl mb-2">Pattern Not Found</h1>
       <p className="text-ink-light text-sm mb-8 font-medium">This folding pattern might have been removed or doesn't exist.</p>
       <button onClick={() => navigate('/')} className="px-8 py-3 bg-ink text-paper-light rounded-full font-bold uppercase tracking-widest text-xs shadow-md hover:bg-ink-dark transition-all">
          Go Home
       </button>
    </div>
  );

  if (isLoadingSteps) return (
    <div className="absolute inset-0 bg-paper-light z-[100] flex flex-col items-center justify-center p-6 text-center text-ink">
       <div className="w-12 h-12 rounded-full border-4 border-ink/20 border-t-ink animate-spin mb-6"></div>
       <p className="text-ink-light text-sm font-medium uppercase tracking-widest">Loading Steps...</p>
    </div>
  );

  // C1: Show error recovery UI instead of blank screen when steps fail to load
  if (stepLoadError || (steps.length === 0 && !isLoadingSteps)) return (
    <div className="absolute inset-0 bg-paper-light z-[100] flex flex-col items-center justify-center p-6 text-center text-ink">
       <div className="w-20 h-20 bg-paper rounded-full flex items-center justify-center shadow-sm border border-crease mb-6">
          <WifiOff className="w-8 h-8 text-amber-500" />
       </div>
       <h1 className="font-heading text-2xl mb-2">Steps Unavailable</h1>
       <p className="text-ink-light text-sm mb-8 font-medium px-4">Could not load folding instructions. Check your connection and try again.</p>
       <div className="flex flex-col gap-3 w-full max-w-xs">
         <button
           onClick={() => {
             setStepLoadError(false);
             setIsLoadingSteps(true);
             fetchPatternSteps(pattern.id).then(fetchedSteps => {
               setSteps(fetchedSteps); setIsLoadingSteps(false); setStepLoadError(false);
             }).catch(() => {
               setIsLoadingSteps(false); setStepLoadError(true);
             });
           }}
           className="w-full py-3 bg-accent text-paper rounded-full font-bold uppercase tracking-widest text-xs shadow-md hover:bg-accent-dark active:scale-[0.98] transition-all"
         >
           Retry
         </button>
         <button
           onClick={() => window.history.length > 1 ? navigate(-1) : navigate('/')}
           className="w-full py-3 bg-ink text-paper-light rounded-full font-bold uppercase tracking-widest text-xs shadow-md hover:bg-ink-dark active:scale-[0.98] transition-all"
         >
           Go Back
         </button>
       </div>
    </div>
  );

  // ── Derived values ──────────────────────────────────────────────────────────
  const step = steps[viewIndex];
  const total = pattern.totalSteps || steps.length;
  if (!step) return null;

  const isLastStep = viewIndex === total - 1;
  const progressPercentage = ((viewIndex + 1) / total) * 100;
  const maxReached = progress ? progress.currentStepIndex : 0;
  const isCompleted = progress?.completed || false;
  const rawStepImg = step.imageUrl || pattern.thumbnail || pattern.imageUrl || '';
  const stepImg = rawStepImg.trim() ? rawStepImg.trim() : undefined;
  const creaseType = step.crease_type || step.creaseType || 'None';

  let primaryText = 'Mark Step Done';
  if (isLastStep) primaryText = 'Finish Project';
  else if (isCompleted || viewIndex < maxReached) primaryText = 'Next Step';

  // ── Navigation handlers ─────────────────────────────────────────────────────
  const handlePrimary = () => {
    // Reset auto-advance countdown on any navigation
    if (autoAdvanceInterval > 0) {
      countdownRef.current = autoAdvanceInterval;
      setCountdown(autoAdvanceInterval);
      setTimerPaused(false);
    }
    if (isLastStep) {
      updateProgress(pattern.id, viewIndex, total, true, timeElapsed);
      setShowCompletion(true);
    } else if (isCompleted || viewIndex < maxReached) {
      setDirection(1); setShowHint(false); setViewIndex(viewIndex + 1);
    } else {
      const nextIdx = viewIndex + 1;
      updateProgress(pattern.id, nextIdx, total, false);
      setDirection(1); setShowHint(false); setViewIndex(nextIdx);
    }
  };

  const handlePrev = () => {
    if (viewIndex > 0) {
      if (autoAdvanceInterval > 0) {
        countdownRef.current = autoAdvanceInterval;
        setCountdown(autoAdvanceInterval);
        setTimerPaused(false);
      }
      setDirection(-1); setShowHint(false); setViewIndex(viewIndex - 1);
    }
  };

  // Wire stable refs
  handlePrimaryRef.current = handlePrimary;
  goPrevRef.current = handlePrev;

  return (
    <div className="absolute inset-0 bg-paper-light z-[100] flex flex-col items-center overflow-hidden h-full text-ink" role="main" aria-label="Folding mode">

      {/* ── Auto-advance ticker (lives here so it survives re-renders) ── */}
      <AutoAdvanceTicker
        interval={autoAdvanceInterval}
        paused={timerPaused || showCompletion || isLoadingSteps || showIntervalSheet}
        isLastStep={isLastStep}
        countdown={countdown}
        countdownRef={countdownRef}
        setCountdown={setCountdown}
        onAdvance={handlePrimaryRef}
      />

      {/* Progress bar */}
      <div className="w-full h-1.5 bg-crease-light absolute top-0 z-10" role="progressbar" aria-valuenow={progressPercentage} aria-valuemin={0} aria-valuemax={100} aria-label={`Folding progress: ${progressPercentage}% complete`}>
        <div
          className="h-full bg-accent transition-all duration-500 ease-out"
          style={{ width: `${progressPercentage}%` }}
        />
      </div>

      {/* Header */}
      <div className="w-full flex justify-between items-center px-6 py-4 pt-12 relative z-20 shrink-0">
        <button
          onClick={() => window.history.length > 1 ? navigate(-1) : navigate('/')}
          aria-label="Close folding mode and return to previous page"
          className="w-12 h-12 flex items-center justify-center text-ink bg-paper rounded-full shadow-sm border border-crease-light active:scale-95 transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center flex-1">
          <div className="text-[10px] font-bold tracking-widest uppercase text-ink-light">{pattern.title}</div>
          <div className="font-heading text-lg text-ink">
            Step {step.step_number || step.stepNumber || (viewIndex + 1)} <span className="text-ink-light font-sans text-sm">of {total}</span>
          </div>
        </div>

        {/* Right side: timer ring (when active) or elapsed time */}
        {autoAdvanceInterval > 0 ? (
          <CountdownRing
            total={autoAdvanceInterval}
            remaining={countdown}
            paused={timerPaused}
            onClick={() => setTimerPaused(p => !p)}
          />
        ) : (
          <div
            className="w-12 h-12 flex flex-col items-center justify-center bg-paper rounded-full shadow-sm border border-crease-light"
            aria-label={`Elapsed time: ${formatTime(timeElapsed)}`}
          >
            <span className="text-[10px] font-bold tracking-widest text-ink">{formatTime(timeElapsed)}</span>
          </div>
        )}

        {/* Status badge row */}
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 flex items-center gap-2">

          {autoAdvanceInterval > 0 && (
            <motion.button
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              onClick={() => setShowIntervalSheet(true)}
              className="flex items-center gap-1 bg-accent/10 border border-accent/20 text-accent rounded-full px-3 py-1"
              aria-label={`Auto-advance every ${autoAdvanceInterval}s. Tap to change.`}
            >
              {timerPaused
                ? <Pause className="w-3 h-3" />
                : <Timer className="w-3 h-3" />
              }
              <span className="text-[9px] font-bold tracking-widest uppercase">
                {timerPaused ? 'Paused' : `${autoAdvanceInterval}s`}
              </span>
            </motion.button>
          )}
        </div>
      </div>

      {/* Content area */}
      <div className="flex-1 w-full max-w-md mx-auto relative flex flex-col px-6 pb-6 overflow-y-auto scrollbar-hide">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={viewIndex}
            custom={direction}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col h-full w-full pt-4"
          >
            {/* DIAGRAM / STEP PREVIEW AREA */}
            {(viewIndex === 0 || step.diagramPlaceholder || stepImg) && (
              <div className="w-full aspect-[4/3] rounded-[2rem] bg-paper shadow-sm border border-crease-light relative flex flex-col overflow-hidden shrink-0">
                <div className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden">
                   <TransformWrapper minScale={1} maxScale={4} centerOnInit>
                     <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }} contentStyle={{ width: '100%', height: '100%' }}>
                       <OptimizedImage
                         src={stepImg}
                         alt={step.title || pattern.title}
                         className="w-full h-full object-cover"
                         loading="eager"
                         placeholderColor={step.diagramPlaceholder || pattern.imagePlaceholder}
                       />
                     </TransformComponent>
                   </TransformWrapper>
                   <div className="absolute inset-0 bg-gradient-to-t from-paper/40 via-transparent to-transparent pointer-events-none" />
  
                   <div className="relative z-10 my-auto text-center pointer-events-none">
                     <div className="w-20 h-20 mx-auto rounded-3xl bg-paper shadow-sm border border-crease flex items-center justify-center rotate-6 transition-transform">
                        <span className="font-heading text-3xl font-bold text-ink opacity-30">{step.step_number || step.stepNumber || (viewIndex + 1)}</span>
                     </div>
                   </div>
                </div>
              </div>
            )}

            {/* HYBRID MODEL RULE 2: DEEP FOCUS TEXT MODE */}
            <div
              className={cn(
                'text-center flex flex-col shrink-0 pb-12 transition-all duration-700 ease-in-out',
                (viewIndex === 0 || step.diagramPlaceholder || stepImg) ? 'mt-6' : 'flex-grow justify-center mt-0'
              )}
            >
              {/* CREASE TYPE BADGE */}
              <div className="flex justify-center mb-3">
                <span className={cn(
                  "text-[10px] uppercase tracking-widest font-bold px-3.5 py-1 rounded-full border shadow-sm flex items-center gap-1.5",
                  creaseType === 'Valley' ? "bg-accent/10 border-accent/30 text-accent" :
                  creaseType === 'Mountain' ? "bg-purple-500/10 border-purple-500/30 text-purple-600 dark:text-purple-400" :
                  "bg-paper-light border-crease-light text-ink-light opacity-80"
                )}>
                  {creaseType === 'Valley' && <span className="font-mono font-black text-xs">⤓</span>}
                  {creaseType === 'Mountain' && <span className="font-mono font-black text-xs">⤒</span>}
                  <span>{creaseType} Crease</span>
                </span>
              </div>

              <h2 className={cn(
                'font-heading text-ink mb-4 transition-all duration-500',
                viewIndex === 0 ? 'text-3xl' : 'text-4xl md:text-5xl lg:text-6xl px-4'
              )}>{step.title}</h2>

              <p className={cn(
                'leading-relaxed text-ink font-medium px-2 transition-all duration-500',
                (viewIndex === 0 || step.diagramPlaceholder || stepImg) ? 'text-[15px]' : 'text-xl md:text-2xl mt-4 px-6 md:px-12'
              )}>
                {step.instruction}
              </p>

              {/* WARNING BOX */}
              {step.warning && (
                <div className="mt-4 p-4 rounded-[1.5rem] bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs md:text-sm font-medium flex items-center justify-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{step.warning}</span>
                </div>
              )}

              {(step.hint || step.tip) && (
                <div className={cn('flex flex-col items-center', viewIndex === 0 ? 'mt-6' : 'mt-10')}>
                  <button
                      onClick={() => setShowHint(!showHint)}
                     aria-label={showHint ? 'Hide hint' : 'Show hint'}
                     className={cn(
                       'uppercase font-bold tracking-widest flex items-center gap-1.5 focus:outline-none bg-paper rounded-full shadow-sm border border-crease-light active:scale-95 transition-all',
                       (viewIndex === 0 || step.diagramPlaceholder || stepImg) ? 'text-[11px] text-accent px-4 py-2' : 'text-sm text-accent-dark px-6 py-3'
                     )}
                  >
                     <HelpCircle className={cn('w-4 h-4', viewIndex > 0 && 'w-5 h-5')} />
                     {showHint ? 'Hide Hint' : 'Need Help?'}
                  </button>
                  <AnimatePresence>
                     {showHint && (
                        <motion.div
                           initial={{ opacity: 0, height: 0 }}
                           animate={{ opacity: 1, height: 'auto' }}
                           exit={{ opacity: 0, height: 0 }}
                           className="overflow-hidden w-full mt-4"
                        >
                           <div className={cn(
                             'bg-accent-soft text-accent-dark rounded-[1.5rem] font-medium border border-accent/10 shadow-inner',
                             (viewIndex === 0 || step.diagramPlaceholder || stepImg) ? 'p-5 text-sm' : 'p-8 text-lg mx-4 mt-2'
                           )}>
                              {step.tip || step.hint}
                           </div>
                        </motion.div>
                     )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>



      {/* Footer controls */}
      <div className="w-full max-w-md mx-auto px-6 pb-safe pt-4 flex gap-3 shrink-0 bg-paper-light z-20 border-t border-crease-light">
        {/* Prev */}
        <button
          onClick={handlePrev}
          disabled={viewIndex === 0}
          aria-label="Previous step"
          className="w-14 h-14 rounded-full flex items-center justify-center text-ink bg-paper shadow-sm border border-crease-light disabled:opacity-30 transition-all active:scale-95 shrink-0"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        {/* Primary */}
        <button
          onClick={handlePrimary}
          aria-label={primaryText}
          className={cn(
            'flex-1 h-14 rounded-full flex items-center justify-center font-bold text-xs uppercase tracking-widest shadow-md active:scale-[0.98] transition-all',
            isLastStep ? 'bg-ink text-paper-light hover:bg-ink-dark' : 'bg-accent text-paper hover:bg-accent-dark'
          )}
        >
          {primaryText}
          {isLastStep ? <Check className="w-4 h-4 ml-2" /> : <ChevronRight className="w-4 h-4 ml-1" />}
        </button>

        {/* Timer toggle button */}
        <button
          onClick={() => setShowIntervalSheet(true)}
          aria-label={autoAdvanceInterval > 0 ? `Auto-advance active: ${autoAdvanceInterval}s` : 'Set auto-advance timer'}
          className={cn(
            'w-14 h-14 rounded-full flex items-center justify-center shrink-0 shadow-sm border transition-all active:scale-95',
            autoAdvanceInterval > 0
              ? 'bg-accent/10 border-accent/30 text-accent'
              : 'bg-paper border-crease-light text-ink-light'
          )}
        >
          <Timer className="w-5 h-5" />
        </button>
      </div>

      {/* Completion Modal */}
      <AnimatePresence>
        {showCompletion && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-[200] bg-ink/75 flex items-center justify-center px-6"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-sm bg-paper rounded-[2.5rem] p-8 text-center shadow-2xl border border-crease text-ink"
            >
              <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-accent-soft text-accent flex items-center justify-center shadow-inner border border-accent/10 relative overflow-hidden">
                <div className="absolute inset-0 opacity-30" style={{ background: pattern.imagePlaceholder }} />
                <svg width="40" height="30" viewBox="0 0 14 10" fill="none" className="w-10 h-10 stroke-current text-accent relative z-10" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 5L4.5 8.5L13 1" />
                </svg>
              </div>
              <h2 className="text-3xl font-heading mb-3">Masterful Fold!</h2>
              <p className="text-ink-light font-medium text-[15px] leading-relaxed mb-4 px-2">
                You have successfully completed the {pattern.title}.
              </p>
              <div className="bg-paper-light border border-crease-light rounded-2xl p-4 mb-8 mx-4 shadow-sm inline-block min-w-[150px]">
                <p className="text-[10px] uppercase font-bold tracking-widest text-ink-light mb-1">Time Taken</p>
                <p className="text-2xl font-heading text-accent">{formatTime(timeElapsed)}</p>
              </div>
              <button
                onClick={() => navigate('/')}
                className="w-full py-4 rounded-full bg-ink text-paper-light font-bold tracking-widest uppercase text-xs shadow-md hover:bg-ink-dark active:scale-[0.98] transition-all"
              >
                Back to Home
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interval picker sheet */}
      <AnimatePresence>
        {showIntervalSheet && (
          <IntervalSheet
            current={autoAdvanceInterval}
            onSelect={(v) => {
              setAutoAdvanceInterval(v);
              // Reset countdown immediately when a new interval is chosen
              countdownRef.current = v;
              setCountdown(v);
              setTimerPaused(false);
            }}
            onClose={() => setShowIntervalSheet(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── AutoAdvanceTicker ────────────────────────────────────────────────────────
// Isolated component so its setInterval doesn't cause FoldMode re-renders
function AutoAdvanceTicker({
  interval,
  paused,
  isLastStep,
  countdown,
  countdownRef,
  setCountdown,
  onAdvance,
}: {
  interval: number;
  paused: boolean;
  isLastStep: boolean;
  countdown: number;
  countdownRef: React.MutableRefObject<number>;
  setCountdown: (n: number) => void;
  onAdvance: React.MutableRefObject<(() => void) | null>;
}) {
  // Seed the countdown when interval changes
  useEffect(() => {
    if (interval > 0) {
      countdownRef.current = interval;
      setCountdown(interval);
    }
  }, [interval]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tick every second
  useEffect(() => {
    if (interval <= 0 || paused) return;

    const id = setInterval(() => {
      countdownRef.current -= 1;
      setCountdown(countdownRef.current);

      if (countdownRef.current <= 0) {

        onAdvance.current?.();
        // Reset
        countdownRef.current = interval;
        setCountdown(interval);
      }
    }, 1000);

    return () => clearInterval(id);
  }, [interval, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  return null; // purely side-effect
}

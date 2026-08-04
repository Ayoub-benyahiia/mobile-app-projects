import { useProgressStore, usePatternStore } from '../store/useAppStore';
import { PatternCard } from '../components/PatternCard';
import { ArrowRight, Flame } from 'lucide-react';
import { Link } from 'react-router-dom';
import { UserProgress } from '../types';
import { getLocalDayNumber, cn } from '../lib/utils';
import { useMemo, useState, useEffect } from 'react';
import { calculateStreak } from '../lib/streak';
import { storage } from '../lib/storage';
import { StreakSection } from '../components/home/StreakSection';
import { DailyFold } from '../components/home/DailyFold';
import { RecentlyCompleted } from '../components/home/RecentlyCompleted';
import { OptimizedImage } from '../components/OptimizedImage';
import { preloadImage } from '../lib/imageHelpers';
import { PatternCardSkeleton } from '../components/PatternCardSkeleton';

export function Home() {
  const data = useProgressStore();
  const toggleFavorite = useProgressStore(state => state.toggleFavorite);
  const patterns = usePatternStore(state => state.patterns);
  const isLoading = usePatternStore(state => state.isLoading);
  
  const inProgressList = (Object.values(data.progress ?? {}) as UserProgress[])
    .filter(p => !p.completed)
    .sort((a, b) => b.lastAccessed - a.lastAccessed);
    
  const currentProject = inProgressList.length > 0 ? inProgressList[0] : null;
  const currentPattern = currentProject 
    ? patterns.find(p => p.id === currentProject.patternId) 
    : null;

  const completedList = (Object.values(data.progress ?? {}) as UserProgress[])
    .filter(p => p.completed)
    .sort((a, b) => (b.completedDate || 0) - (a.completedDate || 0));

  const recentlyCompleted = completedList
    .map(p => patterns.find(pat => pat.id === p.patternId))
    .filter((pat): pat is NonNullable<typeof pat> => pat !== undefined)
    .slice(0, 2);

  const [dailyFoldPattern, altDailyFoldPattern] = useMemo(() => {
    let candidates = patterns;
    try {
      const saved = localStorage.getItem('oristep:onboarding');
      if (saved) {
        const onboarding = JSON.parse(saved);
        if (onboarding.completed) {
          const filtered = patterns.filter(p => {
            const matchesLevel = p.difficulty === onboarding.level;
            const matchesInterest = Array.isArray(onboarding.interests) && onboarding.interests.includes(p.category);
            return matchesLevel || matchesInterest;
          });
          if (filtered.length > 0) candidates = filtered;
        }
      }
    } catch {}
    if (candidates.length === 0) candidates = patterns;
    if (candidates.length === 0) return [null, null];
    const dayNumber = getLocalDayNumber();
    return [candidates[dayNumber % candidates.length], candidates[(dayNumber + 1) % candidates.length]];
  }, [patterns]);

  const isDailyCompleted = dailyFoldPattern && (data.progress ?? {})[dailyFoldPattern.id]?.completed;
  const targetDailyFold = isDailyCompleted ? altDailyFoldPattern : dailyFoldPattern;

  useEffect(() => {
    if (targetDailyFold?.thumbnail || targetDailyFold?.imageUrl) {
      preloadImage(targetDailyFold.thumbnail || targetDailyFold.imageUrl || '').catch(() => {});
    }
  }, [targetDailyFold]);

  const [streakStats, setStreakStats] = useState(() => {
    const dates = storage.getItem<string[]>('oristep:activityDates', []);
    return calculateStreak(dates);
  });

  useEffect(() => {
    const handleActivity = () => {
      const dates = storage.getItem<string[]>('oristep:activityDates', []);
      setStreakStats(calculateStreak(dates));
    };
    window.addEventListener('oristep-activity', handleActivity);
    return () => window.removeEventListener('oristep-activity', handleActivity);
  }, []);

  return (
    <div className="pb-32 px-5 pt-12 space-y-10 max-w-md mx-auto relative">
      <header className="flex justify-between items-start">
        <div className="space-y-1">
          <h1 className="text-3xl font-heading text-ink">Welcome back</h1>
          <p className="text-ink-light text-sm">Find your next origami project.</p>
        </div>
        {streakStats.currentStreak > 0 && (
          <div className="flex items-center gap-1.5 bg-accent/10 px-3 py-1.5 rounded-full border border-accent/20 shadow-sm mt-1">
            <Flame className="w-4 h-4 text-accent" />
            <span className="text-sm font-bold text-accent">{streakStats.currentStreak}</span>
          </div>
        )}
      </header>

      <StreakSection streakStats={streakStats} />

      <DailyFold
        isLoading={isLoading}
        targetDailyFold={targetDailyFold}
        isDailyCompleted={isDailyCompleted}
        progress={data.progress}
      />

      {currentProject && currentPattern && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-heading font-semibold text-ink">Continue Folding</h2>
            <Link to="/projects" className="text-accent text-xs font-bold uppercase tracking-wider flex items-center">
              All <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </div>
          <div className="relative p-6 rounded-[2.5rem] bg-paper border border-crease-light flex items-center justify-between group shadow-sm">
            <div className="flex items-center space-x-4">
              <div 
                className="w-16 h-16 rounded-2xl shrink-0 opacity-80 relative overflow-hidden bg-paper" 
              >
                  <OptimizedImage 
                    src={currentPattern.thumbnail || currentPattern.imageUrl} 
                    alt={currentPattern.title} 
                    className="absolute inset-0 w-full h-full mix-blend-multiply dark:mix-blend-normal opacity-90" 
                    loading="lazy" 
                    placeholderColor={currentPattern.imagePlaceholder}
                    generateSrcSet={true}
                  />
              </div>
              <div>
                <span className="inline-block px-3 py-1 bg-accent-soft text-accent text-[10px] font-bold uppercase tracking-widest rounded-full mb-2">Current Project</span>
                <h3 className="font-heading text-xl font-semibold text-ink">{currentPattern.title}</h3>
                <div className="flex items-center space-x-3 mt-2">
                  <div className="w-24 h-1.5 bg-paper-light rounded-full overflow-hidden border border-crease-light">
                    <div className="h-full bg-accent" style={{ width: `${((currentProject.currentStepIndex + 1) / currentPattern.totalSteps) * 100}%` }} />
                  </div>
                  <p className="text-[10px] text-ink-light font-bold uppercase tracking-widest">
                    Step {currentProject.currentStepIndex + 1}
                  </p>
                </div>
              </div>
            </div>
            <Link 
              to={`/fold/${currentPattern.slug}`}
              className="w-12 h-12 rounded-full bg-ink text-paper-light flex items-center justify-center hover:bg-ink-dark transition-colors shrink-0 shadow-md ml-4"
            >
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </section>
      )}

      <RecentlyCompleted
        recentlyCompleted={recentlyCompleted}
        favorites={data.favorites ?? []}
        toggleFavorite={toggleFavorite}
      />

      <section className="space-y-4">
        <h2 className="text-lg font-heading font-semibold text-ink">Explore More</h2>
        <div className="grid grid-cols-2 gap-6">
          {isLoading ? (
            <>
              <PatternCardSkeleton />
              <PatternCardSkeleton />
              <PatternCardSkeleton />
            </>
          ) : patterns.slice(1, 4).map(pattern => (
            <PatternCard 
              key={pattern.id} 
              pattern={pattern}
              isFavorite={(data.favorites ?? []).includes(pattern.id)}
              onToggleFavorite={() => toggleFavorite(pattern.id)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

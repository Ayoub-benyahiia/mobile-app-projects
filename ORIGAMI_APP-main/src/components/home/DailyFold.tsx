import { Link } from 'react-router-dom';
import { Sparkles, CheckCircle2, Star, Clock, Layers } from 'lucide-react';
import { PatternCardSkeleton } from '../PatternCardSkeleton';
import { OrigamiPattern } from '../../types';
import { OptimizedImage } from '../OptimizedImage';

interface DailyFoldProps {
  isLoading: boolean;
  targetDailyFold: OrigamiPattern | null;
  isDailyCompleted: boolean | undefined;
  progress: any;
}

export function DailyFold({
  isLoading,
  targetDailyFold,
  isDailyCompleted,
  progress
}: DailyFoldProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-heading font-semibold text-ink flex items-center">
          <Sparkles className="w-5 h-5 mr-2 text-accent" /> Daily Fold
        </h2>
      </div>

      {isLoading && !targetDailyFold && (
        <PatternCardSkeleton featured />
      )}

      {isDailyCompleted && !targetDailyFold && !isLoading && (
         <div className="bg-paper rounded-[2rem] p-6 shadow-sm border border-crease-light flex flex-col items-center justify-center text-center space-y-3">
           <div className="w-14 h-14 rounded-full bg-accent-soft text-accent flex items-center justify-center border border-accent/20">
             <CheckCircle2 className="w-7 h-7" />
           </div>
           <div>
             <h3 className="font-heading font-bold text-ink text-lg">Completed today</h3>
           </div>
         </div>
      )}

      {targetDailyFold && !isLoading && (
        <div className="bg-paper rounded-[2.5rem] p-5 shadow-sm border border-crease overflow-hidden group">
          <div
            className="w-full aspect-[4/3] rounded-[2rem] mb-5 relative overflow-hidden bg-paper"
          >
            <OptimizedImage
              src={targetDailyFold.thumbnail || targetDailyFold.imageUrl}
              alt={targetDailyFold.title}
              slug={targetDailyFold.slug}
              category={targetDailyFold.category}
              className="absolute inset-0 w-full h-full"
              loading="eager"
              placeholderColor={targetDailyFold.imagePlaceholder}
              generateSrcSet={true}
            />
          </div>
          <div className="px-2 pb-2">
            <div className="flex flex-wrap gap-2 mb-3">
              <span className="text-[9px] uppercase tracking-widest font-bold bg-paper-light border border-crease-light text-ink-light px-3 py-1 rounded-full">
                {targetDailyFold.category}
              </span>
              <span className="text-[9px] uppercase tracking-widest font-bold bg-paper-light border border-crease-light text-ink-light px-3 py-1 rounded-full flex items-center">
                <Star className="w-3 h-3 mr-1 inline" /> {targetDailyFold.difficulty}
              </span>
            </div>
            <h3 className="font-heading text-2xl font-bold text-ink leading-tight mb-2">
              {targetDailyFold.title}
            </h3>
            <p className="text-sm font-medium text-ink-light leading-relaxed mb-6 line-clamp-2">
              {targetDailyFold.description}
            </p>

            <div className="flex items-center justify-between mb-6 border-y border-crease py-4">
              <div className="flex flex-col items-center flex-1">
                <Clock className="w-5 h-5 text-ink-light mb-1" />
                <span className="text-xs font-bold text-ink">{targetDailyFold.estimated_time_minutes ?? targetDailyFold.estimatedTimeMinutes} min</span>
              </div>
              <div className="flex flex-col items-center flex-1 border-l border-crease">
                <Layers className="w-5 h-5 text-ink-light mb-1" />
                <span className="text-xs font-bold text-ink">{targetDailyFold.totalSteps} steps</span>
              </div>
            </div>

            <Link
              to={`/fold/${targetDailyFold.slug}`}
              className="w-full flex items-center justify-center py-4 bg-ink text-paper-light rounded-[1.5rem] font-bold tracking-widest uppercase text-xs shadow-md hover:bg-ink-dark active:scale-[0.98] transition-all"
            >
              {progress[targetDailyFold.id] && progress[targetDailyFold.id].currentStepIndex > 0 && !progress[targetDailyFold.id].completed ? "Continue Folding" : "Start Folding"}
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

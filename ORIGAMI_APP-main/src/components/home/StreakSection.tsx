import { Flame } from 'lucide-react';
import { cn } from '../../lib/utils';
import { ActivityHeatmap } from '../ActivityHeatmap';

interface StreakSectionProps {
  streakStats: {
    currentStreak: number;
    bestStreak: number;
    foldedToday: boolean;
  };
}

export function StreakSection({ streakStats }: StreakSectionProps) {
  return (
    <section className="space-y-4">
      <div className="bg-paper rounded-[2rem] p-5 shadow-sm border border-crease-light relative overflow-hidden">
         <div className="flex justify-between items-center mb-4">
            <div>
               <h2 className="text-lg font-heading font-semibold text-ink flex items-center">
                 <Flame className={cn("w-5 h-5 mr-2", streakStats.foldedToday ? "text-accent" : "text-ink-light opacity-50")} />
                 Daily Streak
               </h2>
               <p className="text-xs text-ink-light mt-1 font-medium">
                 {streakStats.foldedToday ? "🔥 You folded today!" : "⚡ Complete a fold today to extend your streak!"}
               </p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-heading font-bold text-ink leading-none">{streakStats.currentStreak}</div>
              <div className="text-[10px] uppercase font-bold tracking-widest text-ink-light mt-1">Current</div>
            </div>
         </div>

         <ActivityHeatmap />

         <div className="mt-4 pt-4 border-t border-crease flex justify-between items-center">
            <span className="text-xs font-bold text-ink-light uppercase tracking-wider">Best: {streakStats.bestStreak}</span>
            <span className="text-xs text-ink-light font-medium">Last 10 weeks</span>
         </div>
      </div>
    </section>
  );
}

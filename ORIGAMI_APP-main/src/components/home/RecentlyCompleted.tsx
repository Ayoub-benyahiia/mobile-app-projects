import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { PatternCard } from '../PatternCard';
import { OrigamiPattern } from '../../types';

interface RecentlyCompletedProps {
  recentlyCompleted: OrigamiPattern[];
  favorites: string[];
  toggleFavorite: (id: string) => void;
}

export function RecentlyCompleted({ recentlyCompleted, favorites, toggleFavorite }: RecentlyCompletedProps) {
  if (recentlyCompleted.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-heading font-semibold text-ink flex items-center">
          <CheckCircle2 className="w-4 h-4 mr-2 text-accent" /> Recently Completed
        </h2>
        <Link to="/projects" className="text-accent text-xs font-bold uppercase tracking-wider flex items-center">
          View <ArrowRight className="w-4 h-4 ml-1" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-6">
        {recentlyCompleted.map(pattern => (
          <PatternCard
            key={pattern.id}
            pattern={pattern}
            completed={true}
            isFavorite={favorites.includes(pattern.id)}
            onToggleFavorite={() => toggleFavorite(pattern.id)}
          />
        ))}
      </div>
    </section>
  );
}

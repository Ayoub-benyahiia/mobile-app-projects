import { useState, useMemo, useEffect } from 'react';
import { useDebounce } from '../hooks/useDebounce';
import { PatternCard } from '../components/PatternCard';
import { PatternCardSkeleton } from '../components/PatternCardSkeleton';
import { Search, ChevronDown, X, Filter, Package } from 'lucide-react';
import { useProgressStore, usePatternStore } from '../store/useAppStore';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { isSizeMatch, isTypeMatch } from '../lib/paperMatcher';
import { OrigamiPattern } from '../types';

// Firestore documents may carry either naming convention; missing or invalid
// values are pushed to the end of ascending sorts instead of producing NaN.
const getEstimatedTime = (p: OrigamiPattern): number => {
  const n = Number(p.estimatedTimeMinutes ?? p.estimated_time_minutes);
  return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY;
};

export function Browse() {
  const data = useProgressStore();
  const { toggleFavorite  } = data;
  const patterns = usePatternStore(state => state.patterns);
  const isLoading = usePatternStore(state => state.isLoading && state.patterns.length === 0);
  const location = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [timeFilter, setTimeFilter] = useState('Any time');
  const [sortMethod, setSortMethod] = useState('Recommended');
  const [showFilters, setShowFilters] = useState(false);

  // Paper-filter params injected from PaperStash "Find Patterns" action
  const [paperSizeFilter, setPaperSizeFilter] = useState<string | null>(null);
  const [paperTypeFilter, setPaperTypeFilter] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setPaperSizeFilter(params.get('size'));
    setPaperTypeFilter(params.get('type'));
  }, [location.search]);

  const categories = useMemo(() => {
    const preferredOrder = ['Traditional', 'Animals', 'Flowers', 'Modular', 'Geometrical', 'Nature', 'Objects'];
    const present = new Set(
      patterns
        .map(p => (typeof p.category === 'string' ? p.category.trim() : ''))
        .filter(Boolean),
    );
    const ordered = preferredOrder.filter(cat => present.has(cat));
    const extras = Array.from(present)
      .filter(cat => !preferredOrder.includes(cat))
      .sort((a, b) => a.localeCompare(b));
    return ['All', ...ordered, ...extras];
  }, [patterns]);

  useEffect(() => {
    if (categoryFilter !== 'All' && !categories.includes(categoryFilter)) {
      setCategoryFilter('All');
    }
  }, [categories, categoryFilter]);

  const difficulties = ['All', 'Beginner', 'Intermediate', 'Advanced'];
  const times = ['Any time', 'Under 10 min', '10–20 min', '20+ min'];
  const sorts = ['Recommended', 'Easiest', 'Shortest', 'Longest', 'Most steps', 'Alphabetical'];

  const filteredAndSortedPatterns = useMemo(() => {
    try {
      let result = Array.isArray(patterns) ? patterns : [];
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.trim().toLowerCase();
        result = result.filter(p =>
          p.title?.toLowerCase().includes(q) ||
          p.category?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          (Array.isArray(p.tags) && p.tags.some(t => typeof t === 'string' && t.toLowerCase().includes(q)))
        );
      }
      // Paper stash pre-filter (from PaperStash "Find Patterns for this Paper")
      if (paperSizeFilter) {
        result = result.filter(p => isSizeMatch(paperSizeFilter, p.paperSize ?? p.paper_size ?? ''));
      }
      if (paperTypeFilter) {
        result = result.filter(p => isTypeMatch(paperTypeFilter, p.paperTypeRecommendation ?? p.paper_type_recommendation ?? ''));
      }
      if (categoryFilter !== 'All') {
        result = result.filter(p => (p.category ?? '').trim().toLowerCase() === categoryFilter.toLowerCase());
      }
      if (difficultyFilter !== 'All') {
        result = result.filter(p => (p.difficulty ?? '').trim().toLowerCase() === difficultyFilter.toLowerCase());
      }
      if (timeFilter !== 'Any time') {
        result = result.filter(p => {
          const time = getEstimatedTime(p);
          if (!Number.isFinite(time)) return false;
          if (timeFilter === 'Under 10 min') return time < 10;
          if (timeFilter === '10–20 min') return time >= 10 && time <= 20;
          if (timeFilter === '20+ min') return time > 20;
          return true;
        });
      }
      if (result.length > 0) {
        result = [...result].sort((a, b) => {
          switch (sortMethod) {
            case 'Easiest': {
              const diffMap: Record<string, number> = { Beginner: 1, Intermediate: 2, Advanced: 3 };
              return (diffMap[a.difficulty] ?? 99) - (diffMap[b.difficulty] ?? 99);
            }
            case 'Shortest': return getEstimatedTime(a) - getEstimatedTime(b);
            case 'Longest': return getEstimatedTime(b) - getEstimatedTime(a);
            case 'Most steps': return (b.totalSteps || 0) - (a.totalSteps || 0);
            case 'Alphabetical': return (a.title ?? '').localeCompare(b.title ?? '');
            default: return 0;
          }
        });
      }
      return result;
    } catch (error) {
      console.error('[Browse] Failed to filter patterns', error);
      return [];
    }
  }, [debouncedSearch, categoryFilter, difficultyFilter, timeFilter, sortMethod, patterns, paperSizeFilter, paperTypeFilter]);

  const clearPaperFilter = () => {
    setPaperSizeFilter(null);
    setPaperTypeFilter(null);
    if (location.search) {
      try {
        navigate('/browse', { replace: true });
      } catch (error) {
        console.warn('[Browse] Failed to clear paper filter query params', error);
      }
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('All');
    setDifficultyFilter('All');
    setTimeFilter('Any time');
    setSortMethod('Recommended');
    clearPaperFilter();
  };

  const hasDrawerFilters = difficultyFilter !== 'All' || timeFilter !== 'Any time' || sortMethod !== 'Recommended';

  return (
    <div className="pb-32 pt-12 space-y-6 max-w-md mx-auto min-h-screen flex flex-col text-ink">
      <div className="px-5 space-y-4 shrink-0">
        <header className="space-y-4">
          <h1 className="text-3xl font-heading text-ink">Browse</h1>
          
          <div className="relative flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-light" />
              <input 
                type="text" 
                placeholder="Search patterns or tags..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-paper rounded-full py-3.5 pl-11 pr-10 text-[13px] font-medium text-ink placeholder:text-ink-light/70 shadow-sm border border-crease-light focus:outline-none focus:border-accent transition-all"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-4 top-1/2 -translate-y-1/2"
                >
                  <X className="w-4 h-4 text-ink-light hover:text-ink" />
                </button>
              )}
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              aria-label="Toggle filters"
              aria-expanded={showFilters}
              className={cn(
                 "relative w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-all shadow-sm border",
                 showFilters || hasDrawerFilters || paperSizeFilter || paperTypeFilter
                   ? "bg-ink text-paper-light border-ink"
                   : "bg-paper text-ink border-crease-light hover:border-ink/20"
              )}
            >
              <Filter className="w-5 h-5" />
              {hasDrawerFilters && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-accent" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Paper-filter active banner */}
        <AnimatePresence>
          {(paperSizeFilter || paperTypeFilter) && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-3 bg-accent/10 border border-accent/20 rounded-2xl px-4 py-3">
                <Package className="w-4 h-4 text-accent shrink-0" />
                <p className="text-[12px] font-bold text-accent flex-1">
                  Filtered by your paper
                  {paperSizeFilter && <span className="font-normal"> · {paperSizeFilter}</span>}
                  {paperTypeFilter && <span className="font-normal"> · {paperTypeFilter}</span>}
                </p>
                <button
                  onClick={clearPaperFilter}
                  aria-label="Remove paper filter"
                  className="w-6 h-6 flex items-center justify-center rounded-full bg-accent/20 text-accent hover:bg-accent/30 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-hide -mx-5 px-5">
          {categories.map((cat) => (
            <button 
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                 "whitespace-nowrap px-5 py-2.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all shadow-sm border",
                 categoryFilter === cat 
                   ? 'bg-ink text-paper-light border-ink' 
                   : 'bg-paper text-ink-light border-crease-light hover:border-ink/20 hover:text-ink'
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
               <div className="p-6 bg-paper-light rounded-[2rem] border border-crease-light shadow-inner space-y-6 mt-1 mb-4">
                  <div className="space-y-3">
                     <label className="text-[10px] uppercase font-bold tracking-widest text-ink-light">Sort By</label>
                     <div className="relative">
                        <select 
                          value={sortMethod}
                          onChange={(e) => setSortMethod(e.target.value)}
                          className="w-full appearance-none bg-paper border border-crease rounded-xl p-3 text-sm font-medium text-ink shadow-sm focus:outline-none focus:border-accent"
                        >
                           {sorts.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-light pointer-events-none" />
                     </div>
                  </div>

                  <div className="space-y-3">
                     <label className="text-[10px] uppercase font-bold tracking-widest text-ink-light">Difficulty</label>
                     <div className="flex flex-wrap gap-2">
                       {difficulties.map(diff => (
                         <button
                           key={diff}
                           onClick={() => setDifficultyFilter(diff)}
                           className={cn(
                             "px-4 py-2 rounded-lg text-xs font-bold transition-all border",
                             difficultyFilter === diff 
                               ? "bg-accent text-paper border-accent shadow-sm" 
                               : "bg-paper text-ink-light border-crease-light hover:bg-paper-light"
                           )}
                         >
                           {diff}
                         </button>
                       ))}
                     </div>
                  </div>

                  <div className="space-y-3">
                     <label className="text-[10px] uppercase font-bold tracking-widest text-ink-light">Time Required</label>
                     <div className="flex flex-wrap gap-2">
                       {times.map(t => (
                         <button
                           key={t}
                           onClick={() => setTimeFilter(t)}
                           className={cn(
                             "px-4 py-2 rounded-lg text-xs font-bold transition-all border",
                             timeFilter === t 
                               ? "bg-accent text-paper border-accent shadow-sm" 
                               : "bg-paper text-ink-light border-crease-light hover:bg-paper-light"
                           )}
                         >
                           {t}
                         </button>
                       ))}
                     </div>
                  </div>
                  
                  <div className="pt-4 border-t border-crease/50 text-right">
                     <button 
                       onClick={resetFilters}
                       className="text-[11px] font-bold text-ink-light uppercase tracking-widest hover:text-ink transition-colors px-3 py-2"
                     >
                       Reset Filters
                     </button>
                  </div>
               </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="px-5 flex-1 pb-10">
         <div className="mb-6 flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-widest font-bold text-ink-light ml-2">
               {filteredAndSortedPatterns.length} {filteredAndSortedPatterns.length === 1 ? 'Result' : 'Results'}
            </span>
         </div>

         {isLoading ? (
           <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
             {[1, 2, 3, 4].map(i => (
               <PatternCardSkeleton key={i} showActions />
             ))}
           </div>
         ) : filteredAndSortedPatterns.length > 0 ? (
           <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
             {filteredAndSortedPatterns.map(pattern => {
                const prog = data.progress[pattern.id];
                const progressPercentage = prog && pattern.totalSteps > 0
                  ? ((prog.currentStepIndex + 1) / pattern.totalSteps) * 100
                  : 0;
                return (
                  <PatternCard 
                    key={pattern.id} 
                    pattern={pattern} 
                    completed={prog?.completed}
                    progressPercentage={progressPercentage}
                    isFavorite={(data.favorites ?? []).includes(pattern.id)}
                    onToggleFavorite={() => toggleFavorite(pattern.id)}
                    showActions={true}
                  />
                )
             })}
           </div>
         ) : (
           <div className="bg-paper rounded-[2.5rem] border border-crease-light border-dashed p-10 flex flex-col items-center justify-center text-center shadow-sm mt-2">
             <div className="w-16 h-16 bg-paper-light rounded-full flex items-center justify-center mb-6 border border-crease-light">
               <Search className="w-6 h-6 text-ink-light" />
             </div>
             <h3 className="font-heading text-xl text-ink font-semibold mb-3">No patterns found</h3>
             <p className="text-[15px] font-medium text-ink-light mb-8 max-w-[200px] leading-relaxed">
               Try adjusting your search or filters to find what you're looking for.
             </p>
             <button 
               onClick={resetFilters}
               className="px-8 py-3.5 bg-ink text-paper-light rounded-full text-[11px] font-bold uppercase tracking-widest shadow-md hover:bg-ink-dark active:scale-[0.98] transition-all"
             >
               Clear Filters
             </button>
           </div>
         )}
      </div>
    </div>
  );
}

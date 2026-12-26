import { useParams, Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Heart, Clock, BarChart, FileText, Minimize2, Package, Plus, Sparkles } from 'lucide-react';
import { useProgressStore, usePatternStore, usePaperStashStore } from '../store/useAppStore';
import { cn } from '../lib/utils';
import {
  matchPaperToPattern,
  MATCH_LABELS,
  MATCH_COLORS,
  MATCH_BG,
  MATCH_DOT,
} from '../lib/paperMatcher';
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { OptimizedImage } from '../components/OptimizedImage';

export function PatternDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const data = useProgressStore();
  const { toggleFavorite, resetProgress, updateProgress  } = data;
  const { papers, addPaper } = usePaperStashStore();
  // Subscribe to the patterns array (not the getter fn) so a cold deep-link
  // re-renders once Firestore data arrives instead of staying "Pattern not found"
  const patterns = usePatternStore(state => state.patterns);

  const loading = usePatternStore(state => state.isLoading);
  const pattern = slug ? patterns.find(p => p.slug === slug) : undefined;

  if (!pattern && loading) return <p className="p-6" role="status">Finding folding pattern…</p>;

  if (!pattern) {
    return (
      <div className="p-8 text-center text-ink flex flex-col items-center justify-center min-h-screen space-y-4 bg-paper-light">
        <div className="w-16 h-16 bg-paper rounded-full flex items-center justify-center border border-crease shadow-sm">
          <span className="text-2xl opacity-50">?</span>
        </div>
        <div>
          <h1 className="text-2xl font-heading mb-1 font-bold">Pattern not found</h1>
          <p className="text-sm font-medium text-ink-light">We couldn't find the origami you're looking for.</p>
        </div>
        <Link to="/" className="px-6 py-3 bg-ink text-paper-light rounded-full text-xs font-bold uppercase tracking-widest mt-4 shadow-md hover:bg-ink-dark transition-all">Go Home</Link>
      </div>
    );
  }

  const isFavorite = (data.favorites ?? []).includes(pattern.id);
  const progress = (data.progress ?? {})[pattern.id];
  const hasProgress = progress && !progress.completed && progress.currentStepIndex > 0;
  const isCompleted = progress?.completed;

  const handleStartWithReset = (_e: React.MouseEvent) => {
    if (isCompleted || !progress) {
      resetProgress(pattern.id);
      updateProgress(pattern.id, 0, pattern.totalSteps, false);
    }
  };

  // ── Paper match ─────────────────────────────────────────────────────────────
  const matchResult = matchPaperToPattern(pattern, papers);
  const { status, recommended, suggestedSize, suggestedType } = matchResult;

  const handleQuickAdd = () => {
    addPaper({
      color: 'White',
      size: suggestedSize,
      quantity: 10,
      type: suggestedType,
      notes: `Added for ${pattern.title}`,
    });
  };

  return (
    <div className="bg-paper-light min-h-screen pb-32">
      {/* Hero image area */}
      <div
        className="relative h-80 w-full bg-paper"
      >
        <OptimizedImage
          src={(pattern.thumbnail || pattern.imageUrl || '').trim()}
          alt={pattern.title}
          slug={pattern.slug}
          category={pattern.category}
          className="absolute inset-0 w-full h-full opacity-95"
          loading="eager"
          placeholderColor={pattern.imagePlaceholder}
          generateSrcSet={true}
        />
        <div className="absolute top-4 w-full p-5 flex justify-between items-center z-10">
          <button
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-paper/70 backdrop-blur-md flex items-center justify-center text-ink shadow-sm border border-crease-light/40 active:scale-95 transition-transform"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            onClick={() => toggleFavorite(pattern.id)}
            aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            className="w-10 h-10 rounded-full bg-paper/70 backdrop-blur-md flex items-center justify-center text-ink shadow-sm border border-crease-light/40 active:scale-95 transition-transform"
          >
            <Heart className={cn('w-5 h-5 transition-colors', isFavorite && 'fill-red-500 text-red-500')} />
          </button>
        </div>

        {/* Hero gradient fades into page background */}
        <div className="absolute bottom-0 w-full h-32 bg-gradient-to-t from-paper-light to-transparent" />
      </div>

      <div className="px-5 -mt-6 relative z-20 max-w-md mx-auto space-y-8">
        <header className="space-y-2 text-center md:text-left">
          <div className="flex gap-2 justify-center md:justify-start flex-wrap">
            <span className="text-accent text-[10px] font-bold tracking-widest uppercase bg-accent-soft px-3 py-1 rounded-full border border-crease-light">{pattern.category}</span>
            {(pattern.tags ?? []).map(tag => (
              <span key={tag} className="text-ink-light opacity-80 text-[10px] font-bold tracking-widest uppercase bg-paper px-3 py-1 rounded-full border border-crease-light">
                {tag}
              </span>
            ))}
          </div>
          <h1 className="text-4xl font-heading text-ink pt-3">{pattern.title}</h1>
          <p className="text-ink-light text-sm leading-relaxed pt-2 max-w-md">{pattern.description}</p>
        </header>

        {/* Stats bar */}
        <div className="flex bg-paper rounded-[2rem] p-6 justify-between border border-crease-light shadow-sm">
          <div className="flex flex-col items-center flex-1">
            <Clock className="w-5 h-5 text-accent mb-2 opacity-80" />
            <span className="text-sm font-bold text-ink">{pattern.estimated_time_minutes ?? pattern.estimatedTimeMinutes}m</span>
            <span className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Time</span>
          </div>
          <div className="w-px bg-crease-light" />
          <div className="flex flex-col items-center flex-1">
            <BarChart className="w-5 h-5 text-accent mb-2 opacity-80" />
            <span className="text-sm font-bold text-ink">{pattern.difficulty}</span>
            <span className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Level</span>
          </div>
          <div className="w-px bg-crease-light" />
          <div className="flex flex-col items-center flex-1">
            <FileText className="w-5 h-5 text-accent mb-2 opacity-80" />
            <span className="text-sm font-bold text-ink">{pattern.totalSteps}</span>
            <span className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-1">Steps</span>
          </div>
        </div>

        {/* Requirements box */}
        <div className="bg-paper-light rounded-[2rem] p-6 border border-crease-light shadow-inner space-y-4">
          <h3 className="font-heading text-lg text-ink font-semibold">Requirements</h3>
          <div className="space-y-3">
            <div className="flex items-center text-sm gap-3">
              <div className="w-10 h-10 rounded-full bg-paper flex items-center justify-center border border-crease-light shrink-0">
                <Minimize2 className="w-4 h-4 text-ink-light" />
              </div>
              <div>
                <p className="font-bold text-ink text-xs uppercase tracking-wider">Paper Size</p>
                <p className="text-ink-light text-sm mt-0.5">{pattern.paperSize}</p>
              </div>
            </div>
            <div className="flex items-center text-sm gap-3">
              <div className="w-10 h-10 rounded-full bg-paper flex items-center justify-center border border-crease-light shrink-0">
                <FileText className="w-4 h-4 text-ink-light" />
              </div>
              <div>
                <p className="font-bold text-ink text-xs uppercase tracking-wider">Paper Type</p>
                <p className="text-ink-light text-sm mt-0.5">{pattern.paperTypeRecommendation}</p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Paper Stash Match Card ────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className={cn(
            'rounded-[2rem] p-6 border shadow-sm space-y-4',
            MATCH_BG[status]
          )}
        >
          {/* Header row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-paper/60 flex items-center justify-center border border-crease-light/50">
                <Package className="w-5 h-5 text-ink-light" />
              </div>
              <div>
                <p className="font-bold text-sm text-ink">Paper Stash Match</p>
                <p className="text-[10px] uppercase tracking-widest text-ink-light font-bold mt-0.5">
                  From your collection
                </p>
              </div>
            </div>
            <span className={cn(
              'text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border bg-paper/60',
              MATCH_COLORS[status],
              status === 'PERFECT' ? 'border-emerald-200' :
              status !== 'NONE' ? 'border-amber-200' : 'border-crease-light'
            )}>
              {MATCH_DOT[status]} {MATCH_LABELS[status]}
            </span>
          </div>

          {/* Recommended papers */}
          {recommended.length > 0 && (
            <div className="space-y-2">
              {recommended.slice(0, 3).map(({ paper, sizeMatch, typeMatch }) => (
                <div
                  key={paper.id}
                  className="flex items-center gap-3 bg-paper/60 rounded-2xl px-4 py-3 border border-crease-light/40"
                >
                  {/* Colour swatch */}
                  <div
                    className="w-8 h-8 rounded-full border border-crease-light shrink-0 shadow-sm"
                    style={{ background: paper.color.toLowerCase().startsWith('#') ? paper.color : undefined }}
                    aria-hidden="true"
                  >
                    {!paper.color.toLowerCase().startsWith('#') && (
                      <div className="w-full h-full rounded-full bg-paper-light flex items-center justify-center">
                        <span className="text-[9px] font-bold text-ink-light">
                          {paper.color.slice(0, 2).toUpperCase()}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-ink truncate">{paper.color}</p>
                    <p className="text-[10px] text-ink-light font-medium">{paper.size} · {paper.type}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <span className={cn(
                      'text-[9px] font-bold px-2 py-0.5 rounded-full',
                      sizeMatch ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                    )}>
                      {sizeMatch ? '✓ Size' : '~ Size'}
                    </span>
                    <span className={cn(
                      'text-[9px] font-bold px-2 py-0.5 rounded-full',
                      typeMatch ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                    )}>
                      {typeMatch ? '✓ Type' : '~ Type'}
                    </span>
                  </div>
                  <div className="text-right shrink-0 ml-1">
                    <span className="font-heading text-base font-bold text-ink">{paper.quantity}</span>
                    <p className="text-[9px] text-ink-light font-bold uppercase">Sheets</p>
                  </div>
                </div>
              ))}
              {recommended.length > 3 && (
                <p className="text-[11px] text-ink-light font-medium text-center pt-1">
                  +{recommended.length - 3} more in your stash
                </p>
              )}
            </div>
          )}

          {/* No match CTA */}
          {status === 'NONE' && (
            <div className="text-center space-y-3 pt-1">
              <p className="text-[13px] text-ink-light font-medium leading-relaxed">
                No matching paper found in your stash.
              </p>
              <button
                onClick={handleQuickAdd}
                className="flex items-center gap-2 mx-auto px-5 py-2.5 bg-ink text-paper-light rounded-full text-[11px] font-bold uppercase tracking-widest shadow-sm hover:bg-ink-dark active:scale-[0.98] transition-all"
                aria-label={`Quick add ${suggestedSize} ${suggestedType} paper to your stash`}
              >
                <Plus className="w-3.5 h-3.5" />
                Quick Add to Stash
              </button>
              <p className="text-[10px] text-ink-light/60 font-medium">
                Adds {suggestedSize} {suggestedType} paper (qty 10)
              </p>
            </div>
          )}

          {/* Partial match hint */}
          {(status === 'PARTIAL_SIZE' || status === 'PARTIAL_COLOR') && (
            <div className="flex items-start gap-2 bg-paper/50 rounded-2xl px-4 py-3">
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-[12px] text-ink-light font-medium leading-relaxed">
                {status === 'PARTIAL_SIZE'
                  ? `You have the right size paper but the type differs. ${pattern.paperTypeRecommendation} is recommended.`
                  : `You have the right paper type but the size differs. ${pattern.paperSize} is required.`}
              </p>
            </div>
          )}

          {/* Link to stash for any non-perfect state */}
          {status !== 'PERFECT' && (
            <Link
              to="/stash"
              className="flex items-center justify-center gap-2 text-accent text-[11px] font-bold uppercase tracking-widest pt-1 hover:opacity-70 transition-opacity"
            >
              Manage Paper Stash <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </motion.div>

        {/* Start / Continue CTA */}
        <div className="pt-4">
          <Link
            to={`/fold/${pattern.slug}`}
            onClick={handleStartWithReset}
            className="w-full flex items-center justify-center py-4 bg-ink text-paper-light rounded-[1.5rem] font-bold tracking-widest uppercase text-xs shadow-lg hover:bg-ink-dark active:scale-[0.98] transition-all"
          >
            {hasProgress ? <>Continue Folding</> : isCompleted ? <>Fold Again</> : <>Start Fold Mode</>}
            <ChevronRight className="w-4 h-4 ml-2" />
          </Link>
        </div>
      </div>
    </div>
  );
}

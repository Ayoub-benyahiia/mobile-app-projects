import React, { useState, useMemo } from 'react';
import { useDebounce } from '../hooks/useDebounce';
import {  usePaperStashStore  } from '../store/useAppStore';
import { ChevronLeft, Plus, Edit2, Trash2, X, FileText, Search, BookOpen } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Paper } from '../types';
import { cn } from '../lib/utils';
import { useModalBackHandler } from '../hooks/useModalBackHandler';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getUniqueValues(papers: Paper[], key: keyof Paper): string[] {
  const values = papers
    .map(p => String(p[key] ?? '').trim())
    .filter(Boolean);
  return Array.from(new Set(values)).sort();
}

// ─── Component ────────────────────────────────────────────────────────────────

export function PaperStash() {
  const { papers, addPaper, updatePaper, deletePaper } = usePaperStashStore();
  const navigate = useNavigate();
  const [editingPaper, setEditingPaper] = useState<Paper | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  // Intercept Android back button when paper form sheet is open
  useModalBackHandler(isAdding, () => {
    setIsAdding(false);
    setEditingPaper(null);
  });

  // ── Filters ────────────────────────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);

  const allTypes = useMemo(() => getUniqueValues(papers, 'type'), [papers]);
  const allSizes = useMemo(() => getUniqueValues(papers, 'size'), [papers]);

  const filteredPapers = useMemo(() => {
    let result = papers;
    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase();
      result = result.filter(p =>
        (p.color ?? '').toLowerCase().includes(q) ||
        (p.type ?? '').toLowerCase().includes(q) ||
        (p.size ?? '').toLowerCase().includes(q) ||
        (p.notes ?? '').toLowerCase().includes(q)
      );
    }
    if (selectedType) result = result.filter(p => p.type === selectedType);
    if (selectedSize) result = result.filter(p => p.size === selectedSize);
    return result;
  }, [papers, debouncedSearch, selectedType, selectedSize]);

  const hasActiveFilters = !!searchQuery.trim() || !!selectedType || !!selectedSize;

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedType(null);
    setSelectedSize(null);
  };

  // ── Form ───────────────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    color: '',
    size: '',
    quantity: 1,
    type: '',
    notes: '',
  });

  const handleOpenAdd = (prefill?: Partial<typeof form>) => {
    setForm({ color: '', size: '', quantity: 1, type: '', notes: '', ...(prefill ?? {}) });
    setEditingPaper(null);
    setIsAdding(true);
  };

  const handleOpenEdit = (paper: Paper) => {
    setEditingPaper(paper);
    setForm({
      color: paper.color,
      size: paper.size,
      quantity: paper.quantity,
      type: paper.type,
      notes: paper.notes || '',
    });
    setIsAdding(true);
  };

  const handleCloseForm = () => {
    setIsAdding(false);
    setEditingPaper(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = {
      color: form.color.trim(),
      size: form.size.trim(),
      type: form.type.trim(),
      quantity: Math.max(0, Number.isFinite(form.quantity) ? form.quantity : 0),
      notes: form.notes.trim(),
    };
    if (!cleaned.color || !cleaned.size || !cleaned.type) return;
    if (editingPaper) {
      updatePaper(editingPaper.id, cleaned);
    } else {
      addPaper(cleaned);
    }
    handleCloseForm();
  };

  const confirmDelete = (id: string) => {
    if (window.confirm('Are you sure you want to delete this paper?')) {
      deletePaper(id);
    }
  };

  const handleFindPatterns = (paper: Paper) => {
    const params = new URLSearchParams();
    if (paper.size) params.set('size', paper.size);
    if (paper.type) params.set('type', paper.type);
    navigate(`/browse?${params.toString()}`);
  };

  return (
    <div className="pb-32 px-5 pt-12 space-y-6 max-w-md mx-auto min-h-screen text-ink">
      {/* Header */}
      <header className="flex flex-col space-y-6">
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-paper flex items-center justify-center text-ink shadow-sm border border-crease-light active:scale-95 transition-all"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            onClick={() => handleOpenAdd()}
            aria-label="Add paper"
            className="w-10 h-10 rounded-full bg-ink text-paper-light flex items-center justify-center shadow-md active:scale-95 transition-all"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
        <div>
          <h1 className="text-3xl font-heading text-ink">Paper Stash</h1>
          <p className="text-ink-light text-sm mt-2">Manage your origami paper collection.</p>
        </div>
      </header>

      {/* Search bar */}
      {papers.length > 0 && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-light" />
            <input
              type="text"
              placeholder="Search color, type, size…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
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

          {/* Type filter chips */}
          {allTypes.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-5 px-5">
              {allTypes.map(type => (
                <button
                  key={type}
                  onClick={() => setSelectedType(selectedType === type ? null : type)}
                  className={cn(
                    'whitespace-nowrap px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all shadow-sm border shrink-0',
                    selectedType === type
                      ? 'bg-ink text-paper-light border-ink'
                      : 'bg-paper text-ink-light border-crease-light hover:border-ink/20 hover:text-ink'
                  )}
                >
                  {type}
                </button>
              ))}
            </div>
          )}

          {/* Size filter chips */}
          {allSizes.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-5 px-5">
              {allSizes.map(size => (
                <button
                  key={size}
                  onClick={() => setSelectedSize(selectedSize === size ? null : size)}
                  className={cn(
                    'whitespace-nowrap px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all shadow-sm border shrink-0',
                    selectedSize === size
                      ? 'bg-accent text-paper border-accent shadow-md'
                      : 'bg-paper text-ink-light border-crease-light hover:border-ink/20 hover:text-ink'
                  )}
                >
                  {size}
                </button>
              ))}
            </div>
          )}

          {/* Active filter summary */}
          {hasActiveFilters && (
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] uppercase tracking-widest font-bold text-ink-light">
                {filteredPapers.length} of {papers.length} papers
              </span>
              <button
                onClick={clearFilters}
                className="text-[10px] uppercase tracking-widest font-bold text-accent hover:opacity-70 transition-opacity"
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* Paper list */}
      {papers.length === 0 ? (
        <div className="bg-paper rounded-[2rem] border border-crease-light border-dashed p-10 flex flex-col items-center justify-center text-center shadow-sm py-16">
          <div className="w-16 h-16 bg-paper-light border border-crease-light rounded-full flex items-center justify-center mb-6 text-ink-light">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="font-heading text-xl text-ink font-semibold mb-2">Your stash is empty</h3>
          <p className="text-[13px] font-medium text-ink-light mb-8 leading-relaxed max-w-[220px]">
            Keep track of your origami paper colors, sizes, and types.
          </p>
          <button
            onClick={() => handleOpenAdd()}
            className="px-8 py-3.5 bg-ink text-paper-light rounded-full text-[11px] font-bold uppercase tracking-widest shadow-md hover:bg-ink-dark active:scale-[0.98] transition-all"
          >
            Add Paper
          </button>
        </div>
      ) : filteredPapers.length === 0 ? (
        <div className="bg-paper rounded-[2rem] border border-crease-light border-dashed p-10 flex flex-col items-center justify-center text-center shadow-sm">
          <Search className="w-8 h-8 text-ink-light mb-4" />
          <h3 className="font-heading text-lg text-ink font-semibold mb-2">No papers match</h3>
          <p className="text-[13px] font-medium text-ink-light mb-6">Try adjusting your search or filters.</p>
          <button onClick={clearFilters} className="px-6 py-3 bg-ink text-paper-light rounded-full text-[11px] font-bold uppercase tracking-widest shadow-md hover:bg-ink-dark active:scale-[0.98] transition-all">
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          <AnimatePresence>
            {filteredPapers.map((paper) => (
              <motion.div
                key={paper.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-paper rounded-[2rem] p-5 shadow-sm border border-crease-light relative overflow-hidden"
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1 pr-10">
                    <h3 className="font-heading font-semibold text-lg text-ink break-words leading-tight">{paper.color}</h3>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <span className="text-[10px] font-bold uppercase tracking-widest bg-paper-light px-3 py-1 rounded-full border border-crease text-ink-light">
                        {paper.size}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-widest bg-paper-light px-3 py-1 rounded-full border border-crease text-ink-light">
                        {paper.type}
                      </span>
                    </div>
                    {paper.notes && (
                      <p className="text-xs text-ink-light mt-4 line-clamp-2 leading-relaxed">
                        {paper.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end shrink-0 pl-4 border-l border-crease-light/50">
                    <span className="font-heading text-2xl font-bold text-ink">{paper.quantity}</span>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-ink-light">Sheets</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 mt-5 pt-4 border-t border-crease/50">
                  {/* Find Patterns */}
                  <button
                    onClick={() => handleFindPatterns(paper)}
                    className="flex-1 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest text-accent bg-accent/10 border border-accent/20 hover:bg-accent/20 transition-all flex justify-center items-center gap-1.5"
                    aria-label={`Find patterns for ${paper.size} ${paper.type} paper`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Find Patterns
                  </button>
                  <button
                    onClick={() => handleOpenEdit(paper)}
                    className="flex-1 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest text-ink bg-paper-light border border-crease-light hover:bg-paper transition-all flex justify-center items-center gap-1.5"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => confirmDelete(paper.id)}
                    aria-label={`Delete ${paper.color} paper`}
                    className="w-10 h-10 shrink-0 rounded-xl text-red-500 bg-red-50 border border-red-100 hover:bg-red-100 transition-all flex justify-center items-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Add / Edit form sheet */}
      <AnimatePresence>
        {isAdding && (
          <motion.div
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-[200] bg-paper-light flex flex-col md:rounded-[2.5rem] md:overflow-hidden overflow-y-auto"
          >
            <div className="sticky top-0 w-full px-6 py-5 pt-[max(1.25rem,env(safe-area-inset-top))] flex items-center justify-between bg-paper-light/90 backdrop-blur-md z-10 border-b border-crease-light">
              <h2 className="font-heading text-xl text-ink">{editingPaper ? 'Edit Paper' : 'Add Paper'}</h2>
              <button
                onClick={handleCloseForm}
                aria-label="Close paper form"
                className="w-10 h-10 rounded-full bg-paper flex items-center justify-center text-ink shadow-sm border border-crease-light active:scale-95 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-8 flex-1 max-w-md mx-auto w-full">
              <form onSubmit={handleSave} className="space-y-6">

                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-ink-light ml-2">Paper Color</label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Cherry Red, Mint Green"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    className="w-full bg-paper border border-crease rounded-2xl px-5 py-4 text-sm font-medium focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all shadow-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-ink-light ml-2">Size (cm)</label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. 15x15"
                      value={form.size}
                      onChange={(e) => setForm({ ...form, size: e.target.value })}
                      className="w-full bg-paper border border-crease rounded-2xl px-5 py-4 text-sm font-medium focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all shadow-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-ink-light ml-2">Quantity</label>
                    <input
                      required
                      type="number"
                      min="0"
                      placeholder="0"
                      value={form.quantity}
                      onChange={(e) => setForm({ ...form, quantity: Math.max(0, parseInt(e.target.value) || 0) })}
                      className="w-full bg-paper border border-crease rounded-2xl px-5 py-4 text-sm font-medium focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all shadow-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-ink-light ml-2">Paper Type</label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Kami, Foil, Kraft, Washi"
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full bg-paper border border-crease rounded-2xl px-5 py-4 text-sm font-medium focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all shadow-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-ink-light ml-2">Notes (Optional)</label>
                  <textarea
                    placeholder="Where did you buy it? What patterns is it good for?"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    rows={3}
                    className="w-full bg-paper border border-crease rounded-2xl px-5 py-4 text-sm font-medium focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all shadow-sm resize-none"
                  />
                </div>

                <div className="pt-8 pb-10">
                  <button
                    type="submit"
                    className="w-full py-4 bg-ink text-paper-light rounded-full font-bold tracking-widest uppercase text-xs shadow-md hover:bg-ink-dark transition-all active:scale-[0.98]"
                  >
                    {editingPaper ? 'Save Changes' : 'Add to Stash'}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { Paper, OrigamiPattern } from '../types';

// ─── Types ────────────────────────────────────────────────────────────────────

export type MatchStatus = 'PERFECT' | 'PARTIAL_SIZE' | 'PARTIAL_COLOR' | 'NONE';

export interface MatchedPaper {
  paper: Paper;
  sizeMatch: boolean;
  typeMatch: boolean;
}

export interface PaperMatchResult {
  status: MatchStatus;
  recommended: MatchedPaper[];
  /** Suggested paper spec to pre-fill if user wants to quick-add */
  suggestedSize: string;
  suggestedType: string;
}

// ─── Parsers ──────────────────────────────────────────────────────────────────

/**
 * Parse dimension string into { w, h } in centimetres.
 * Handles: "15x15", "15cm x 15cm", "21cm x 29.7cm", "A4", "A3"
 */
export function parseDimensions(raw: string): { w: number; h: number } | null {
  const s = raw.toLowerCase().trim();

  // Named sizes
  const namedSizes: Record<string, { w: number; h: number }> = {
    a3: { w: 29.7, h: 42 },
    a4: { w: 21, h: 29.7 },
    a5: { w: 14.8, h: 21 },
    letter: { w: 21.6, h: 27.9 },
  };
  if (namedSizes[s]) return namedSizes[s];

  // Numeric WxH — e.g. "15x15", "15 x 15", "15cm x 29.7cm"
  const match = s.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:cm)?\s*[x×]\s*([0-9]+(?:\.[0-9]+)?)\s*(?:cm)?/);
  if (match) {
    return { w: parseFloat(match[1]), h: parseFloat(match[2]) };
  }

  // Single number — assume square "15" → 15x15
  const single = s.match(/^([0-9]+(?:\.[0-9]+)?)\s*(?:cm)?$/);
  if (single) {
    const v = parseFloat(single[1]);
    return { w: v, h: v };
  }

  return null;
}

/** Check if paper size is a match for the pattern size requirement */
export function isSizeMatch(paperSize: string, patternSize: string): boolean {
  const p = parseDimensions(paperSize);
  const r = parseDimensions(patternSize);
  if (!p || !r) {
    // Fall back to string normalization
    const norm = (s: string) => s.toLowerCase().replace(/[^0-9x.]/g, '');
    return norm(paperSize) === norm(patternSize);
  }

  // Allow ±10% on each dimension, also allow rotated sheet
  const tolerance = 0.10;
  const wOk = Math.abs(p.w - r.w) / r.w <= tolerance;
  const hOk = Math.abs(p.h - r.h) / r.h <= tolerance;
  const rotated =
    Math.abs(p.w - r.h) / r.h <= tolerance &&
    Math.abs(p.h - r.w) / r.w <= tolerance;

  return (wOk && hOk) || rotated;
}

/** Check if paper size is close enough (within 25%) to count as partial */
export function isSizePartial(paperSize: string, patternSize: string): boolean {
  if (isSizeMatch(paperSize, patternSize)) return true;
  const p = parseDimensions(paperSize);
  const r = parseDimensions(patternSize);
  if (!p || !r) return false;

  const wOk = Math.abs(p.w - r.w) / r.w <= 0.25;
  const hOk = Math.abs(p.h - r.h) / r.h <= 0.25;
  return wOk && hOk;
}

/**
 * Check if paper type satisfies the pattern type recommendation.
 * Recommendation may be "Kami or Washi" — we check each token.
 */
export function isTypeMatch(paperType: string, recommendation: string): boolean {
  if (!paperType || !recommendation) return false;
  const pt = paperType.toLowerCase().trim();
  // Split recommendation by "or", ",", "/"
  const tokens = recommendation.toLowerCase().split(/\bor\b|,|\//);
  return tokens.some(t => {
    const clean = t.trim();
    return pt.includes(clean) || clean.includes(pt);
  });
}

// ─── Main matcher ─────────────────────────────────────────────────────────────

export function matchPaperToPattern(
  pattern: OrigamiPattern,
  paperStash: Paper[],
): PaperMatchResult {
  const availablePapers = paperStash.filter(p => p.quantity > 0);

  const annotated: MatchedPaper[] = availablePapers.map(paper => ({
    paper,
    sizeMatch: isSizeMatch(paper.size, pattern.paperSize),
    typeMatch: isTypeMatch(paper.type, pattern.paperTypeRecommendation),
  }));

  // PERFECT: size AND type match
  const perfect = annotated.filter(m => m.sizeMatch && m.typeMatch);
  if (perfect.length > 0) {
    return {
      status: 'PERFECT',
      recommended: perfect,
      suggestedSize: extractCanonicalSize(pattern.paperSize),
      suggestedType: extractFirstType(pattern.paperTypeRecommendation),
    };
  }

  // PARTIAL_SIZE: right size, wrong type
  const partialSize = annotated.filter(m => m.sizeMatch && !m.typeMatch);
  if (partialSize.length > 0) {
    return {
      status: 'PARTIAL_SIZE',
      recommended: partialSize,
      suggestedSize: extractCanonicalSize(pattern.paperSize),
      suggestedType: extractFirstType(pattern.paperTypeRecommendation),
    };
  }

  // PARTIAL_COLOR: right type, close-ish size
  const partialColor = annotated.filter(
    m => m.typeMatch && isSizePartial(m.paper.size, pattern.paperSize)
  );
  if (partialColor.length > 0) {
    return {
      status: 'PARTIAL_COLOR',
      recommended: partialColor,
      suggestedSize: extractCanonicalSize(pattern.paperSize),
      suggestedType: extractFirstType(pattern.paperTypeRecommendation),
    };
  }

  return {
    status: 'NONE',
    recommended: [],
    suggestedSize: extractCanonicalSize(pattern.paperSize),
    suggestedType: extractFirstType(pattern.paperTypeRecommendation),
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Produce a clean "15x15" string from a pattern paperSize field */
export function extractCanonicalSize(raw: string): string {
  const d = parseDimensions(raw);
  if (!d) return raw;
  const fmt = (n: number) => (Number.isInteger(n) ? `${n}` : `${n}`);
  return `${fmt(d.w)}x${fmt(d.h)}`;
}

/** Pull the first paper type from a recommendation string */
export function extractFirstType(rec: string): string {
  return rec.split(/\bor\b|,|\//)[0].trim();
}

// ─── Label helpers (used in UI) ───────────────────────────────────────────────

export const MATCH_LABELS: Record<MatchStatus, string> = {
  PERFECT: 'Perfect Match',
  PARTIAL_SIZE: 'Size Match',
  PARTIAL_COLOR: 'Type Match',
  NONE: 'No Match',
};

export const MATCH_COLORS: Record<MatchStatus, string> = {
  PERFECT: 'text-emerald-600',
  PARTIAL_SIZE: 'text-amber-500',
  PARTIAL_COLOR: 'text-amber-500',
  NONE: 'text-ink-light',
};

export const MATCH_BG: Record<MatchStatus, string> = {
  PERFECT: 'bg-emerald-50 border-emerald-200',
  PARTIAL_SIZE: 'bg-amber-50 border-amber-200',
  PARTIAL_COLOR: 'bg-amber-50 border-amber-200',
  NONE: 'bg-paper-light border-crease-light',
};

export const MATCH_DOT: Record<MatchStatus, string> = {
  PERFECT: '🟢',
  PARTIAL_SIZE: '🟡',
  PARTIAL_COLOR: '🟡',
  NONE: '🔴',
};

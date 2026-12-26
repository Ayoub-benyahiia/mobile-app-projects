import { collection, getDocs, getDoc, doc, query, where } from 'firebase/firestore';
import { db, authPromise } from '../lib/firebase';
import type { OrigamiPattern, OrigamiStep } from '../types';
import { storage } from '../lib/storage';
import { withTimeout } from '../lib/withTimeout';
import { PATTERNS } from '../data';

const CATALOG_KEY = 'oristep_cache_patterns';

const text = (...values: unknown[]) =>
  values.find((value): value is string => typeof value === 'string' && value.trim().length > 0)?.trim();

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function positiveNumber(value: unknown, fallback: number): number {
  const number = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function mapSteps(values: unknown): OrigamiStep[] {
  if (!Array.isArray(values)) return [];
  const steps = values.filter(value => Object.keys(record(value)).length > 0).map((value: unknown, index) => {
    const step = record(value);
    const stepNumber = positiveNumber(step.step_number ?? step.stepNumber ?? step.number, index + 1);
    const rawCrease = step.crease_type ?? step.creaseType ?? step.crease;
    const crease = rawCrease === 'Mountain' || rawCrease === 'Valley' ? rawCrease : 'None';
    return {
      stepNumber,
      step_number: stepNumber,
      title: text(step.title) ?? `Step ${index + 1}`,
      instruction: text(step.instruction, step.text, step.description) ?? '',
      creaseType: crease,
      crease_type: crease,
      imageUrl: text(step.imageUrl, step.image_url, step.image, step.url),
      hint: text(step.hint),
      tip: text(step.tip, step.hint),
      warning: text(step.warning),
      diagramPlaceholder: text(step.diagramPlaceholder, step.diagram_placeholder),
    } satisfies OrigamiStep;
  });
  return steps.sort((a, b) => a.stepNumber - b.stepNumber);
}

function mapPattern(data: Record<string, unknown>, id: string): OrigamiPattern {
  const steps = mapSteps(data.steps);
  const estimatedTime = positiveNumber(data.estimated_time_minutes ?? data.estimatedTimeMinutes ?? data.estimatedTime ?? data.time, 10);
  const paperSize = text(data.paper_size, data.paperSize, data.size) ?? '15cm x 15cm';
  const paperType = text(data.paper_type_recommendation, data.paperTypeRecommendation, data.paperType, data.paper_type) ?? 'Standard Origami Paper';
  const image = text(data.thumbnail, data.imageUrl, data.image_url, data.image);
  return {
    id,
    slug: text(data.slug) ?? id,
    title: text(data.title) ?? 'Untitled pattern',
    category: (text(data.category) ?? 'Traditional') as OrigamiPattern['category'],
    difficulty: (text(data.difficulty) ?? 'Intermediate') as OrigamiPattern['difficulty'],
    estimatedTimeMinutes: estimatedTime,
    estimated_time_minutes: estimatedTime,
    totalSteps: positiveNumber(data.total_steps ?? data.totalSteps ?? data.stepsCount, steps.length || 1),
    paperSize,
    paper_size: paperSize,
    paperTypeRecommendation: paperType,
    paper_type_recommendation: paperType,
    description: text(data.description) ?? '',
    tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    isPublished: Boolean(data.isPublished ?? data.is_published ?? true),
    isFeatured: Boolean(data.isFeatured ?? data.is_featured ?? false),
    imagePlaceholder: text(data.imagePlaceholder, data.image_placeholder, data.placeholder, data.gradient)
      ?? 'linear-gradient(135deg, #fdfbfb 0%, #ebedee 100%)',
    imageUrl: image,
    thumbnail: image,
    steps: steps.length ? steps : undefined,
  };
}

function contentError(operation: string, error: unknown) {
  console.error(`[Firestore] ${operation} failed`, error);
  const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code) : '';
  if (!navigator.onLine || code === 'unavailable' || (error instanceof Error && /network|offline|unavailable|timed out/i.test(error.message))) {
    window.dispatchEvent(new Event('oristep-network-error'));
  }
}

function cachedPatterns(): OrigamiPattern[] {
  const cached = storage.getItem<unknown>(CATALOG_KEY, null);
  if (!Array.isArray(cached)) return [];
  return cached.flatMap(value => {
    const data = record(value);
    const id = text(data.id, data.slug, data.title);
    return id ? [mapPattern(data, id)] : [];
  });
}

export async function fetchPatterns(): Promise<OrigamiPattern[]> {
  if (db) {
    try {
      await withTimeout(authPromise, 'Firebase anonymous sign-in', 8500);
      const snapshot = await withTimeout(getDocs(query(collection(db, 'patterns'))), 'Firestore collection query');
      window.dispatchEvent(new Event('oristep-network-ok'));
      if (!snapshot.empty) {
        const patterns = snapshot.docs.map(document => ({ id: document.id, data: document.data() }))
          .sort((a, b) => (Number(a.data.sortOrder) || 0) - (Number(b.data.sortOrder) || 0))
          .map(({ id, data }) => mapPattern(data, id));
        storage.setItem(CATALOG_KEY, patterns);
        return patterns;
      }
    } catch (error) {
      contentError('Catalog refresh', error);
    }
  }
  const cached = cachedPatterns();
  return cached.length ? cached : PATTERNS;
}

export async function fetchPatternSteps(patternId: string): Promise<OrigamiStep[]> {
  const cacheKey = `oristep_cache_steps_${patternId}`;
  if (db) {
    try {
      await withTimeout(authPromise, 'Firebase anonymous sign-in', 8500);
      const pattern = await withTimeout(getDoc(doc(db, 'patterns', patternId)), 'Firestore pattern lookup');
      window.dispatchEvent(new Event('oristep-network-ok'));
      let steps = mapSteps(pattern.data()?.steps);
      if (!steps.length) {
        const request = query(collection(db, 'pattern_steps'), where('patternId', '==', patternId));
        const snapshot = await withTimeout(getDocs(request), 'Firestore folding steps query');
        steps = mapSteps(snapshot.docs.map(document => document.data()));
      }
      if (steps.length) {
        storage.setItem(cacheKey, steps);
        return steps;
      }
    } catch (error) {
      contentError('Folding instructions refresh', error);
    }
  }
  return mapSteps(storage.getItem(cacheKey, null));
}

export async function fetchPrivacyPolicy(): Promise<string | null> {
  if (!db) return null;
  try {
    await withTimeout(authPromise, 'Firebase anonymous sign-in', 8500);
    const snapshot = await withTimeout(getDoc(doc(db, 'settings', 'privacy-policy')), 'Firestore privacy policy lookup');
    window.dispatchEvent(new Event('oristep-network-ok'));
    const content: unknown = snapshot.data()?.content;
    return typeof content === 'string' ? content : null;
  } catch (error) {
    contentError('Privacy policy refresh', error);
    return null;
  }
}

import { collection, getDocs, getDoc, doc, query, where, orderBy } from "firebase/firestore";
import { db, authPromise } from '../lib/firebase';
import { OrigamiPattern, OrigamiStep } from '../types';
import { storage } from '../lib/storage';
import { PATTERNS as LOCAL_FALLBACK } from '../data';
import { syncQueue } from '../lib/syncQueue';
import { syncManager } from '../lib/syncManager';

const isDev = import.meta.env.DEV;

const withTimeout = <T>(promise: Promise<T>, ms: number = 10000): Promise<T> => {
  let timeoutId: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`Firestore operation timed out after ${ms}ms`));
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timeoutId);
  });
};

export async function fetchPatterns(): Promise<OrigamiPattern[]> {
  const CACHE_KEY = 'oristep_cache_patterns';
  if (isDev) console.log("[Firestore] Starting fetchPatterns()");
  
  if (!db) {
    if (isDev) console.error("[Firestore] Database not initialized");
    return [];
  }

  try {
    await authPromise;
    if (isDev) console.log("[Firestore] Querying patterns collection");
    const patternsRef = collection(db, 'patterns');
    const q = query(patternsRef);
    const querySnapshot = await withTimeout(getDocs(q), 10000);

    if (isDev) console.log(`[Firestore] Query completed, found ${querySnapshot.docs.length} documents`);

    if (querySnapshot.empty) {
      if (isDev) console.warn("[Firestore] No patterns found in database");
      const cached = storage.getItem<OrigamiPattern[] | null>(CACHE_KEY, null);
      if (cached) {
        if (isDev) console.log("[Firestore] Cache hit - returning cached patterns");
        return cached;
      }
      if (isDev) console.log("[Firestore] Cache miss - returning empty array");
      return [];
    }

    const mappedPatterns: OrigamiPattern[] = querySnapshot.docs.map(doc => {
      const data = doc.data();
      
      const rawSteps = Array.isArray(data.steps) ? data.steps : [];
      const mappedSteps: OrigamiStep[] = rawSteps.map((s: Record<string, unknown>, idx: number) => {
        const stepNum = (s.step_number ?? s.stepNumber ?? s.number ?? (idx + 1)) as number;
        const crease = (s.crease_type ?? s.creaseType ?? s.crease ?? 'None') as OrigamiStep['creaseType'];
        const rawStepImg = s.imageUrl || s.image_url || s.image || s.url;
        const stepImg = (typeof rawStepImg === 'string' && rawStepImg.trim().length > 0) ? rawStepImg.trim() : undefined;
        return {
          stepNumber: stepNum,
          step_number: stepNum,
          title: (s.title as string) || `Step ${idx + 1}`,
          crease_type: crease,
          creaseType: crease,
          instruction: (s.instruction as string) || (s.text as string) || (s.description as string) || '',
          imageUrl: stepImg,
          hint: (s.hint as string) || undefined,
          tip: (s.tip as string) || (s.hint as string) || undefined,
          warning: (s.warning as string) || undefined,
          diagramPlaceholder: (s.diagramPlaceholder as string) || (s.diagram_placeholder as string) || undefined,
        };
      });

      const steps = mappedSteps.length > 0 ? mappedSteps : undefined;
      const estimatedTime = Number(data.estimated_time_minutes ?? data.estimatedTimeMinutes ?? data.estimatedTime ?? data.time ?? 10);
      const paperSize = data.paper_size ?? data.paperSize ?? data.size ?? '15cm x 15cm';
      const paperTypeRec = data.paper_type_recommendation ?? data.paperTypeRecommendation ?? data.paperType ?? data.paper_type ?? 'Standard Origami Paper';
      
      const rawImage = data.thumbnail || data.imageUrl || data.image_url || data.image;
      const image = (typeof rawImage === 'string' && rawImage.trim().length > 0) ? rawImage.trim() : undefined;

      const DEFAULT_GRADIENT = 'linear-gradient(135deg, #fdfbfb 0%, #ebedee 100%)';
      const rawPlaceholder = data.imagePlaceholder || data.image_placeholder || data.placeholder || data.gradient;
      const imagePlaceholder = (typeof rawPlaceholder === 'string' && rawPlaceholder.trim().length > 0) ? rawPlaceholder.trim() : DEFAULT_GRADIENT;

      const totalSteps = Number(data.total_steps ?? data.totalSteps ?? data.stepsCount ?? (steps ? steps.length : 1));

      return {
        id: doc.id,
        slug: data.slug || doc.id,
        title: data.title || '',
        category: (data.category || 'Traditional') as OrigamiPattern['category'],
        difficulty: (data.difficulty || 'Intermediate') as OrigamiPattern['difficulty'],
        estimatedTimeMinutes: estimatedTime,
        estimated_time_minutes: estimatedTime,
        totalSteps: totalSteps, 
        paperSize: paperSize,
        paper_size: paperSize,
        paperTypeRecommendation: paperTypeRec,
        paper_type_recommendation: paperTypeRec,
        description: data.description || '',
        tags: Array.isArray(data.tags) ? data.tags : [],
        isPublished: data.isPublished ?? data.is_published ?? true,
        isFeatured: data.isFeatured ?? data.is_featured ?? false,
        imagePlaceholder: imagePlaceholder,
        imageUrl: image,
        thumbnail: image,
        steps,
      };
    });
    
    // Sort manually client-side to bypass Firestore Composite Index requirement
    mappedPatterns.sort((a, b) => {
      const orderA = (querySnapshot.docs.find(d => d.id === a.id)?.data().sortOrder) || 0;
      const orderB = (querySnapshot.docs.find(d => d.id === b.id)?.data().sortOrder) || 0;
      return orderA - orderB;
    });

    // Cache the fresh data
    storage.setItem(CACHE_KEY, mappedPatterns);
    if (isDev) console.log(`[Firestore] Successfully fetched and cached ${mappedPatterns.length} patterns`);
    return mappedPatterns;

  } catch (err: unknown) {
    const error = err as Error & { code?: string };
    console.error("[Firestore] Error fetching patterns:", error.message);
    if (isDev) {
      console.error("[Firestore] Error details:", {
        message: error.message,
        code: error.code,
        stack: error.stack
      });
    }
    if (error.message?.toLowerCase().includes('network') || error.message?.toLowerCase().includes('offline')) {
      window.dispatchEvent(new Event('oristep-network-error'));
    }
    try {
      const cached = storage.getItem<OrigamiPattern[] | null>(CACHE_KEY, null);
      if (cached) {
        if (isDev) console.log("[Firestore] Error fallback - returning cached patterns");
        return cached;
      }
    } catch(e) {
      console.error("[Firestore] Cache read error during fallback:", e);
    }
    if (isDev) console.log("[Firestore] Error fallback - returning local patterns as last resort");
    return LOCAL_FALLBACK;
  }
}

export async function fetchPatternSteps(patternId: string): Promise<OrigamiStep[]> {
  const CACHE_KEY = `oristep_cache_steps_${patternId}`;
  if (isDev) console.log(`[Firestore] Starting fetchPatternSteps() for pattern: ${patternId}`);
  
  if (!db) {
    if (isDev) console.error("[Firestore] Database not initialized for fetchPatternSteps");
    return [];
  }

  try {
    await authPromise;
    // 1. Check if pattern document has embedded steps in Firestore
    const patternDocRef = doc(db, 'patterns', patternId);
    const patternSnap = await withTimeout(getDoc(patternDocRef), 10000);
    if (patternSnap.exists()) {
      const pData = patternSnap.data();
      if (Array.isArray(pData.steps) && pData.steps.length > 0) {
        const mappedEmbeddedSteps: OrigamiStep[] = pData.steps.map((s: Record<string, unknown>, idx: number) => ({
          stepNumber: (s.step_number ?? s.stepNumber ?? (idx + 1)) as number,
          step_number: (s.step_number ?? s.stepNumber ?? (idx + 1)) as number,
          title: (s.title as string) || `Step ${idx + 1}`,
          crease_type: (s.crease_type ?? s.creaseType ?? 'None') as OrigamiStep['creaseType'],
          creaseType: (s.crease_type ?? s.creaseType ?? 'None') as OrigamiStep['creaseType'],
          instruction: (s.instruction as string) || '',
          imageUrl: (s.imageUrl as string) || (s.image_url as string) || undefined,
          hint: (s.hint as string) || undefined,
          tip: (s.tip as string) || (s.hint as string) || undefined,
          warning: (s.warning as string) || undefined,
          diagramPlaceholder: (s.diagramPlaceholder as string) || undefined,
        }));
        mappedEmbeddedSteps.sort((a, b) => a.stepNumber - b.stepNumber);
        storage.setItem(CACHE_KEY, mappedEmbeddedSteps);
        return mappedEmbeddedSteps;
      }
    }

    // 2. Query pattern_steps sub-collection as secondary fallback
    const stepsRef = collection(db, 'pattern_steps');
    const q = query(stepsRef, where('patternId', '==', patternId));
    const querySnapshot = await withTimeout(getDocs(q), 10000);

    if (querySnapshot.empty) {
      if (isDev) console.warn(`[Firestore] No steps found in pattern_steps sub-collection for pattern: ${patternId}`);
      const cached = storage.getItem<OrigamiStep[] | null>(CACHE_KEY, null);
      if (cached) {
        if (isDev) console.log(`[Firestore] Cache hit for steps of pattern: ${patternId}`);
        return cached;
      }
      if (isDev) console.log(`[Firestore] Cache miss for steps of pattern: ${patternId} - returning empty array`);
      return [];
    }

    const mappedSteps: OrigamiStep[] = querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        stepNumber: data.step_number ?? data.stepNumber,
        step_number: data.step_number ?? data.stepNumber,
        title: data.title,
        crease_type: data.crease_type ?? data.creaseType ?? 'None',
        creaseType: data.crease_type ?? data.creaseType ?? 'None',
        instruction: data.instruction,
        imageUrl: data.imageUrl || data.image_url || undefined,
        hint: data.hint || undefined,
        tip: data.tip || data.hint || undefined,
        warning: data.warning || undefined,
        diagramPlaceholder: data.diagramPlaceholder || undefined,
      };
    });

    // Sort manually client-side
    mappedSteps.sort((a, b) => a.stepNumber - b.stepNumber);

    storage.setItem(CACHE_KEY, mappedSteps);
    return mappedSteps;

  } catch (err: unknown) {
    const error = err as Error & { code?: string };
    console.error(`[Firestore] Error fetching steps for pattern ${patternId}:`, error.message);
    if (isDev) {
      console.error("[Firestore] Error details:", {
        message: error.message,
        code: error.code,
        stack: error.stack
      });
    }
    if (error.message?.toLowerCase().includes('network') || error.message?.toLowerCase().includes('offline')) {
      window.dispatchEvent(new Event('oristep-network-error'));
    }
    try {
      const cached = storage.getItem<OrigamiStep[] | null>(CACHE_KEY, null);
      if (cached) {
        if (isDev) console.log(`[Firestore] Error fallback - returning cached steps for pattern: ${patternId}`);
        return cached;
      }
    } catch(e) {
      console.error("[Firestore] Cache read error during steps fallback:", e);
    }
    if (isDev) console.log(`[Firestore] Error fallback - returning empty array for steps of pattern: ${patternId} (no local fallback)`);
    return [];
  }
}

export async function fetchPrivacyPolicy(): Promise<string | null> {
  if (!db) return null;
  try {
    await authPromise;
    const docId = 'privacy-policy';
    if (isDev) console.log("[Firestore Fetch] Initiating request for document:", docId);
    const docRef = doc(db, 'settings', docId);
    const docSnap = await withTimeout(getDoc(docRef), 10000);
    if (docSnap.exists()) {
      if (isDev) console.log("[Firestore Fetch] Success raw data:", docSnap.data());
      return docSnap.data().content || null;
    }
    if (isDev) console.log("[Firestore Fetch] Document does not exist!");
    return null;
  } catch (err) {
    console.error("[Firestore Error] Privacy policy fetch failed:", err);
    return null;
  }
}

export async function syncCompletePattern(patternId: string, progressData: any) {
  const action = {
    id: `pattern_${patternId}_${Date.now()}`,
    type: 'COMPLETE_PATTERN' as const,
    payload: { patternId, ...progressData },
    timestamp: Date.now(),
    synced: false
  };
  
  await syncQueue.addToQueue(action);
  syncManager.processQueue();
}

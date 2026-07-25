import { collection, getDocs, getDoc, doc, query, where, orderBy } from "firebase/firestore";
import { db } from '../lib/firebase';
import { OrigamiPattern, OrigamiStep } from '../types';
import { storage } from '../lib/storage';

export async function fetchPatterns(): Promise<OrigamiPattern[]> {
  const CACHE_KEY = 'oristep_cache_patterns';
  console.log("[Firestore] Starting fetchPatterns()");
  
  if (!db) {
    console.error("[Firestore] Database not initialized");
    return [];
  }

  try {
    console.log("[Firestore] Querying patterns collection");
    const patternsRef = collection(db, 'patterns');
    const q = query(patternsRef);
    const querySnapshot = await getDocs(q);

    console.log(`[Firestore] Query completed, found ${querySnapshot.docs.length} documents`);

    if (querySnapshot.empty) {
      console.warn("[Firestore] No patterns found in database");
      const cached = storage.getItem<OrigamiPattern[] | null>(CACHE_KEY, null);
      if (cached) {
        console.log("[Firestore] Cache hit - returning cached patterns");
        return cached;
      }
      console.log("[Firestore] Cache miss - returning empty array");
      return [];
    }

    const mappedPatterns: OrigamiPattern[] = querySnapshot.docs.map(doc => {
      const data = doc.data();
      
      const rawSteps = Array.isArray(data.steps) ? data.steps : [];
      const mappedSteps: OrigamiStep[] = rawSteps.map((s: any, idx: number) => {
        const stepNum = s.step_number ?? s.stepNumber ?? s.number ?? (idx + 1);
        const crease = s.crease_type ?? s.creaseType ?? s.crease ?? 'None';
        const rawStepImg = s.imageUrl || s.image_url || s.image || s.url;
        const stepImg = (typeof rawStepImg === 'string' && rawStepImg.trim().length > 0) ? rawStepImg.trim() : undefined;
        return {
          stepNumber: stepNum,
          step_number: stepNum,
          title: s.title || `Step ${idx + 1}`,
          crease_type: crease,
          creaseType: crease,
          instruction: s.instruction || s.text || s.description || '',
          imageUrl: stepImg,
          hint: s.hint || undefined,
          tip: s.tip || s.hint || undefined,
          warning: s.warning || undefined,
          diagramPlaceholder: s.diagramPlaceholder || s.diagram_placeholder || undefined,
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
    console.log(`[Firestore] Successfully fetched and cached ${mappedPatterns.length} patterns`);
    return mappedPatterns;

  } catch (err: any) {
    console.error("[Firestore] Error fetching patterns:", err);
    console.error("[Firestore] Error details:", {
      message: err?.message,
      code: err?.code,
      stack: err?.stack
    });
    if (err?.message?.toLowerCase().includes('network') || err?.message?.toLowerCase().includes('offline')) {
      window.dispatchEvent(new Event('oristep-network-error'));
    }
    try {
      const cached = storage.getItem<OrigamiPattern[] | null>(CACHE_KEY, null);
      if (cached) {
        console.log("[Firestore] Error fallback - returning cached patterns");
        return cached;
      }
    } catch(e) {
      console.error("[Firestore] Cache read error during fallback:", e);
    }
    console.log("[Firestore] Error fallback - returning empty array (no local fallback)");
    return [];
  }
}

export async function fetchPatternSteps(patternId: string): Promise<OrigamiStep[]> {
  const CACHE_KEY = `oristep_cache_steps_${patternId}`;
  console.log(`[Firestore] Starting fetchPatternSteps() for pattern: ${patternId}`);
  
  if (!db) {
    console.error("[Firestore] Database not initialized for fetchPatternSteps");
    return [];
  }

  try {
    // 1. Check if pattern document has embedded steps in Firestore
    const patternDocRef = doc(db, 'patterns', patternId);
    const patternSnap = await getDoc(patternDocRef);
    if (patternSnap.exists()) {
      const pData = patternSnap.data();
      if (Array.isArray(pData.steps) && pData.steps.length > 0) {
        const mappedEmbeddedSteps: OrigamiStep[] = pData.steps.map((s: any, idx: number) => ({
          stepNumber: s.step_number ?? s.stepNumber ?? (idx + 1),
          step_number: s.step_number ?? s.stepNumber ?? (idx + 1),
          title: s.title || `Step ${idx + 1}`,
          crease_type: s.crease_type ?? s.creaseType ?? 'None',
          creaseType: s.crease_type ?? s.creaseType ?? 'None',
          instruction: s.instruction || '',
          imageUrl: s.imageUrl || s.image_url || undefined,
          hint: s.hint || undefined,
          tip: s.tip || s.hint || undefined,
          warning: s.warning || undefined,
          diagramPlaceholder: s.diagramPlaceholder || undefined,
        }));
        mappedEmbeddedSteps.sort((a, b) => a.stepNumber - b.stepNumber);
        storage.setItem(CACHE_KEY, mappedEmbeddedSteps);
        return mappedEmbeddedSteps;
      }
    }

    // 2. Query pattern_steps sub-collection as secondary fallback
    const stepsRef = collection(db, 'pattern_steps');
    const q = query(stepsRef, where('patternId', '==', patternId));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      console.warn(`[Firestore] No steps found in pattern_steps sub-collection for pattern: ${patternId}`);
      const cached = storage.getItem<OrigamiStep[] | null>(CACHE_KEY, null);
      if (cached) {
        console.log(`[Firestore] Cache hit for steps of pattern: ${patternId}`);
        return cached;
      }
      console.log(`[Firestore] Cache miss for steps of pattern: ${patternId} - returning empty array`);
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

  } catch (err: any) {
    console.error(`[Firestore] Error fetching steps for pattern ${patternId}:`, err);
    console.error("[Firestore] Error details:", {
      message: err?.message,
      code: err?.code,
      stack: err?.stack
    });
    if (err?.message?.toLowerCase().includes('network') || err?.message?.toLowerCase().includes('offline')) {
      window.dispatchEvent(new Event('oristep-network-error'));
    }
    try {
      const cached = storage.getItem<OrigamiStep[] | null>(CACHE_KEY, null);
      if (cached) {
        console.log(`[Firestore] Error fallback - returning cached steps for pattern: ${patternId}`);
        return cached;
      }
    } catch(e) {
      console.error("[Firestore] Cache read error during steps fallback:", e);
    }
    console.log(`[Firestore] Error fallback - returning empty array for steps of pattern: ${patternId} (no local fallback)`);
    return [];
  }
}

export async function fetchPrivacyPolicy(): Promise<string | null> {
  if (!db) return null;
  try {
    const docId = 'privacy-policy';
    console.log("[Firestore Fetch] Initiating request for document:", docId);
    const docRef = doc(db, 'settings', docId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      console.log("[Firestore Fetch] Success raw data:", docSnap.data());
      return docSnap.data().content || null;
    }
    console.log("[Firestore Fetch] Document does not exist!");
    return null;
  } catch (err) {
    console.error("[Firestore Error] Stack trace:", err);
    return null;
  }
}

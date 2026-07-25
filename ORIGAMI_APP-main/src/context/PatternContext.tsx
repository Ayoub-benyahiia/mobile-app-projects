import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { OrigamiPattern } from '../types';
import { fetchPatterns } from '../services/patternService';

interface PatternContextType {
  patterns: OrigamiPattern[];
  isLoading: boolean;
  error: Error | null;
  refreshPatterns: () => Promise<void>;
  getPatternById: (id: string) => OrigamiPattern | undefined;
  getPatternBySlug: (slug: string) => OrigamiPattern | undefined;
}

const PatternContext = createContext<PatternContextType | undefined>(undefined);

export function PatternProvider({ children }: { children: React.ReactNode }) {
  const [patterns, setPatterns] = useState<OrigamiPattern[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refreshPatterns = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fetched = await fetchPatterns();
      setPatterns(fetched);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err : new Error('Failed to load patterns'));
      setPatterns([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPatterns();
  }, [refreshPatterns]);

  const getPatternById = useCallback((id: string) => patterns.find(p => p.id === id), [patterns]);
  const getPatternBySlug = useCallback((slug: string) => patterns.find(p => p.slug === slug), [patterns]);

  const value = useMemo(() => ({
    patterns, isLoading, error, refreshPatterns, getPatternById, getPatternBySlug
  }), [patterns, isLoading, error, refreshPatterns, getPatternById, getPatternBySlug]);

  return (
    <PatternContext.Provider value={value}>
      {children}
    </PatternContext.Provider>
  );
}

export function usePatterns() {
  const context = useContext(PatternContext);
  if (context === undefined) {
    throw new Error('usePatterns must be used within a PatternProvider');
  }
  return context;
}

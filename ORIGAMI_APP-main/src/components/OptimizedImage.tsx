import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { getOptimizedImageSrc, getResponsiveImageUrl } from '../lib/imageHelpers';
import { OrigamiArtwork, resolveVisualGradient } from './OrigamiArtwork';

const IMAGE_LOAD_TIMEOUT_MS = 8000;

interface OptimizedImageProps {
  src?: string;
  alt?: string;
  slug?: string;
  category?: string;
  className?: string;
  artworkClassName?: string;
  placeholderColor?: string;
  generateSrcSet?: boolean;
  loading?: 'lazy' | 'eager';
  sizes?: string;
}

export function OptimizedImage({
  src,
  alt,
  slug,
  category,
  className,
  artworkClassName,
  placeholderColor,
  loading = 'lazy',
  generateSrcSet,
  sizes,
}: OptimizedImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [shouldMonitorTimeout, setShouldMonitorTimeout] = useState(loading === 'eager');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const optimizedSrc = useMemo(() => {
    try {
      return src ? getOptimizedImageSrc(src, 600) : '';
    } catch (error) {
      console.warn('[Image] Failed to resolve image source', src, error);
      return '';
    }
  }, [src]);

  const srcSet = useMemo(() => {
    if (!generateSrcSet || !optimizedSrc) return undefined;
    if (optimizedSrc.startsWith('data:') || optimizedSrc.includes('blob:')) return undefined;
    try {
      return `${getResponsiveImageUrl(optimizedSrc, 300)} 300w, ${getResponsiveImageUrl(optimizedSrc, 600)} 600w`;
    } catch (error) {
      console.warn('[Image] Failed to compute srcSet', optimizedSrc, error);
      return undefined;
    }
  }, [generateSrcSet, optimizedSrc]);

  const prevSrcRef = useRef<string>(optimizedSrc);

  useEffect(() => {
    if (prevSrcRef.current !== optimizedSrc) {
      prevSrcRef.current = optimizedSrc;
      setIsLoaded(false);
      setHasError(false);
      setShouldMonitorTimeout(loading === 'eager');
    }
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setIsLoaded(true);
      setHasError(false);
    }
  }, [optimizedSrc, loading]);

  useEffect(() => {
    if (!optimizedSrc || isLoaded || hasError || shouldMonitorTimeout) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShouldMonitorTimeout(true);
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldMonitorTimeout(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [optimizedSrc, isLoaded, hasError, shouldMonitorTimeout]);

  useEffect(() => {
    if (!optimizedSrc || isLoaded || hasError || !shouldMonitorTimeout) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setIsLoaded(true);
      return;
    }
    const timer = setTimeout(() => {
      const currentImg = imgRef.current;
      if (currentImg && currentImg.complete && currentImg.naturalWidth > 0) {
        setIsLoaded(true);
        return;
      }
      console.warn('[Image] Load timed out, showing fallback visual:', optimizedSrc);
      setHasError(true);
    }, IMAGE_LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [optimizedSrc, isLoaded, hasError, shouldMonitorTimeout]);

  const background = resolveVisualGradient(placeholderColor, category);
  const showFallback = hasError || !optimizedSrc;

  return (
    <div ref={containerRef} className={cn('relative overflow-hidden', className)} style={!isLoaded ? { background } : undefined}>
      {!isLoaded && (
        <OrigamiArtwork
          slug={slug}
          title={alt}
          category={category}
          placeholderColor={placeholderColor}
          className={cn('absolute inset-0 w-full h-full', artworkClassName)}
        />
      )}
      {!showFallback && (
        <motion.img
          ref={imgRef}
          src={optimizedSrc}
          srcSet={srcSet}
          sizes={sizes}
          alt={alt}
          loading={loading}
          initial={{ opacity: 0 }}
          animate={{ opacity: isLoaded ? 1 : 0 }}
          transition={{ duration: 0.35 }}
          onLoad={() => setIsLoaded(true)}
          onError={() => {
            console.warn('[Image] Failed to load remote image, showing fallback visual:', optimizedSrc);
            setHasError(true);
          }}
          className="absolute inset-0 w-full h-full object-cover mix-blend-inherit"
        />
      )}
    </div>
  );
}

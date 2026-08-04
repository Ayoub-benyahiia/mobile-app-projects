import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { getResponsiveImageUrl } from '../lib/imageHelpers';
import { ImageOff } from 'lucide-react';

interface OptimizedImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'srcSet'> {
  src?: string;
  placeholderColor?: string;
  generateSrcSet?: boolean;
}

export function OptimizedImage({ 
  src, 
  alt, 
  className, 
  placeholderColor, 
  loading = 'lazy',
  generateSrcSet,
  sizes,
  ...props 
}: OptimizedImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  const defaultGradient = 'linear-gradient(135deg, #fdfbfb 0%, #ebedee 100%)';
  const background = placeholderColor && placeholderColor.trim() ? placeholderColor.trim() : defaultGradient;

  useEffect(() => {
    setIsLoaded(false);
    setHasError(false);
  }, [src]);

  const srcSet = generateSrcSet && src && !src.startsWith('data:') && !src.includes('blob:')
    ? `${getResponsiveImageUrl(src, 300)} 300w, ${getResponsiveImageUrl(src, 600)} 600w`
    : undefined;

  return (
    <div className={cn("relative overflow-hidden", className)} style={!isLoaded ? { background } : undefined}>
      {hasError || !src ? (
        <div className="absolute inset-0 flex items-center justify-center p-4">
          {alt ? (
            <span className="text-ink opacity-30 font-bold text-lg text-center leading-tight line-clamp-2">
              {alt}
            </span>
          ) : (
            <ImageOff className="w-1/4 h-1/4 text-ink opacity-20" />
          )}
        </div>
      ) : (
        <motion.img
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          alt={alt}
          loading={loading}
          initial={{ opacity: 0 }}
          animate={{ opacity: isLoaded ? 1 : 0 }}
          transition={{ duration: 0.4 }}
          onLoad={() => setIsLoaded(true)}
          onError={() => setHasError(true)}
          className="absolute inset-0 w-full h-full object-cover mix-blend-inherit"
          {...props}
        />
      )}
    </div>
  );
}

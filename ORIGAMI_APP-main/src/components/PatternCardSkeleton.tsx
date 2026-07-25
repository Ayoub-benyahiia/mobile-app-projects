import React from 'react';
import { cn } from '../lib/utils';

interface PatternCardSkeletonProps {
  featured?: boolean;
  showActions?: boolean;
  className?: string;
}

export function PatternCardSkeleton({ featured, showActions, className }: PatternCardSkeletonProps) {
  return (
    <div className={cn("block h-full", className)}>
      <div 
        className={cn(
          "relative overflow-hidden rounded-[2rem] bg-paper border border-crease-light shadow-sm flex flex-col h-full",
          featured ? "aspect-[4/3]" : (showActions ? "aspect-[3/4]" : "aspect-[3/3]")
        )}
      >
        {/* Skeleton gradient background */}
        <div className="absolute inset-0 bg-paper-light animate-pulse" />
        
        {/* Skeleton content */}
        <div className="relative z-10 p-5 flex flex-col justify-between h-full">
          <div className="flex justify-between items-start">
            <div className="w-20 h-6 bg-crease-light/50 rounded-full animate-pulse" />
            <div className="flex gap-2">
              <div className="w-8 h-8 rounded-full bg-crease-light/50 animate-pulse" />
            </div>
          </div>
          
          <div className="space-y-2 mt-auto">
            <div className="h-6 bg-crease-light/50 rounded-lg animate-pulse w-3/4" />
            <div className="h-4 bg-crease-light/50 rounded-lg animate-pulse w-1/2" />
            
            {showActions && (
              <div className="pt-3 mt-3 border-t border-crease/50">
                <div className="h-10 bg-crease-light/50 rounded-full animate-pulse" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

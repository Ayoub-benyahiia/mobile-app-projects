import React, { useState, useRef, useEffect } from 'react';
import DOMPurify from 'dompurify';
import { Lesson } from '../../types';
import { Clock, CheckCircle, ChevronLeft, BookOpen, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';

interface LessonReaderProps {
  lesson: Lesson;
  onComplete: () => void;
  isCompleted?: boolean;
}

// Very basic markdown to HTML for this specific feature
const renderContent = (content: string) => {
  let html = content
    .replace(/^# (.*$)/gim, '<h1 class="text-3xl font-bold mb-4 mt-6">$1</h1>')
    .replace(/^## (.*$)/gim, '<h2 class="text-xl font-semibold mb-3 mt-5">$1</h2>')
    .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/gim, '<em>$1</em>')
    .replace(/`(.*?)`/gim, '<code class="bg-paper border border-crease px-1 py-0.5 rounded text-sm">$1</code>')
    .replace(/^\* (.*$)/gim, '<li class="ml-4 list-disc">$1</li>')
    .replace(/\n\n/gim, '<br/><br/>');
  return { __html: DOMPurify.sanitize(html) };
};

export function LessonReader({ lesson, onComplete, isCompleted }: LessonReaderProps) {
  const navigate = useNavigate();
  const [completing, setCompleting] = useState(false);
  const [coverImgError, setCoverImgError] = useState(false);
  const completeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (completeTimerRef.current !== null) clearTimeout(completeTimerRef.current);
    };
  }, []);

  const handleComplete = () => {
    if (isCompleted || completing) return;
    setCompleting(true);
    completeTimerRef.current = setTimeout(() => {
      completeTimerRef.current = null;
      onComplete();
      setCompleting(false);
    }, 600);
  };

  return (
    <div className="flex flex-col min-h-full pb-32 bg-paper-light">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center p-4 pt-[max(1rem,env(safe-area-inset-top))] bg-paper-light/90 backdrop-blur border-b border-crease-light">
        <button 
          onClick={() => navigate('/academy')}
          aria-label="Back to Academy"
          className="p-2 -ml-2 rounded-full hover:bg-paper transition-colors"
        >
          <ChevronLeft className="w-6 h-6 text-ink-light" />
        </button>
        <span className="ml-2 font-semibold text-ink truncate flex-1">{lesson.title}</span>
      </div>

      {Boolean((lesson.imageUrl || lesson.coverImage) && !coverImgError) ? (
        <div className="w-full h-48 md:h-64 overflow-hidden relative">
          <img 
            src={lesson.imageUrl || lesson.coverImage} 
            alt={lesson.title} 
            className="w-full h-full object-cover"
            onError={() => setCoverImgError(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4">
            <div className="flex items-center space-x-2 mb-2">
              <span className="text-[10px] uppercase tracking-wider font-bold bg-accent/90 text-white px-2 py-1 rounded">
                {(lesson.category ?? '').replace('_', ' ')}
              </span>
              <div className="flex items-center text-white/90 text-xs font-medium">
                <Clock className="w-3.5 h-3.5 mr-1" />
                {lesson.readingTimeMinutes} min read
              </div>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-white shadow-sm">{lesson.title}</h1>
          </div>
        </div>
      ) : (
        <div className="w-full bg-gradient-to-br from-accent/10 to-paper-light p-6 md:p-8 border-b border-crease">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center space-x-2">
              <span className="text-[10px] uppercase tracking-wider font-bold bg-accent text-white px-2 py-1 rounded">
                {(lesson.category ?? '').replace('_', ' ')}
              </span>
              <div className="flex items-center text-ink-light text-xs font-medium">
                <Clock className="w-3.5 h-3.5 mr-1" />
                {lesson.readingTimeMinutes} min read
              </div>
            </div>
            <div className="p-2 bg-accent/10 rounded-lg">
              <BookOpen className="w-5 h-5 text-accent" />
            </div>
          </div>
          <div className="flex items-start space-x-4">
            <div className="p-3 bg-gradient-to-br from-accent to-accent/80 rounded-xl shadow-lg">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <h1 className="text-2xl md:text-3xl font-bold text-ink leading-tight">{lesson.title}</h1>
            </div>
          </div>
        </div>
      )}

      <div className="p-5 md:p-8 flex-1">
        <div 
          className="text-ink leading-relaxed"
          dangerouslySetInnerHTML={renderContent(lesson.content ?? '')} 
        />
      </div>

      <div className="px-5 pb-8 pt-4">
        <button
          onClick={handleComplete}
          disabled={isCompleted || completing}
          className="relative w-full overflow-hidden flex items-center justify-center p-4 rounded-xl font-bold text-white transition-all disabled:opacity-100"
          style={{
            backgroundColor: isCompleted ? '#10b981' : 'var(--color-accent)'
          }}
        >
          {completing && (
            <motion.div 
              className="absolute inset-0 bg-emerald-500 origin-left"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.5 }}
            />
          )}
          <span className="relative z-10 flex items-center">
            {isCompleted ? (
              <>
                <CheckCircle className="w-5 h-5 mr-2" />
                Lesson Completed
              </>
            ) : (
              `Complete & Earn ${lesson.xpReward} XP`
            )}
          </span>
        </button>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { LessonReader } from '../components/academy/LessonReader';
import { academyLessons } from '../data/academyData';
import { getLessons } from '../services/lessonService';
import { useProgressStore } from '../store/useAppStore';
import { Lesson } from '../types';
import { Loader2 } from 'lucide-react';

export function LessonPage() {
  const { id } = useParams();
  const { academy, completeLesson } = useProgressStore();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function fetchLessons() {
      setLoading(true);
      try {
        const lessonsData = await getLessons();
        if (active) setLessons(lessonsData);
      } catch (error) {
        console.error('[Academy] Could not load lessons', error);
        if (active) setLessons(academyLessons);
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchLessons();
    return () => { active = false; };
  }, []);

  const lesson = lessons.find(l => l.id === id);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-paper-light">
        <Loader2 className="w-8 h-8 text-accent animate-spin" />
      </div>
    );
  }

  if (!lesson) {
    return (
      <section className="p-8 text-center">
        <h1 className="text-xl font-bold">Lesson unavailable</h1>
        <Link className="mt-4 inline-block underline" to="/academy">Back to Academy</Link>
      </section>
    );
  }

  const isCompleted = academy?.completedLessons?.includes(lesson.id);

  return (
    <LessonReader 
      lesson={lesson} 
      isCompleted={isCompleted}
      onComplete={() => completeLesson(lesson.id, lesson.xpReward)}
    />
  );
}

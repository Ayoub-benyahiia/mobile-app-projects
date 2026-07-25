import React, { useState, useEffect } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { LessonReader } from '../components/academy/LessonReader';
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
    async function fetchLessons() {
      setLoading(true);
      try {
        const lessonsData = await getLessons();
        setLessons(lessonsData);
      } catch (error) {
        console.error('Failed to fetch lessons:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchLessons();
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
    return <Navigate to="/academy" replace />;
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

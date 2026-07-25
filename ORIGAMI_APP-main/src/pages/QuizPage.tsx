import React, { useState, useEffect } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { QuizRunner } from '../components/academy/QuizRunner';
import { getQuizzes } from '../services/quizService';
import { useProgressStore } from '../store/useAppStore';
import { Quiz } from '../types';
import { Loader2 } from 'lucide-react';

export function QuizPage() {
  const { id } = useParams();
  const { academy, completeQuiz } = useProgressStore();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchQuizzes() {
      setLoading(true);
      try {
        const quizzesData = await getQuizzes();
        setQuizzes(quizzesData);
      } catch (error) {
        console.error('Failed to fetch quizzes:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchQuizzes();
  }, []);

  const quiz = quizzes.find(q => q.id === id);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-paper-light">
        <Loader2 className="w-8 h-8 text-accent animate-spin" />
      </div>
    );
  }

  if (!quiz) {
    return <Navigate to="/academy" replace />;
  }

  const bestScore = academy?.quizScores?.[quiz.id] || 0;
  const xpReward = typeof quiz.xp === 'number' ? quiz.xp : (quiz.xpReward || 100);

  return (
    <QuizRunner 
      quiz={quiz} 
      bestScore={bestScore}
      onComplete={(score) => completeQuiz(quiz.id, score, xpReward)}
    />
  );
}

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { QuizRunner } from '../components/academy/QuizRunner';
import { academyQuizzes } from '../data/academyData';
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
    let active = true;
    async function fetchQuizzes() {
      setLoading(true);
      try {
        const quizzesData = await getQuizzes();
        if (active) setQuizzes(quizzesData);
      } catch (error) {
        console.error('[Academy] Could not load quizzes', error);
        if (active) setQuizzes(academyQuizzes);
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchQuizzes();
    return () => { active = false; };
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
    return (
      <section className="p-8 text-center">
        <h1 className="text-xl font-bold">Quiz unavailable</h1>
        <Link className="mt-4 inline-block underline" to="/academy">Back to Academy</Link>
      </section>
    );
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

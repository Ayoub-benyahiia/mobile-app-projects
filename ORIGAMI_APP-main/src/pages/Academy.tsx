import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProgressStore } from '../store/useAppStore';
import { getLessons } from '../services/lessonService';
import { getQuizzes } from '../services/quizService';
import { academyLessons, academyQuizzes } from '../data/academyData';
import { GraduationCap, CheckCircle, BookOpen, Clock, Award, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { LessonCategory, Lesson, Quiz } from '../types';

export function Academy() {
  const navigate = useNavigate();
  const { academy } = useProgressStore();
  const [activeTab, setActiveTab] = useState<'LESSONS' | 'QUIZZES'>('LESSONS');
  const [activeCategory, setActiveCategory] = useState<LessonCategory | 'ALL'>('ALL');
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [failedLessonImages, setFailedLessonImages] = useState<Record<string, boolean>>({});

  const categories: { label: string, value: LessonCategory | 'ALL' }[] = [
    { label: 'All', value: 'ALL' },
    { label: 'Fold Symbols', value: 'FOLD_SYMBOLS' },
    { label: 'Paper Types', value: 'PAPER_TYPES' },
    { label: 'Techniques', value: 'TECHNIQUES' },
  ];

  const filteredLessons = lessons.filter(lesson =>
    activeCategory === 'ALL' || lesson.category === activeCategory
  );

  // Dedicated state for when the whole Academy is empty (vs a single empty collection)
  const bothEmpty = lessons.length === 0 && quizzes.length === 0;

  // Empty-state card — mirrors the Browse page's empty-state design language
  function AcademyEmptyState({ icon: Icon, title, message }: { icon: React.ElementType; title: string; message: string }) {
    return (
      <div className="bg-paper rounded-[2.5rem] border border-crease-light border-dashed p-10 flex flex-col items-center justify-center text-center shadow-sm">
        <div className="w-16 h-16 bg-paper-light rounded-full flex items-center justify-center mb-6 border border-crease-light">
          <Icon className="w-6 h-6 text-ink-light" />
        </div>
        <h3 className="font-heading text-xl text-ink font-semibold mb-3">{title}</h3>
        <p className="text-[15px] font-medium text-ink-light max-w-[220px] leading-relaxed">
          {message}
        </p>
      </div>
    );
  }

  useEffect(() => {
    let active = true;
    async function fetchAcademyData() {
      try {
        const [lessonsData, quizzesData] = await Promise.all([getLessons(), getQuizzes()]);
        if (active) {
          setLessons(lessonsData);
          setQuizzes(quizzesData);
        }
      } catch (error) {
        console.error('[Academy] Could not load content', error);
        if (active) {
          setLessons(academyLessons);
          setQuizzes(academyQuizzes);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchAcademyData();
    return () => { active = false; };
  }, []);

  return (
    <div className="flex flex-col min-h-full pb-20 bg-paper-light">
      {/* Header Profile Section */}
      <div className="pt-10 pb-6 px-5 bg-gradient-to-br from-accent/20 to-paper-light border-b border-crease">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 bg-accent text-white rounded-full flex items-center justify-center shadow-lg border-4 border-paper">
            <GraduationCap className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-ink">Oristep Academy</h1>
            <p className="text-sm font-medium text-ink-light flex items-center mt-1">
              <Award className="w-4 h-4 mr-1 text-accent" />
              <span className="text-accent font-bold">{academy?.totalXP || 0}</span> XP Earned
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex p-2 m-4 bg-paper rounded-2xl border border-crease">
        <button
          onClick={() => setActiveTab('LESSONS')}
          className={cn(
            "flex-1 py-2 text-sm font-bold rounded-xl transition-all",
            activeTab === 'LESSONS' ? "bg-accent text-white shadow-md" : "text-ink-light hover:text-ink"
          )}
        >
          Lessons
        </button>
        <button
          onClick={() => setActiveTab('QUIZZES')}
          className={cn(
            "flex-1 py-2 text-sm font-bold rounded-xl transition-all",
            activeTab === 'QUIZZES' ? "bg-accent text-white shadow-md" : "text-ink-light hover:text-ink"
          )}
        >
          Quizzes
        </button>
      </div>

      <div className="px-4">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-accent animate-spin" />
          </div>
        ) : activeTab === 'LESSONS' ? (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            {lessons.length === 0 ? (
              bothEmpty ? (
                <AcademyEmptyState
                  icon={GraduationCap}
                  title="The Academy is empty for now"
                  message="New lessons and quizzes are on the way. Check back soon!"
                />
              ) : (
                <AcademyEmptyState
                  icon={BookOpen}
                  title="No lessons available yet"
                  message="New lessons are on the way. Check back soon to keep learning!"
                />
              )
            ) : (
              <>
                {/* Category Filter */}
                <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-hide">
                  {categories.map(cat => (
                    <button
                      key={cat.value}
                      onClick={() => setActiveCategory(cat.value)}
                      className={cn(
                        "px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors",
                        activeCategory === cat.value
                          ? "bg-ink text-paper-light"
                          : "bg-paper text-ink border border-crease"
                      )}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Lessons List */}
                {filteredLessons.length === 0 ? (
                  <AcademyEmptyState
                    icon={BookOpen}
                    title="No lessons in this category"
                    message="Try another category to discover more lessons."
                  />
                ) : (
                  <div className="grid gap-4 mt-4 pb-8">
                    {filteredLessons.map((lesson, idx) => {
                      const isCompleted = academy?.completedLessons?.includes(lesson.id);
                      const hasImage = Boolean((lesson.imageUrl || lesson.coverImage) && !failedLessonImages[lesson.id]);

                      return (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.05 }}
                          key={lesson.id}
                          onClick={() => navigate(`/academy/lesson/${lesson.id}`)}
                          className="relative overflow-hidden bg-paper rounded-2xl border border-crease p-4 cursor-pointer hover:border-accent/50 transition-colors shadow-sm"
                        >
                          <div className="flex space-x-4">
                            {hasImage ? (
                              <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0">
                                <img
                                  src={lesson.imageUrl || lesson.coverImage}
                                  alt={lesson.title}
                                  className="w-full h-full object-cover"
                                  onError={() => setFailedLessonImages(prev => ({ ...prev, [lesson.id]: true }))}
                                />
                              </div>
                            ) : (
                              <div className="w-20 h-20 rounded-xl bg-accent/10 flex items-center justify-center shrink-0">
                                <BookOpen className="w-8 h-8 text-accent" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                              <h3 className="text-lg font-bold text-ink leading-tight mb-1 truncate">{lesson.title}</h3>
                              <div className="flex items-center text-xs text-ink-light font-medium space-x-3">
                                <span className="flex items-center">
                                  <Clock className="w-3.5 h-3.5 mr-1" />
                                  {lesson.readingTimeMinutes}m
                                </span>
                                <span className="flex items-center text-accent">
                                  <Award className="w-3.5 h-3.5 mr-1" />
                                  +{lesson.xpReward} XP
                                </span>
                              </div>
                            </div>
                          </div>
                          {isCompleted && (
                            <div className="absolute top-3 right-3 bg-emerald-50 text-emerald-500 rounded-full p-1 border border-emerald-200 shadow-sm">
                              <CheckCircle className="w-4 h-4" />
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </motion.div>
        ) : quizzes.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            {bothEmpty ? (
              <AcademyEmptyState
                icon={GraduationCap}
                title="The Academy is empty for now"
                message="New lessons and quizzes are on the way. Check back soon!"
              />
            ) : (
              <AcademyEmptyState
                icon={GraduationCap}
                title="No quizzes available yet"
                message="Quizzes are coming soon. Keep folding and check back later!"
              />
            )}
          </motion.div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="grid gap-4 mt-2 pb-8"
          >
            {quizzes.map((quiz, idx) => {
              const bestScore = academy?.quizScores?.[quiz.id] || 0;
              const totalQuestions = (Array.isArray(quiz.questions) && quiz.questions.length > 0)
                ? quiz.questions.length
                : ((quiz.question || (quiz as { text?: string }).text || quiz.title) ? 1 : 0);
              const isPerfect = bestScore === totalQuestions && totalQuestions > 0;
              const xpReward = typeof quiz.xp === 'number' ? quiz.xp : (quiz.xpReward || 100);

              return (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  key={quiz.id}
                  onClick={() => navigate(`/academy/quiz/${quiz.id}`)}
                  className={cn(
                    "relative p-5 rounded-2xl border cursor-pointer transition-colors shadow-sm",
                    isPerfect ? "bg-emerald-50/50 border-emerald-200 hover:border-emerald-400" : "bg-paper border-crease hover:border-accent/50"
                  )}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      <div className={cn("p-2 rounded-xl", isPerfect ? "bg-emerald-100 text-emerald-600" : "bg-accent/10 text-accent")}>
                        <BookOpen className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-ink">{quiz.title || quiz.question || "Quiz Origami"}</h3>
                        <p className="text-sm text-ink-light">{quiz.description || quiz.question || ""}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-4">
                    <div className="text-xs font-bold text-ink-light flex items-center">
                       <Award className="w-4 h-4 mr-1 text-accent" /> 
                       +{xpReward} XP for 100%
                    </div>
                    {bestScore > 0 && (
                      <span className={cn("text-xs font-bold px-2 py-1 rounded-md", isPerfect ? "bg-emerald-100 text-emerald-700" : "bg-orange-100 text-orange-700")}>
                        Best: {bestScore}/{totalQuestions}
                      </span>
                    )}
                  </div>
                  {isPerfect && (
                    <div className="absolute -top-2 -right-2 bg-emerald-500 text-white rounded-full p-1 border-2 border-paper shadow-md">
                      <CheckCircle className="w-4 h-4" />
                    </div>
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </div>
    </div>
  );
}

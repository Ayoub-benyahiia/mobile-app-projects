import React, { useState, useMemo } from 'react';
import { Quiz } from '../../types';
import { ChevronLeft, Check, X, Award } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';

interface QuizRunnerProps {
  quiz: Quiz;
  onComplete: (score: number) => void;
  bestScore?: number;
}

export function QuizRunner({ quiz, onComplete, bestScore = 0 }: QuizRunnerProps) {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [showExplanation, setShowExplanation] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  // Normalize questions array to handle both multi-question and single-question quiz documents
  const questionsList = useMemo(() => {
    if (Array.isArray(quiz?.questions) && quiz.questions.length > 0) {
      const playable = quiz.questions.filter(question =>
        question && Array.isArray(question.options) && question.options.some(option => option != null),
      );
      if (playable.length > 0) return playable;
    }
    const qText = quiz?.question || (quiz as { text?: string })?.text || quiz?.title;
    if (typeof qText === 'string' && Array.isArray(quiz.options) && quiz.options.some(option => option != null)) {
      return [{
        id: quiz.id || 'q1',
        text: qText,
        question: qText,
        options: Array.isArray(quiz.options) ? quiz.options : [],
        correctOptionIndex: quiz.correctOptionIndex ?? 0,
        explanation: quiz.explanation || ''
      }];
    }
    return [];
  }, [quiz]);

  const question = questionsList[currentStep];
  const totalQuestions = questionsList.length;
  const progress = totalQuestions > 0 ? ((currentStep) / totalQuestions) * 100 : 0;

  // Helper function to safely get option text
  const getOptionText = (opt: any): string => {
    if (!opt) return '';
    if (typeof opt === 'string') return opt;
    return typeof opt.text === 'string' ? opt.text : typeof opt.label === 'string' ? opt.label : '';
  };

  // Helper to safely get question text
  const getQuestionText = (q: any): string => {
    if (!q) return '';
    return typeof q.question === 'string' ? q.question : typeof q.text === 'string' ? q.text : '';
  };

  // Ensure options array is safe and normalized
  const safeOptions = Array.isArray(question?.options) ? question.options : [];
  const normalizedOptions = safeOptions.map((opt: unknown, idx: number) => {
    const correctIdx = question.correctOptionIndex ?? 0;
    if (typeof opt === 'string') {
      return {
        id: `opt-${idx}`,
        text: opt,
        isCorrect: idx === correctIdx,
        explanation: typeof question.explanation === 'string' ? question.explanation : undefined,
      };
    }
    const optObj = opt as { id?: string; text?: string; isCorrect?: boolean; explanation?: string };
    return {
      id: optObj?.id || `opt-${idx}`,
      text: getOptionText(optObj),
      isCorrect: typeof optObj?.isCorrect === 'boolean' ? optObj.isCorrect : idx === correctIdx,
      explanation: typeof optObj?.explanation === 'string' ? optObj.explanation : typeof question.explanation === 'string' ? question.explanation : undefined,
    };
  });

  const handleOptionSelect = (optionId: string) => {
    if (showExplanation) return;
    
    setSelectedOptionId(optionId);
    setShowExplanation(true);
    
    const option = normalizedOptions.find(o => o.id === optionId);
    if (option?.isCorrect) {
      setScore(s => s + 1);
    }
  };

  const handleNext = () => {
    if (currentStep < totalQuestions - 1) {
      setCurrentStep(s => s + 1);
      setSelectedOptionId(null);
      setShowExplanation(false);
    } else {
      setIsFinished(true);
      onComplete(score);
    }
  };

  // Handle empty questions list
  if (totalQuestions === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-full p-6 pb-32 bg-paper-light text-center">
        <div className="bg-paper p-8 rounded-3xl shadow-xl border border-crease w-full max-w-sm">
          <h2 className="text-2xl font-bold text-ink mb-4">No Questions Available</h2>
          <p className="text-ink-light mb-6">This quiz doesn't have any questions yet.</p>
          <button
            onClick={() => navigate('/academy')}
            className="w-full bg-accent text-white py-4 rounded-xl font-bold hover:bg-accent/90 transition-colors"
          >
            Back to Academy
          </button>
        </div>
      </div>
    );
  }

  if (isFinished) {
    const finalScore = score + (selectedOptionId && normalizedOptions.find(o => o.id === selectedOptionId)?.isCorrect ? 1 : 0);
    // Note: The score was updated during handleOptionSelect, so 'score' is accurate here
    const percentage = Math.round((score / totalQuestions) * 100);
    const perfect = score === totalQuestions;
    const xpReward = typeof quiz.xp === 'number' ? quiz.xp : (quiz.xpReward || 100);
    const earnedXP = perfect && bestScore < totalQuestions ? xpReward : 0;

    return (
      <div className="flex flex-col items-center justify-center min-h-full p-6 pb-32 bg-paper-light text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", bounce: 0.5 }}
          className="bg-paper p-8 rounded-3xl shadow-xl border border-crease w-full max-w-sm"
        >
          <div className="w-20 h-20 mx-auto bg-accent/10 rounded-full flex items-center justify-center mb-6">
            <Award className="w-10 h-10 text-accent" />
          </div>
          <h2 className="text-3xl font-bold text-ink mb-2">Quiz Complete!</h2>
          <p className="text-ink-light mb-8">You scored {score} out of {totalQuestions}</p>

          <div className="space-y-4">
            <div className="bg-paper-light p-4 rounded-xl border border-crease flex justify-between items-center">
              <span className="font-semibold text-ink-light">Accuracy</span>
              <span className={cn("font-bold", perfect ? "text-emerald-500" : "text-ink")}>{percentage}%</span>
            </div>
            
            <div className="bg-paper-light p-4 rounded-xl border border-crease flex justify-between items-center">
              <span className="font-semibold text-ink-light">XP Earned</span>
              <span className="font-bold text-accent">+{earnedXP} XP</span>
            </div>
          </div>

          <button
            onClick={() => navigate('/academy')}
            className="w-full mt-8 bg-accent text-white py-4 rounded-xl font-bold hover:bg-accent/90 transition-colors"
          >
            Back to Academy
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full pb-32 bg-paper-light">
      {/* Header & Progress */}
      <div className="p-4 pt-[max(1rem,env(safe-area-inset-top))] bg-paper-light/90 backdrop-blur border-b border-crease-light sticky top-0 z-10">
        <div className="flex items-center mb-4">
          <button 
            onClick={() => navigate('/academy')}
            aria-label="Back to Academy"
            className="p-2 -ml-2 rounded-full hover:bg-paper transition-colors"
          >
            <ChevronLeft className="w-6 h-6 text-ink-light" />
          </button>
          <div className="ml-2 font-semibold text-ink truncate flex-1 text-center pr-8">
            Question {currentStep + 1} of {totalQuestions}
          </div>
        </div>
        <div className="w-full h-2 bg-crease rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-accent"
            initial={{ width: `${progress}%` }}
            animate={{ width: `${((currentStep + 1) / totalQuestions) * 100}%` }}
          />
        </div>
      </div>

      <div className="flex-1 p-5 md:p-8 flex flex-col">
        <h2 className="text-2xl font-bold text-ink mb-8">{getQuestionText(question)}</h2>

        <div className="space-y-3 flex-1">
          <AnimatePresence>
            {normalizedOptions.map((option) => {
              const isSelected = selectedOptionId === option.id;
              const showCorrectness = showExplanation;
              let optionClass = "bg-paper border-crease hover:border-accent/50 text-ink";
              
              if (showCorrectness) {
                if (option.isCorrect) {
                  optionClass = "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200";
                } else if (isSelected && !option.isCorrect) {
                  optionClass = "bg-red-50 dark:bg-red-950/50 border-red-500 text-red-900 dark:text-red-200";
                } else {
                  optionClass = "bg-paper border-crease opacity-50";
                }
              }

              return (
                <motion.button
                  key={option.id}
                  onClick={() => handleOptionSelect(option.id)}
                  disabled={showExplanation}
                  className={cn(
                    "w-full p-4 rounded-xl border-2 text-left flex items-center transition-all",
                    optionClass
                  )}
                  whileTap={!showExplanation ? { scale: 0.98 } : {}}
                >
                  <div className="flex-1 font-medium">{getOptionText(option)}</div>
                  {showCorrectness && option.isCorrect && <Check className="w-5 h-5 text-emerald-500 ml-2" />}
                  {showCorrectness && isSelected && !option.isCorrect && <X className="w-5 h-5 text-red-500 ml-2" />}
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Explanation Footer */}
        {showExplanation && (
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="mt-6 p-5 bg-paper rounded-2xl border border-crease shadow-sm"
          >
            <div className="font-bold mb-1 text-ink">
              {normalizedOptions.find(o => o.id === selectedOptionId)?.isCorrect ? 
                <span className="text-emerald-600">Correct!</span> : 
                <span className="text-red-600">Incorrect</span>
              }
            </div>
            <p className="text-ink-light text-sm mb-6">
              {normalizedOptions.find(o => o.id === selectedOptionId)?.explanation || ''}
            </p>
            <button
              onClick={handleNext}
              className="w-full bg-ink text-paper-light py-3 rounded-xl font-bold hover:bg-ink/90 transition-colors"
            >
              {currentStep < totalQuestions - 1 ? 'Next Question' : 'Finish Quiz'}
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}

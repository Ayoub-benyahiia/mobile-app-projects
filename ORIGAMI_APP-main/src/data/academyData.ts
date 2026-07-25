import { Lesson, Quiz } from '../types';

export const academyLessons: Lesson[] = [
  {
    id: 'lesson-1',
    title: 'Understanding Fold Symbols',
    category: 'FOLD_SYMBOLS',
    readingTimeMinutes: 3,
    coverImage: 'https://images.unsplash.com/photo-1629851605333-e16cd4edba1e?q=80&w=600&auto=format&fit=crop',
    xpReward: 50,
    content: `
# Welcome to Fold Symbols

In origami diagrams, arrows and lines are the universal language. Understanding them is the first step to becoming an origami master!

## Valley Fold
A **valley fold** is represented by a dashed line (\`---\`). The paper is folded towards you, creating a "valley".
* **Arrow:** Usually a simple line with an arrow head pointing in the direction of the fold.

## Mountain Fold
A **mountain fold** is represented by a dash-dot-dash line (\`- . - . -\`). The paper is folded away from you, creating a "mountain".
* **Arrow:** Usually a line with an open arrow head.

## Crease
A **crease** or "fold and unfold" is usually represented by an arrow that goes back and forth.

Keep practicing these basic folds before moving on to complex patterns!
    `
  },
  {
    id: 'lesson-2',
    title: 'Choosing the Right Paper',
    category: 'PAPER_TYPES',
    readingTimeMinutes: 5,
    coverImage: 'https://images.unsplash.com/photo-1574868078605-64de85de8257?q=80&w=600&auto=format&fit=crop',
    xpReward: 50,
    content: `
# Paper Matters

Not all paper is created equal, especially when it comes to origami.

## Kami (Standard Origami Paper)
Kami is the most common origami paper. It's thin, easy to fold, and usually white on one side and colored on the other. It's perfect for beginners and most traditional models.

## Tant Paper
Tant is slightly thicker and has a beautiful textured surface. It's colored on both sides and holds its shape very well. Great for modular origami or structural models.

## Foil Paper
Foil paper has a metallic surface on one side and paper on the other. It holds creases extremely well (almost too well, mistakes are hard to hide!) and is excellent for complex models or shaping animals.

Experiment with different types to see what works best for your projects!
    `
  }
];

export const academyQuizzes: Quiz[] = [
  {
    id: 'quiz-1',
    title: 'Basic Symbols Quiz',
    description: 'Test your knowledge of the fundamental origami diagram symbols.',
    xp: 100,
    xpReward: 100,
    questions: [
      {
        id: 'q1',
        question: 'What does a dashed line (---) represent in an origami diagram?',
        text: 'What does a dashed line (---) represent in an origami diagram?',
        options: [
          { id: 'q1-o1', text: 'Mountain Fold', isCorrect: false, explanation: 'A mountain fold is dash-dot-dash.' },
          { id: 'q1-o2', text: 'Valley Fold', isCorrect: true, explanation: 'Correct! A dashed line means you fold the paper towards you.' },
          { id: 'q1-o3', text: 'Cut here', isCorrect: false, explanation: 'Cutting is usually represented by scissors.' },
          { id: 'q1-o4', text: 'Turn over', isCorrect: false, explanation: 'Turning over is a looping arrow.' }
        ]
      },
      {
        id: 'q2',
        question: 'Which arrow usually indicates a "fold and unfold" action?',
        text: 'Which arrow usually indicates a "fold and unfold" action?',
        options: [
          { id: 'q2-o1', text: 'A single straight arrow', isCorrect: false, explanation: 'That indicates a regular fold.' },
          { id: 'q2-o2', text: 'A looping arrow', isCorrect: false, explanation: 'That indicates turning the model over.' },
          { id: 'q2-o3', text: 'An arrow that goes back and forth', isCorrect: true, explanation: 'Correct! It shows the folding and then unfolding action.' },
          { id: 'q2-o4', text: 'A hollow arrow', isCorrect: false, explanation: 'That sometimes indicates pushing in or a sink fold.' }
        ]
      }
    ]
  }
];

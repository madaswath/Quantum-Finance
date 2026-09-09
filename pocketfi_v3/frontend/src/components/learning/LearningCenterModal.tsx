import React, { useState, useEffect } from 'react';
import { X, BookOpen, CheckCircle2, Award, ArrowRight, Sparkles, HelpCircle, Check } from 'lucide-react';
import {
  fetchLearningLessons,
  fetchLessonDetail,
  submitLessonQuiz,
  LessonSummary,
  LessonDetail,
} from '../../services/engagementApi';

interface LearningCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLessonCompleted?: (xpAwarded: number) => void;
}

function learningDifficultyClass(difficulty: string): string {
  const level = difficulty.toLowerCase();
  if (level.includes('beginner')) return 'pf-learning-chip pf-learning-chip--beginner';
  if (level.includes('intermediate')) return 'pf-learning-chip pf-learning-chip--intermediate';
  if (level.includes('advanced')) return 'pf-learning-chip pf-learning-chip--advanced';
  return 'pf-learning-chip pf-learning-chip--category';
}

const FALLBACK_LESSONS: LessonSummary[] = [
  {
    slug: '50-30-20-rule',
    title: '50/30/20 Cash Framework',
    category: 'Budgeting',
    difficulty: 'Beginner',
    summary: 'Master the foundation of modern cash-flow architecture.',
    xp_reward: 40,
    order_index: 1,
    completed: false,
    quiz_score: 0,
  },
  {
    slug: 'monte-carlo-fire',
    title: 'Monte Carlo & FIRE',
    category: 'FIRE & Investing',
    difficulty: 'Intermediate',
    summary: 'Why deterministic 4% rules fail under sequence-of-returns risk.',
    xp_reward: 50,
    order_index: 2,
    completed: false,
    quiz_score: 0,
  },
  {
    slug: 'index-funds-india',
    title: 'Index Investing',
    category: 'Investing',
    difficulty: 'Beginner',
    summary: 'Evaluating Total Expense Ratio (TER) and tracking error.',
    xp_reward: 40,
    order_index: 3,
    completed: false,
    quiz_score: 0,
  },
];

const FALLBACK_DETAILS_MAP: Record<string, LessonDetail> = {
  '50-30-20-rule': {
    slug: '50-30-20-rule',
    title: 'The 50/30/20 Cash Allocation Framework',
    category: 'Budgeting',
    difficulty: 'Beginner',
    summary: 'Master the foundation of modern cash-flow architecture.',
    xp_reward: 40,
    order_index: 1,
    completed: false,
    quiz_score: 0,
    content_md: `
• 50% Needs: Housing, utilities, groceries, insurance, and minimum contractual debt obligations.
• 30% Wants: Dining, subscriptions, recreation, and discretionary lifestyle choices.
• 20% Savings & Debt Acceleration: Liquid emergency fund, index investments, and FIRE corpus.

Key Takeaway: Never classify discretionary luxury spending as a "Need" to keep cash-flow ratios honest.
    `,
    disclaimer: 'Educational purposes only. Not SEBI-registered investment advice.',
    questions: [
      {
        id: 'q1',
        question_text: 'According to the 50/30/20 rule, which bucket do minimum debt obligations belong to?',
        options: ['Wants (30%)', 'Needs (50%)', 'Savings (20%)', 'Discretionary Surplus'],
        correct_option_index: 1,
        explanation: 'Minimum contractual debt obligations are essential obligations and fall under Needs (50%). Extra prepayments belong in the 20% Savings & Debt bucket.',
      },
      {
        id: 'q2',
        question_text: 'What should be prioritized first in the 20% Savings bucket before aggressive equity investing?',
        options: ['Speculative derivatives', '3–6 Months Liquid Emergency Fund', 'Luxury real estate', 'Individual stock picking'],
        correct_option_index: 1,
        explanation: 'An emergency fund in high-liquidity accounts protects against sequence-of-returns risk before locking capital into volatile equity markets.',
      },
    ],
  },
  'monte-carlo-fire': {
    slug: 'monte-carlo-fire',
    title: 'Monte Carlo Simulations in FIRE Planning',
    category: 'FIRE & Investing',
    difficulty: 'Intermediate',
    summary: 'Why deterministic 4% rules fail under sequence-of-returns risk.',
    xp_reward: 50,
    order_index: 2,
    completed: false,
    quiz_score: 0,
    content_md: `
• Deterministic models assume a constant static return (e.g. 10% every year), masking severe market drawdowns.
• Sequence of Returns Risk (SRR): Suffering market crashes in the first 3–5 years of retirement can prematurely deplete your portfolio.
• Monte Carlo generates 1,000 randomized return paths incorporating market volatility, inflation, and historical fat-tail distributions to calculate realistic probability percentiles (10th, 50th, 90th).
    `,
    disclaimer: 'Educational purposes only. Not SEBI-registered investment advice.',
    questions: [
      {
        id: 'q1',
        question_text: 'Why are Monte Carlo simulations superior to simple static compound interest calculators?',
        options: [
          'They guarantee 100% investment returns',
          'They model stochastic return volatility and sequence-of-returns risk across 1,000 paths',
          'They eliminate inflation entirely',
          'They only work for fixed deposits',
        ],
        correct_option_index: 1,
        explanation: 'Monte Carlo simulation models real-world randomness, inflation shocks, and sequence-of-returns risk rather than assuming steady linear growth.',
      },
      {
        id: 'q2',
        question_text: 'What is the benchmark probability of success typically targeted for a robust FIRE plan?',
        options: ['50%', '65%', '85% to 95%', '100% Guaranteed'],
        correct_option_index: 2,
        explanation: 'Fintech and retirement research targets an 85%–95% confidence interval, balancing safety against unnecessary over-saving.',
      },
    ],
  },
  'index-funds-india': {
    slug: 'index-funds-india',
    title: 'Low-Cost Index Funds in Emerging Markets',
    category: 'Investing',
    difficulty: 'Beginner',
    summary: 'Evaluating Total Expense Ratio (TER) and tracking error.',
    xp_reward: 40,
    order_index: 3,
    completed: false,
    quiz_score: 0,
    content_md: `
• Total Expense Ratio (TER): Direct index funds typically charge <0.20% TER compared to 1.5%–2.5% for active mutual funds.
• Tracking Error: Measures how closely the fund matches the underlying benchmark (Nifty 50 / S&P BSE Sensex).
• Over 15–20 year horizons, 85%+ of active fund managers underperform their benchmark index due to fee compounding.
    `,
    disclaimer: 'Educational purposes only. Not SEBI-registered investment advice.',
    questions: [
      {
        id: 'q1',
        question_text: 'What is the key metric that measures how accurately an index fund mirrors its benchmark?',
        options: ['Beta index', 'Tracking Error', 'Standard Deviation', 'Alpha premium'],
        correct_option_index: 1,
        explanation: 'Tracking error measures the annualized standard deviation of excess returns between the index fund and the benchmark index.',
      },
      {
        id: 'q2',
        question_text: 'Which type of mutual fund plan eliminates distributor commissions to maximize compounding returns?',
        options: ['Regular Plan', 'Direct Plan', 'Dividend Payout Plan', 'Closed-Ended Scheme'],
        correct_option_index: 1,
        explanation: 'Direct plans have significantly lower Expense Ratios because they do not pay ongoing intermediary/broker commissions.',
      },
    ],
  },
};

export const LearningCenterModal: React.FC<LearningCenterModalProps> = ({
  isOpen,
  onClose,
  onLessonCompleted,
}) => {
  const [lessons, setLessons] = useState<LessonSummary[]>(FALLBACK_LESSONS);
  const [selectedSlug, setSelectedSlug] = useState<string>('50-30-20-rule');
  const [activeLesson, setActiveLesson] = useState<LessonDetail>(FALLBACK_DETAILS_MAP['50-30-20-rule']);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchLearningLessons()
        .then((res) => {
          if (res?.lessons?.length) {
            setLessons(res.lessons);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  useEffect(() => {
    if (selectedSlug) {
      setQuizResult(null);
      setSelectedAnswers({});
      fetchLessonDetail(selectedSlug)
        .then((detail) => {
          if (detail?.title) {
            setActiveLesson(detail);
          } else if (FALLBACK_DETAILS_MAP[selectedSlug]) {
            setActiveLesson(FALLBACK_DETAILS_MAP[selectedSlug]);
          }
        })
        .catch(() => {
          if (FALLBACK_DETAILS_MAP[selectedSlug]) {
            setActiveLesson(FALLBACK_DETAILS_MAP[selectedSlug]);
          }
        });
    }
  }, [selectedSlug]);

  if (!isOpen) return null;

  const handleSelectOption = (questionIdx: number, optionIdx: number) => {
    setSelectedAnswers((prev) => ({ ...prev, [questionIdx]: optionIdx }));
  };

  const handleSubmitQuiz = async () => {
    if (submitting || !activeLesson?.questions?.length) return;
    try {
      setSubmitting(true);
      const answersList = activeLesson.questions.map((_, idx) => selectedAnswers[idx] ?? -1);

      let result;
      try {
        result = await submitLessonQuiz(activeLesson.slug, answersList);
      } catch (e) {
        let correctCount = 0;
        const perQ = activeLesson.questions.map((q, idx) => {
          const isCorrect = (selectedAnswers[idx] ?? -1) === q.correct_option_index;
          if (isCorrect) correctCount++;
          return {
            question_id: q.id,
            is_correct: isCorrect,
            correct_option_index: q.correct_option_index,
            explanation: q.explanation,
          };
        });
        const score = Math.round((correctCount / activeLesson.questions.length) * 100);
        result = {
          passed: score >= 50,
          score_pct: score,
          xp_awarded: score >= 50 ? activeLesson.xp_reward : 0,
          questions: perQ,
        };
      }

      setQuizResult(result);
      if (result.passed && onLessonCompleted) {
        onLessonCompleted(result.xp_awarded);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in font-sans">
      <div className="bg-surface border border-border-strong rounded-2xl w-full max-w-2xl max-h-[88vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border-subtle bg-surface-muted">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-bg border border-brand-border flex items-center justify-center text-brand">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold pf-text">PocketFi Financial Learning</h3>
              <p className="text-xs pf-text-muted">60-Second Micro-Lessons & Interactive Trivia</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-pf-text-muted hover:pf-text hover:bg-surface transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Module Selector Segmented Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {lessons.map((lesson) => {
              const isSelected = selectedSlug === lesson.slug;
              return (
                <button
                  key={lesson.slug}
                  onClick={() => setSelectedSlug(lesson.slug)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                    isSelected ? 'pf-tab-selected' : 'pf-tab-idle'
                  }`}
                >
                  {lesson.title}
                </button>
              );
            })}
          </div>

          {/* Active Lesson Content Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-surface-muted border border-border-subtle space-y-3">
            <div className="flex items-center flex-wrap gap-2">
              <span className="pf-learning-chip pf-learning-chip--category">{activeLesson.category}</span>
              <span className={learningDifficultyClass(activeLesson.difficulty)}>{activeLesson.difficulty}</span>
              <span className="text-xs font-mono font-bold pf-text-warning ml-auto">+{activeLesson.xp_reward} XP</span>
            </div>
            <h4 className="text-base font-bold pf-text">{activeLesson.title}</h4>
            <div className="text-xs pf-text-secondary whitespace-pre-line leading-relaxed font-sans bg-surface p-3.5 rounded-xl border border-border-subtle">
              {activeLesson.content_md}
            </div>
            <p className="text-[10px] pf-text-muted italic">{activeLesson.disclaimer}</p>
          </div>

          {/* Interactive Quiz Section */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-brand uppercase tracking-wider">
              <HelpCircle className="w-4 h-4" />
              <span>Knowledge Check Trivia</span>
            </div>

            {activeLesson.questions?.map((q, qIdx) => (
              <div key={q.id} className="p-4 rounded-xl bg-surface-muted border border-border-subtle space-y-2.5">
                <div className="text-xs font-bold pf-text">
                  {qIdx + 1}. {q.question_text}
                </div>
                <div className="space-y-1.5">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = selectedAnswers[qIdx] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        onClick={() => handleSelectOption(qIdx, optIdx)}
                        className={`w-full p-3 rounded-xl text-xs text-left transition-all border flex items-center justify-between ${
                          isSelected
                            ? 'bg-brand-bg border-brand text-brand font-bold shadow-xs ring-1 ring-brand'
                            : 'bg-surface border-border-subtle pf-text-secondary hover:border-brand-border hover:bg-surface-muted'
                        }`}
                      >
                        <span>{opt}</span>
                        {isSelected && <Check className="w-4 h-4 text-brand flex-shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {quizResult && (
              <div
                className={`p-3.5 rounded-xl border text-xs font-bold text-center ${
                  quizResult.passed
                    ? 'bg-success-bg border-success-border text-success'
                    : 'bg-warning-bg border-warning-border text-warning'
                }`}
              >
                {quizResult.passed
                  ? `🎉 Passed! Score: ${quizResult.score_pct}% (+${quizResult.xp_awarded} XP Earned)`
                  : `Score: ${quizResult.score_pct}%. Review the summary above and try again!`}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border-subtle bg-surface-muted flex items-center justify-between gap-3">
          <span className="text-[11px] pf-text-muted hidden sm:inline">Pass trivia with 50%+ to claim XP reward</span>
          <button
            onClick={handleSubmitQuiz}
            disabled={submitting}
            className="pf-btn-primary pf-touch-target flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs ml-auto disabled:opacity-50 cursor-pointer"
          >
            <span>{submitting ? 'Evaluating...' : 'Submit Answers'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

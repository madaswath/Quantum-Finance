import React, { useState, useEffect } from 'react'
import { BookOpen, CheckCircle2, ArrowRight, HelpCircle, Check } from 'lucide-react'
import {
  fetchLearningLessons,
  fetchLessonDetail,
  submitLessonQuiz,
  LessonSummary,
  LessonDetail,
} from '../../services/engagementApi'
import { FALLBACK_DETAILS_MAP, FALLBACK_LESSONS, learningDifficultyClass } from './learningContent'

export interface LearningCenterContentProps {
  onLessonCompleted?: (xpAwarded: number) => void
  className?: string
}

export const LearningCenterContent: React.FC<LearningCenterContentProps> = ({
  onLessonCompleted,
  className = '',
}) => {
  const [lessons, setLessons] = useState<LessonSummary[]>(FALLBACK_LESSONS)
  const [selectedSlug, setSelectedSlug] = useState<string>('50-30-20-rule')
  const [activeLesson, setActiveLesson] = useState<LessonDetail>(FALLBACK_DETAILS_MAP['50-30-20-rule'])
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({})
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0)
  const [quizResult, setQuizResult] = useState<any | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchLearningLessons()
      .then((res) => {
        if (res?.lessons?.length) setLessons(res.lessons)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!selectedSlug) return
    setQuizResult(null)
    setSelectedAnswers({})
    setCurrentQuestionIdx(0)
    fetchLessonDetail(selectedSlug)
      .then((detail) => {
        if (detail?.title) setActiveLesson(detail)
        else if (FALLBACK_DETAILS_MAP[selectedSlug]) setActiveLesson(FALLBACK_DETAILS_MAP[selectedSlug])
      })
      .catch(() => {
        if (FALLBACK_DETAILS_MAP[selectedSlug]) setActiveLesson(FALLBACK_DETAILS_MAP[selectedSlug])
      })
  }, [selectedSlug])

  const handleSelectOption = (questionIdx: number, optionIdx: number) => {
    if (quizResult) return
    setSelectedAnswers((prev) => ({ ...prev, [questionIdx]: optionIdx }))
  }

  const questionCount = activeLesson?.questions?.length ?? 0
  const currentQuestion = activeLesson?.questions?.[currentQuestionIdx]
  const allAnswered =
    questionCount > 0 && activeLesson.questions.every((_, idx) => selectedAnswers[idx] !== undefined)

  const goNextQuestion = () => {
    if (currentQuestionIdx < questionCount - 1) {
      setCurrentQuestionIdx((i) => i + 1)
    }
  }

  const goPrevQuestion = () => {
    if (currentQuestionIdx > 0) setCurrentQuestionIdx((i) => i - 1)
  }

  const handleSubmitQuiz = async () => {
    if (submitting || !activeLesson?.questions?.length) return
    try {
      setSubmitting(true)
      const answersList = activeLesson.questions.map((_, idx) => selectedAnswers[idx] ?? -1)

      let result
      try {
        result = await submitLessonQuiz(activeLesson.slug, answersList)
      } catch {
        let correctCount = 0
        const perQ = activeLesson.questions.map((q, idx) => {
          const isCorrect = (selectedAnswers[idx] ?? -1) === q.correct_option_index
          if (isCorrect) correctCount++
          return {
            question_id: q.id,
            is_correct: isCorrect,
            correct_option_index: q.correct_option_index,
            explanation: q.explanation,
          }
        })
        const score = Math.round((correctCount / activeLesson.questions.length) * 100)
        result = {
          passed: score >= 50,
          score_pct: score,
          xp_awarded: score >= 50 ? activeLesson.xp_reward : 0,
          questions: perQ,
        }
      }

      setQuizResult(result)
      if (result.passed && onLessonCompleted) onLessonCompleted(result.xp_awarded)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={`space-y-5 font-sans ${className}`}>
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-brand-bg border border-brand-border flex items-center justify-center text-brand">
          <BookOpen className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold pf-text tracking-tight">Financial Learning</h1>
          <p className="text-sm pf-text-muted">Micro-lessons and interactive trivia — earn XP as you go</p>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {lessons.map((lesson) => {
          const isSelected = selectedSlug === lesson.slug
          return (
            <button
              key={lesson.slug}
              type="button"
              onClick={() => setSelectedSlug(lesson.slug)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border min-h-[44px] ${
                isSelected ? 'pf-tab-selected' : 'pf-tab-idle'
              }`}
            >
              {lesson.title}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-border-subtle space-y-3">
          <div className="flex items-center flex-wrap gap-2">
            <span className="pf-learning-chip pf-learning-chip--category">{activeLesson.category}</span>
            <span className={learningDifficultyClass(activeLesson.difficulty)}>{activeLesson.difficulty}</span>
            <span className="text-xs font-mono font-bold pf-text-warning ml-auto">+{activeLesson.xp_reward} XP</span>
          </div>
          <h2 className="text-lg font-bold pf-text">{activeLesson.title}</h2>
          <div className="text-sm pf-text-secondary whitespace-pre-line leading-relaxed bg-surface-muted p-4 rounded-xl border border-border-subtle">
            {activeLesson.content_md}
          </div>
          <p className="text-[11px] pf-text-muted italic">{activeLesson.disclaimer}</p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-border-subtle space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-brand uppercase tracking-wider">
              <HelpCircle className="w-4 h-4" />
              <span>Topic trivia</span>
            </div>
            {questionCount > 0 && !quizResult ? (
              <span className="text-[10px] font-mono pf-text-muted">
                Question {currentQuestionIdx + 1} of {questionCount}
              </span>
            ) : null}
          </div>

          {currentQuestion ? (
            <div className="p-4 rounded-xl bg-surface-muted border border-border-subtle space-y-2.5">
              <div className="text-sm font-bold pf-text">{currentQuestion.question_text}</div>
              <div className="space-y-1.5">
                {currentQuestion.options.map((opt, optIdx) => {
                  const isSelected = selectedAnswers[currentQuestionIdx] === optIdx
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelectOption(currentQuestionIdx, optIdx)}
                      disabled={Boolean(quizResult)}
                      className={`w-full p-3 rounded-xl text-sm text-left transition-all border flex items-center justify-between min-h-[44px] ${
                        isSelected
                          ? 'bg-brand-bg border-brand text-brand font-bold ring-1 ring-brand'
                          : 'bg-surface border-border-subtle pf-text-secondary hover:border-brand-border hover:bg-surface-muted'
                      }`}
                    >
                      <span>{opt}</span>
                      {isSelected ? <Check className="w-4 h-4 text-brand flex-shrink-0" /> : null}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <p className="text-xs pf-text-muted">No questions for this topic yet.</p>
          )}

          {questionCount > 1 && !quizResult ? (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={goPrevQuestion}
                disabled={currentQuestionIdx <= 0}
                className="px-3 py-2 rounded-lg border border-border-subtle text-[11px] font-bold pf-text disabled:opacity-40"
              >
                Previous
              </button>
              <div className="flex gap-1">
                {activeLesson.questions.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 w-1.5 rounded-full ${
                      idx === currentQuestionIdx
                        ? 'bg-brand'
                        : selectedAnswers[idx] !== undefined
                          ? 'bg-success'
                          : 'bg-white/20'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={goNextQuestion}
                disabled={
                  currentQuestionIdx >= questionCount - 1 || selectedAnswers[currentQuestionIdx] === undefined
                }
                className="px-3 py-2 rounded-lg border border-brand-border bg-brand-muted text-[11px] font-bold text-brand disabled:opacity-40"
              >
                Next
              </button>
            </div>
          ) : null}

          {quizResult ? (
            <div
              className={`p-3.5 rounded-xl border text-sm font-bold text-center ${
                quizResult.passed
                  ? 'bg-success-bg border-success-border text-success'
                  : 'bg-warning-bg border-warning-border text-warning'
              }`}
            >
              {quizResult.passed
                ? `Passed — ${quizResult.score_pct}% (+${quizResult.xp_awarded} XP)`
                : `Score: ${quizResult.score_pct}%. Review the lesson and try again.`}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-border-subtle">
            <span className="text-[11px] pf-text-muted hidden sm:inline">
              Answer all {questionCount} questions · pass 50%+ to earn XP
            </span>
            <button
              type="button"
              onClick={handleSubmitQuiz}
              disabled={submitting || !allAnswered}
              className="pf-btn-primary pf-touch-target flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs ml-auto disabled:opacity-50"
            >
              <span>{submitting ? 'Evaluating…' : 'Submit & claim XP'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {lessons.some((l) => l.completed) ? (
        <p className="text-xs pf-text-muted flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-success" />
          Completed lessons sync to your XP progress automatically.
        </p>
      ) : null}
    </div>
  )
}

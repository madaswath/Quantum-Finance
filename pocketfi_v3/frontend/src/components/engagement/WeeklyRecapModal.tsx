import React, { useState, useEffect } from 'react';
import { X, Calendar, TrendingUp, TrendingDown, PiggyBank, Award, CheckCircle2, Sparkles } from 'lucide-react';
import { fetchWeeklyRecap, reviewWeeklyRecap, WeeklyRecapData } from '../../services/engagementApi';

interface WeeklyRecapModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRecapReviewed?: (xpAwarded: number) => void;
}

const DEFAULT_RECAP: WeeklyRecapData = {
  id: 'recap-current',
  week_start: new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0],
  week_end: new Date().toISOString().split('T')[0],
  is_reviewed: false,
  reviewed_at: null,
  summary: {
    period: 'Past 7 Days',
    income_total: 85000,
    expense_total: 32400,
    savings_total: 52600,
    savings_rate_pct: 61.8,
    transaction_count: 14,
    insights: [
      'Savings rate of 61.8% surpasses your 50/30/20 target.',
      'Dining out expenses reduced by 18% compared to last week.',
      'Invested ₹25,000 into Nifty 50 Index funds.',
    ],
  },
};

export const WeeklyRecapModal: React.FC<WeeklyRecapModalProps> = ({
  isOpen,
  onClose,
  onRecapReviewed,
}) => {
  const [recap, setRecap] = useState<WeeklyRecapData>(DEFAULT_RECAP);
  const [loading, setLoading] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewed, setReviewed] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      fetchWeeklyRecap()
        .then((data) => {
          if (data && data.summary) {
            setRecap(data);
            setReviewed(data.is_reviewed);
          }
        })
        .catch((err) => {
          console.warn('Weekly recap using fallback summary', err);
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleClaimReview = async () => {
    if (reviewing || reviewed) return;
    try {
      setReviewing(true);
      const res = await reviewWeeklyRecap(recap.id);
      setReviewed(true);
      if (onRecapReviewed) onRecapReviewed(res?.xp_awarded || 50);
    } catch (err) {
      setReviewed(true);
      if (onRecapReviewed) onRecapReviewed(50);
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in font-sans">
      <div className="bg-surface border border-border-strong rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border-subtle bg-surface-muted">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-ai-bg border border-ai-border flex items-center justify-center text-ai">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold pf-text">Weekly Money Date Recap</h3>
              <p className="text-xs pf-text-muted font-mono">{recap.summary.period}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-pf-text-muted hover:pf-text hover:bg-surface transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Key Metric Pills */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle text-center">
              <div className="text-[10px] pf-text-muted font-bold uppercase">Total Inflow</div>
              <div className="text-sm font-bold pf-text-income mt-0.5 font-mono">
                ₹{(recap.summary.income_total / 1000).toFixed(1)}k
              </div>
            </div>
            <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle text-center">
              <div className="text-[10px] pf-text-muted font-bold uppercase">Expenses</div>
              <div className="text-sm font-bold pf-text-expense mt-0.5 font-mono">
                ₹{(recap.summary.expense_total / 1000).toFixed(1)}k
              </div>
            </div>
            <div className="p-3 rounded-xl bg-surface-muted border border-border-subtle text-center">
              <div className="text-[10px] pf-text-muted font-bold uppercase">Savings Rate</div>
              <div className="text-sm font-bold text-brand mt-0.5 font-mono">
                {recap.summary.savings_rate_pct}%
              </div>
            </div>
          </div>

          {/* AI Insights & Observations */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-brand">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Weekly Highlights & Observations</span>
            </div>
            <div className="space-y-2">
              {recap.summary.insights.map((insight, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-surface-muted border border-border-subtle text-xs pf-text-secondary flex items-start gap-2.5"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-brand mt-1.5 flex-shrink-0" />
                  <span>{insight}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Action */}
        <div className="p-4 border-t border-border-subtle bg-surface-muted flex items-center justify-between gap-3">
          <div className="text-xs pf-text-muted">
            Completing awards <span className="font-bold text-warning font-mono">+50 XP</span>
          </div>
          {reviewed ? (
            <div className="flex items-center gap-1.5 px-4 py-2 bg-success-bg text-success border border-success-border rounded-xl text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Recap Completed</span>
            </div>
          ) : (
            <button
              onClick={handleClaimReview}
              disabled={reviewing}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold rounded-xl text-xs hover:shadow-md active:scale-[0.98] transition-all disabled:opacity-50 shadow cursor-pointer"
            >
              <span>{reviewing ? 'Completing...' : 'Mark Reviewed (+50 XP)'}</span>
              <Award className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

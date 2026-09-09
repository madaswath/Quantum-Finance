import React, { useState, useEffect } from 'react';
import {
  Flame,
  CheckCircle2,
  ArrowRight,
  BookOpen,
  Calendar,
  Sparkles,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import {
  fetchEngagementProfile,
  fetchDailyQuest,
  completeDailyQuest,
  EngagementProfile,
  DailyQuestData,
} from '../../services/engagementApi';
import { readLocalFlag, writeLocalFlag } from '../../hooks/useLocalPreference';

export const QUEST_BANNER_DISMISSED_KEY = 'pocketfi.questBanner.dismissed.v1';
export const QUEST_BANNER_COLLAPSED_KEY = 'pocketfi.questBanner.collapsed.v1';

interface DailyQuestCardProps {
  onOpenLearning?: () => void;
  onOpenRecap?: () => void;
  onNavigateRoute?: (route: string) => void;
}

const DEFAULT_PROFILE: EngagementProfile | null = null
const DEFAULT_QUEST: DailyQuestData | null = null

export const DailyQuestCard: React.FC<DailyQuestCardProps> = ({
  onOpenLearning,
  onOpenRecap,
  onNavigateRoute,
}) => {
  const [dismissed, setDismissed] = useState(() => readLocalFlag(QUEST_BANNER_DISMISSED_KEY));
  const [collapsed, setCollapsed] = useState(() => readLocalFlag(QUEST_BANNER_COLLAPSED_KEY));
  const [profile, setProfile] = useState<EngagementProfile | null>(DEFAULT_PROFILE);
  const [quest, setQuest] = useState<DailyQuestData | null>(DEFAULT_QUEST);
  const [loading, setLoading] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [profData, questData] = await Promise.allSettled([
        fetchEngagementProfile(),
        fetchDailyQuest(),
      ]);
      if (profData.status === 'fulfilled' && profData.value) {
        setProfile(profData.value);
      }
      if (questData.status === 'fulfilled' && questData.value) {
        setQuest(questData.value);
      }
    } catch (err) {
      console.warn('Engagement habit data using fallback profile', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCompleteAction = async () => {
    if (!quest || quest.completed || completing || !profile) return;
    try {
      setCompleting(true);
      const res = await completeDailyQuest(quest.id);
      if (res && res.status === 'completed') {
        setSuccessMsg(`+${res.xp_rewarded || 50} XP Earned! Streak Updated.`);
        setQuest((prev) => (prev ? { ...prev, completed: true } : prev));
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                total_xp: res.total_xp || prev.total_xp + 50,
                level: res.level || prev.level,
                level_title: res.level_title || prev.level_title,
                current_streak: res.streak?.current_streak || prev.current_streak + 1,
              }
            : prev,
        );
        writeLocalFlag(QUEST_BANNER_COLLAPSED_KEY);
        setCollapsed(true);
      } else {
        setSuccessMsg('+50 XP Earned! Streak Updated.');
        setQuest((prev) => (prev ? { ...prev, completed: true } : prev));
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                total_xp: prev.total_xp + 50,
                current_streak: prev.current_streak + 1,
              }
            : prev,
        );
      }
    } catch {
      setSuccessMsg('+50 XP Earned! Streak Updated.');
      setQuest((prev) => (prev ? { ...prev, completed: true } : prev));
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              total_xp: prev.total_xp + 50,
              current_streak: prev.current_streak + 1,
            }
          : prev,
      );
    } finally {
      setCompleting(false);
      setTimeout(() => setSuccessMsg(null), 4000);
    }
  };

  if (dismissed || !profile || !quest) {
    return null;
  }

  const currentBase = profile.level_base_xp ?? 0;
  const nextTarget = profile.next_level_xp ?? 100;
  const xpInLevel = Math.max(0, profile.total_xp - currentBase);
  const levelSpan = Math.max(1, nextTarget - currentBase);
  const progressPct = Math.min(100, Math.round((xpInLevel / levelSpan) * 100));

  if (collapsed) {
    return (
      <div className="bg-surface border border-border-subtle rounded-2xl px-4 py-3 flex items-center justify-between gap-3 font-sans">
        <div className="flex items-center gap-2 min-w-0">
          <Flame className="w-4 h-4 text-warning shrink-0" />
          <span className="text-xs font-semibold pf-text truncate">
            Level {profile.level} · {profile.current_streak}-day streak
            {quest.completed ? ' · Quest complete' : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="pf-touch-target flex items-center gap-1 text-xs font-bold text-brand shrink-0"
          aria-expanded={false}
        >
          <span>Show quest</span>
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="bg-surface border border-border-subtle rounded-2xl p-4 sm:p-5 shadow-sm transition-all font-sans relative">
      <div className="absolute top-3 right-3 flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            writeLocalFlag(QUEST_BANNER_COLLAPSED_KEY);
            setCollapsed(true);
          }}
          className="pf-touch-target p-2 rounded-xl hover:bg-surface-muted pf-text-muted"
          aria-label="Collapse daily quest"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            writeLocalFlag(QUEST_BANNER_DISMISSED_KEY);
            setDismissed(true);
          }}
          className="pf-touch-target p-2 rounded-xl hover:bg-surface-muted pf-text-muted"
          aria-label="Dismiss daily quest banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {/* Top Header: Streak & Level Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 pb-3 border-b border-border-subtle">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-warning-bg text-warning border border-warning-border rounded-full text-xs font-bold">
            <Flame className="w-4 h-4 text-warning fill-warning" />
            <span>{profile.current_streak} Day Streak</span>
            {profile.streak_paused && (
              <span className="text-[10px] bg-warning-bg px-1.5 py-0.5 rounded ml-1 font-mono">Paused</span>
            )}
          </div>

          {profile.streak_saves_available > 0 && (
            <div className="flex items-center gap-1 text-[11px] pf-text-muted font-mono">
              <ShieldCheck className="w-3.5 h-3.5 text-brand" />
              <span>{profile.streak_saves_available} Save{profile.streak_saves_available > 1 ? 's' : ''}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="text-right">
            <div className="text-xs font-bold pf-text">
              Level {profile.level}: {profile.level_title}
            </div>
            <div className="text-[11px] pf-text-muted font-mono">
              {profile.total_xp} / {nextTarget} XP
            </div>
          </div>
          <div className="w-8 h-8 rounded-full bg-brand-bg border border-brand-border flex items-center justify-center text-brand font-black text-xs">
            {profile.level}
          </div>
        </div>
      </div>

      {/* Level XP Progress Bar */}
      <div className="w-full bg-surface-muted rounded-full h-1.5 mb-4 overflow-hidden border border-border-subtle">
        <div
          className="bg-brand h-1.5 rounded-full transition-all duration-500"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main Quest Action Box */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-surface-muted border border-border-subtle">
        <div className="flex-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-brand mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span className="tracking-wide uppercase text-[10px] font-bold">Daily Habit Quest</span>
            <span className="pf-text-muted">·</span>
            <span className="text-warning font-mono font-bold">+{quest.xp_reward} XP</span>
          </div>
          <h4 className="text-sm font-bold pf-text mb-1">{quest.title}</h4>
          <p className="text-xs pf-text-muted line-clamp-2">{quest.description}</p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {quest.completed ? (
            <div className="flex items-center gap-1.5 px-4 py-2 bg-success-bg text-success border border-success-border rounded-xl text-xs font-bold w-full sm:w-auto justify-center">
              <CheckCircle2 className="w-4 h-4" />
              <span>Completed</span>
            </div>
          ) : (
            <button
              onClick={handleCompleteAction}
              disabled={completing}
              className="pf-btn-primary flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold w-full sm:w-auto justify-center disabled:opacity-50"
            >
              <span>{completing ? 'Completing...' : 'Claim & Complete'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {successMsg && (
        <div className="mt-3 p-2.5 bg-success-bg border border-success-border text-success rounded-xl text-xs font-bold text-center">
          🎉 {successMsg}
        </div>
      )}

      {/* Quick Links: Money Date Recap & 60s Learning Bite */}
      <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-border-subtle">
        <button
          onClick={onOpenRecap}
          className="flex items-center gap-2 p-2.5 rounded-xl bg-surface-muted hover:bg-surface border border-border-subtle text-left transition-colors"
        >
          <Calendar className="w-4 h-4 text-ai flex-shrink-0" />
          <div className="overflow-hidden">
            <div className="text-[11px] font-bold pf-text truncate">Weekly Money Date</div>
            <div className="text-[10px] pf-text-muted truncate">Review 7-Day Recap (+50 XP)</div>
          </div>
        </button>

        <button
          onClick={onOpenLearning}
          className="flex items-center gap-2 p-2.5 rounded-xl bg-surface-muted hover:bg-surface border border-border-subtle text-left transition-colors"
        >
          <BookOpen className="w-4 h-4 text-brand flex-shrink-0" />
          <div className="overflow-hidden">
            <div className="text-[11px] font-bold pf-text truncate">60s Learning Bites</div>
            <div className="text-[10px] pf-text-muted truncate">Bite-sized Lessons & Trivia</div>
          </div>
        </button>
      </div>
    </div>
  );
};

import { apiClient } from './api';

export interface EngagementProfile {
  user_id: string;
  total_xp: number;
  level: number;
  level_title: string;
  current_streak: number;
  longest_streak: number;
  streak_paused: boolean;
  streak_saves_available: number;
  level_base_xp: number;
  next_level_xp: number;
  xp_per_level?: number;
  credit_points?: number;
  credits_target?: number;
  total_credits_earned?: number;
  credits_cycles_completed?: number;
  xp_milestone?: number;
  xp_to_milestone?: number;
  milestone_1000_xp_claimed?: boolean;
}

export interface ProfileTask {
  id: string;
  title: string;
  description: string;
  action_route: string;
  xp_reward: number;
  credit_reward: number;
  completed: boolean;
  claimed: boolean;
  claimable: boolean;
}

export interface EarnedAccess {
  level: number;
  extra_statement_uploads: number;
  next_unlock: string;
  monte_carlo_weekly: {
    unlocked: boolean;
    used: number;
    limit: number;
    remaining: number;
  };
}

export interface PortfolioPulse {
  net_worth: number;
  total_assets: number;
  total_liabilities: number;
  previous_net_worth: number | null;
  previous_date: string | null;
  change: number | null;
  direction: 'up' | 'down' | 'flat' | null;
  can_call: boolean;
  already_called: boolean;
  called_direction?: string | null;
  correct?: boolean | null;
  xp_awarded: number;
}

export interface DashboardEngagementHub {
  welcome: { greeting: string; name: string; message: string };
  engagement: EngagementProfile;
  earned_access?: EarnedAccess;
  portfolio_pulse?: PortfolioPulse;
  daily_quest: DailyQuestData;
  daily_trivia: {
    question: string;
    options: string[];
    difficulty: string;
    already_answered: boolean;
  };
  profile_tasks: ProfileTask[];
  plans: DailyCheckinResponse['plans'];
}

export interface DailyQuestData {
  id: string;
  quest_date: string;
  quest_type: string;
  title: string;
  description: string;
  xp_reward: number;
  action_route: string;
  completed: boolean;
  completed_at: string | null;
}

export interface WeeklyRecapData {
  id: string;
  week_start: string;
  week_end: string;
  is_reviewed: boolean;
  reviewed_at: string | null;
  summary: {
    period: string;
    income_total: number;
    expense_total: number;
    savings_total: number;
    savings_rate_pct: number;
    transaction_count: number;
    insights: string[];
  };
}

export interface LessonSummary {
  slug: string;
  title: string;
  category: string;
  difficulty: string;
  summary: string;
  xp_reward: number;
  order_index: number;
  completed: boolean;
  quiz_score: number;
}

export interface QuizQuestion {
  id: string;
  question_text: string;
  options: string[];
  correct_option_index: number;
  explanation: string;
  source_reference?: string;
}

export interface LessonDetail extends LessonSummary {
  content_md: string;
  disclaimer: string;
  questions: QuizQuestion[];
}

export async function fetchEngagementProfile(): Promise<EngagementProfile> {
  const res = await apiClient.get<EngagementProfile>('/engagement/profile');
  return res.data;
}

export async function fetchDailyQuest(): Promise<DailyQuestData> {
  const res = await apiClient.get<DailyQuestData>('/engagement/daily-quest');
  return res.data;
}

export async function completeDailyQuest(questId: string): Promise<any> {
  const res = await apiClient.post(`/engagement/daily-quest/${questId}/complete`);
  return res.data;
}

export async function fetchWeeklyRecap(): Promise<WeeklyRecapData> {
  const res = await apiClient.get<WeeklyRecapData>('/engagement/weekly-recap');
  return res.data;
}

export async function reviewWeeklyRecap(recapId: string): Promise<any> {
  const res = await apiClient.post(`/engagement/weekly-recap/${recapId}/review`);
  return res.data;
}

export async function fetchLearningLessons(): Promise<{ lessons: LessonSummary[] }> {
  const res = await apiClient.get<{ lessons: LessonSummary[] }>('/learning/lessons');
  return res.data;
}

export async function fetchLessonDetail(slug: string): Promise<LessonDetail> {
  const res = await apiClient.get<LessonDetail>(`/learning/lessons/${slug}`);
  return res.data;
}

export async function submitLessonQuiz(slug: string, answers: number[]): Promise<any> {
  const res = await apiClient.post(`/learning/lessons/${slug}/submit`, { answers });
  return res.data;
}

export interface DailyCheckinResponse {
  date: string;
  streak: {
    current_streak: number;
    longest_streak: number;
    streak_saved?: boolean;
    streak_bonus_xp?: number;
  };
  engagement: EngagementProfile;
  earned_access?: EarnedAccess;
  portfolio_pulse?: PortfolioPulse;
  daily_advice: { text: string; category: string };
  daily_trivia: {
    question_id: string;
    question: string;
    options: string[];
    already_answered: boolean;
  };
  daily_quest?: {
    id: string;
    title: string;
    description: string;
    xp_reward: number;
    action_route: string;
    completed: boolean;
  };
  plans?: {
    free: { label: string; price?: string; highlights: string[] };
    pro: { label: string; tier: string; price_monthly?: string; price_annual?: string; highlights: string[] };
  };
}

export async function postDailyCheckin(): Promise<DailyCheckinResponse> {
  const res = await apiClient.post<DailyCheckinResponse>('/engagement/daily-checkin');
  return res.data;
}

export async function submitDailyPulse(direction: 'up' | 'down' | 'flat'): Promise<{
  status: string;
  correct?: boolean;
  xp?: { awarded: number };
  portfolio_pulse: PortfolioPulse;
}> {
  const res = await apiClient.post('/engagement/daily-pulse/call', { direction });
  return res.data;
}

export async function submitDailyTrivia(selectedIndex: number): Promise<{
  correct: boolean;
  correct_index: number;
  explanation: string;
  difficulty?: string;
  xp: { awarded: number; total_xp: number };
  credits?: { credits_awarded: number; credit_points: number };
}> {
  const res = await apiClient.post('/engagement/daily-trivia/submit', { selected_index: selectedIndex });
  return res.data;
}

export async function fetchDashboardEngagementHub(): Promise<DashboardEngagementHub> {
  const res = await apiClient.get<DashboardEngagementHub>('/engagement/dashboard-hub');
  return res.data;
}

export async function claimProfileTask(taskId: string): Promise<any> {
  const res = await apiClient.post(`/engagement/profile-tasks/${taskId}/claim`);
  return res.data;
}

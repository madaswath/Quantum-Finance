export const OPEN_LEARNING_EVENT = 'pocketfi:open-learning'
export const RESUME_ONBOARDING_EVENT = 'pocketfi:resume-onboarding'
export const ONBOARDING_PROMPTED_KEY = 'pocketfi_onboarding_prompted'

export function resumeOnboarding(): void {
  sessionStorage.removeItem(ONBOARDING_PROMPTED_KEY)
  window.dispatchEvent(new Event(RESUME_ONBOARDING_EVENT))
}

export function openLearningCenter(): void {
  window.dispatchEvent(new CustomEvent(OPEN_LEARNING_EVENT))
}

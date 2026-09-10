export const OPEN_LEARNING_EVENT = 'pocketfi:open-learning'

export function openLearningCenter(): void {
  window.dispatchEvent(new CustomEvent(OPEN_LEARNING_EVENT))
}

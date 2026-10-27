export const OPEN_ARTHUR_EVENT = 'pocketfi:open-arthur'

export function openArthurChat(): void {
  window.dispatchEvent(new CustomEvent(OPEN_ARTHUR_EVENT))
}

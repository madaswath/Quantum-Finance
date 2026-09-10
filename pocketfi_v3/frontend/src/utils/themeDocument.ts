import type { ThemePreset } from '../types'

/** Keep html/body tokens in sync so portaled overlays inherit the active theme. */
export function syncThemeDocument(theme: ThemePreset): void {
  if (typeof document === 'undefined') return

  const root = document.documentElement
  const isLight = theme === 'light'

  root.dataset.theme = theme
  root.classList.toggle('light-mode', isLight)
  root.classList.toggle('light', isLight)
  root.classList.toggle('theme-dark', !isLight)
  root.classList.toggle('dark', !isLight)
}

export function readStoredTheme(): ThemePreset {
  if (typeof localStorage === 'undefined') return 'dark'
  return localStorage.getItem('pocketfi_theme') === 'light' ? 'light' : 'dark'
}

export function applyStoredThemeDocument(): ThemePreset {
  const theme = readStoredTheme()
  syncThemeDocument(theme)
  return theme
}

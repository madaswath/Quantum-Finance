import type { AppearanceMode, ThemePreset } from '../types'

const APPEARANCE_KEY = 'pocketfi_appearance'
const LEGACY_THEME_KEY = 'pocketfi_theme'

export function systemPrefersLight(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-color-scheme: light)').matches
}

export function resolveTheme(mode: AppearanceMode): ThemePreset {
  if (mode === 'system') return systemPrefersLight() ? 'light' : 'dark'
  return mode
}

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

export function readAppearanceMode(): AppearanceMode {
  if (typeof localStorage === 'undefined') return 'dark'
  const stored = localStorage.getItem(APPEARANCE_KEY) as AppearanceMode | null
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  return localStorage.getItem(LEGACY_THEME_KEY) === 'light' ? 'light' : 'dark'
}

export function persistAppearanceMode(mode: AppearanceMode): void {
  localStorage.setItem(APPEARANCE_KEY, mode)
  localStorage.setItem(LEGACY_THEME_KEY, resolveTheme(mode))
}

export function readStoredTheme(): ThemePreset {
  return resolveTheme(readAppearanceMode())
}

export function applyStoredThemeDocument(): ThemePreset {
  const theme = readStoredTheme()
  syncThemeDocument(theme)
  return theme
}

export function subscribeSystemAppearance(onChange: (theme: ThemePreset) => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => undefined
  const mq = window.matchMedia('(prefers-color-scheme: light)')
  const handler = () => {
    if (readAppearanceMode() === 'system') {
      const theme = resolveTheme('system')
      syncThemeDocument(theme)
      onChange(theme)
    }
  }
  mq.addEventListener('change', handler)
  return () => mq.removeEventListener('change', handler)
}

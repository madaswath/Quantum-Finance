import { useCallback, useState } from 'react'

/** Persist a local UI preference (sidebar mode, quest dismiss, etc.). */
export function useLocalPreference<T>(
  key: string,
  defaultValue: T,
  parse: (raw: string) => T = JSON.parse as (raw: string) => T,
  serialize: (value: T) => string = JSON.stringify,
): [T, (value: T) => void, () => void] {
  const read = (): T => {
    try {
      const raw = localStorage.getItem(key)
      if (raw == null) return defaultValue
      return parse(raw)
    } catch {
      return defaultValue
    }
  }

  const [value, setValueState] = useState<T>(read)

  const setValue = useCallback(
    (next: T) => {
      setValueState(next)
      try {
        localStorage.setItem(key, serialize(next))
      } catch {
        // Storage may be unavailable in private mode
      }
    },
    [key, serialize],
  )

  const clear = useCallback(() => {
    setValueState(defaultValue)
    try {
      localStorage.removeItem(key)
    } catch {
      // ignore
    }
  }, [defaultValue, key])

  return [value, setValue, clear]
}

/** Read a boolean flag without React state — for one-shot mount checks. */
export function readLocalFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

export function writeLocalFlag(key: string, enabled = true): void {
  try {
    if (enabled) {
      localStorage.setItem(key, '1')
    } else {
      localStorage.removeItem(key)
    }
  } catch {
    // ignore
  }
}

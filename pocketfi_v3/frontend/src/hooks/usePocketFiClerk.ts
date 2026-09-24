import { useClerk } from '@clerk/clerk-react'

const E2E_POCKETFI_JWT =
  import.meta.env.VITE_E2E_POCKETFI_JWT === 'true' || import.meta.env.VITE_E2E_POCKETFI_JWT === '1'

type ClerkLike = { loaded: boolean; signOut: () => Promise<void> }

const noopClerk: ClerkLike = { loaded: false, signOut: async () => {} }

/** Playwright import E2E uses PocketFi JWT only — no live Clerk session. */
export function usePocketFiClerk(): ClerkLike {
  if (E2E_POCKETFI_JWT) {
    return noopClerk
  }
  return useClerk() as ClerkLike
}

export const isE2ePocketFiJwtMode = (): boolean => E2E_POCKETFI_JWT

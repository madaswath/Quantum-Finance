import { apiClient } from '../../services/api'
import type { ArthurProposal } from './types'

export const fetchLedgerProposal = async (proposalId: string): Promise<ArthurProposal> => {
  const response = await apiClient.get(`/ledger/proposals/${encodeURIComponent(proposalId)}`)
  return response.data
}

export const applyLedgerProposal = async (proposalId: string): Promise<ArthurProposal> => {
  const response = await apiClient.post(`/ledger/proposals/${encodeURIComponent(proposalId)}/apply`, {})
  return response.data
}

export const createLedgerProposal = async (payload: {
  proposal_type: string
  transaction_id: string
  changes: Record<string, unknown>
  reason: string
  source?: string
}): Promise<ArthurProposal> => {
  const response = await apiClient.post('/ledger/proposals', payload)
  return response.data
}
